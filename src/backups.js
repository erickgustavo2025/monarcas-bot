import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, mkdtempSync, lstatSync, chmodSync, linkSync, readdirSync, unlinkSync, rmSync } from 'node:fs'
import path from 'node:path'

const nomeDiario = /^monarcas-\d{4}-\d{2}-\d{2}\.sqlite$/
const dia = agora => new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Sao_Paulo'}).format(new Date(agora))

function verificar(arquivo) {
    if (!lstatSync(arquivo).isFile()) throw Error('Backup não é arquivo regular')
    const db = new DatabaseSync(arquivo, { readOnly:true })
    try {
        if (!db.prepare('PRAGMA quick_check').all().every(r=>Object.values(r)[0]==='ok')) {
            throw Error('Backup SQLite inválido')
        }
    } finally { db.close() }
}

// copiar(destino) gera um snapshot consistente do SQLite, inclusive com WAL ativo.
export function criarBackupDiario({ diretorio, copiar, agora = Date.now(), manter = 7 }) {
    mkdirSync(diretorio,{recursive:true,mode:0o700})
    const destino = path.join(diretorio,`monarcas-${dia(agora)}.sqlite`)
    let criado = false
    let existe = false
    try { lstatSync(destino); existe=true } catch(e) { if(e.code!=='ENOENT') throw e }
    if (existe) verificar(destino)
    else {
        // O snapshot parcial fica em um subdiretório privado e nunca vira backup publicado.
        const temporario = mkdtempSync(path.join(diretorio,'.backup-'))
        const arquivo = path.join(temporario,'snapshot.sqlite')
        try {
            copiar(arquivo)
            chmodSync(arquivo,0o600)
            verificar(arquivo)
            try { linkSync(arquivo,destino); criado=true }
            catch(e) { if(e.code!=='EEXIST') throw e; verificar(destino) }
        } finally { rmSync(temporario,{recursive:true,force:true}) }
    }
    // Só após validar o snapshot de hoje, remove os backups diários mais antigos.
    const diarios = readdirSync(diretorio,{withFileTypes:true})
        .filter(e=>e.isFile()&&nomeDiario.test(e.name)).map(e=>e.name).sort()
    for(const antigo of diarios.slice(0,Math.max(0,diarios.length-manter))) unlinkSync(path.join(diretorio,antigo))
    return {arquivo:destino,criado}
}

export function iniciarBackups({diretorio,copiar,intervaloMs=60*60_000}) {
    if (!diretorio) return null // nenhum arquivo de fixture em memória é copiado
    const passar=()=>{
        try {
            const r=criarBackupDiario({diretorio,copiar})
            if(r.criado) console.log('Backup diário SQLite concluído.')
        } catch { console.warn('Não foi possível concluir o backup diário SQLite.') }
    }
    passar()
    const timer=setInterval(passar,intervaloMs)
    timer.unref?.()
    return timer
}
