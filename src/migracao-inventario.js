// A migração não inicia o bot. Leituras exibem apenas agregados.
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, mkdtempSync, chmodSync, unlinkSync, rmdirSync } from 'node:fs'
import path from 'node:path'

const fracionaria = 'qtd <> CAST(qtd AS INTEGER)'
const arredondada = 'CAST(ROUND(qtd) AS INTEGER)'
export function planejarInventario(db) {
    if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='inventario'").get()) return {linhas:0,pendentes:0}
    if (db.prepare("SELECT 1 FROM inventario WHERE typeof(qtd) NOT IN ('integer','real') OR qtd < 0 OR qtd > 9007199254740991 LIMIT 1").get()) {
        throw Error('Há quantidades inválidas no inventário. Migração interrompida sem alterar linhas.')
    }
    return { ...db.prepare(`SELECT COUNT(*) linhas, COUNT(*) FILTER (WHERE ${fracionaria}) pendentes FROM inventario`).get() }
}

export function aplicarInventario(arquivo) {
    // Primeiro verifica em modo de leitura, inclusive para não criar uma origem inexistente.
    const leitura = new DatabaseSync(arquivo,{readOnly:true})
    let db
    try {
        const plano = planejarInventario(leitura)
        if (!plano.pendentes) return {...plano,alteradas:0,snapshot:null}
        db = new DatabaseSync(arquivo)
        // Impede que outro escritor altere a origem entre plano, snapshot e reconciliação.
        db.exec('BEGIN IMMEDIATE')
        try {
            const atual = planejarInventario(db)
            if (!atual.pendentes) { db.exec('ROLLBACK'); return {...atual,alteradas:0,snapshot:null} }
            const pasta = path.join(path.dirname(path.resolve(arquivo)),'backups')
            mkdirSync(pasta,{recursive:true,mode:0o700})
            const unico = mkdtempSync(path.join(pasta,'pre-inventario-'))
            const snapshot = path.join(unico,'inventario.sqlite')
            try {
                leitura.prepare('VACUUM INTO ?').run(snapshot)
                chmodSync(snapshot,0o600)
                const copia = new DatabaseSync(snapshot,{readOnly:true})
                try {
                    if (copia.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok'
                        || planejarInventario(copia).pendentes !== atual.pendentes) throw Error('Snapshot não confere.')
                } finally { copia.close() }
            } catch (erro) {
                // Só limpa o snapshot recém-criado se ainda não foi validado.
                try { unlinkSync(snapshot) } catch {}
                try { rmdirSync(unico) } catch {}
                throw erro
            }
            // Guarda por chave o resultado esperado; não materializa nomes no log nem em arquivos.
            db.exec(`CREATE TEMP TABLE esperado AS SELECT usuario,item,${arredondada} AS qtd FROM inventario`)
            const alteradas = db.prepare(`UPDATE inventario SET qtd=${arredondada} WHERE ${fracionaria}`).run().changes
            if (alteradas !== atual.pendentes || planejarInventario(db).linhas !== atual.linhas ||
                db.prepare('SELECT usuario,item,qtd FROM esperado EXCEPT SELECT usuario,item,qtd FROM inventario LIMIT 1').get() ||
                db.prepare('SELECT usuario,item,qtd FROM inventario EXCEPT SELECT usuario,item,qtd FROM esperado LIMIT 1').get()) {
                throw Error('Reconciliação falhou; nenhuma alteração confirmada.')
            }
            db.exec('COMMIT')
            return {...atual,alteradas,snapshot}
        } catch (erro) { db.exec('ROLLBACK'); throw erro }
    } finally { db?.close(); leitura.close() }
}
