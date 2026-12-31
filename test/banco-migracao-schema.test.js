import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('startup rolls back every column ALTER in the table when one fails midway', t => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'monarcas-schema-atomic-'))
    t.after(() => rmSync(pasta, { recursive: true, force: true }))
    const arquivo = path.join(pasta, 'legado.sqlite')
    const legado = new DatabaseSync(arquivo)
    legado.exec(`CREATE TABLE usuarios (
        id TEXT PRIMARY KEY, nome TEXT NOT NULL, moedas INTEGER NOT NULL DEFAULT 0,
        ultimo_daily INTEGER NOT NULL DEFAULT 0, criado_em INTEGER NOT NULL
    )`)
    legado.close()

    const script = `
        import { DatabaseSync } from 'node:sqlite'
        const executar = DatabaseSync.prototype.exec
        DatabaseSync.prototype.exec = function (sql) {
            if (String(sql).includes('ALTER TABLE usuarios ADD COLUMN bio')) throw Error('falha sintética no meio da migração')
            return executar.call(this, sql)
        }
        await import('./src/banco.js')
    `
    const resultado = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: raiz,
        encoding: 'utf8',
        env: { ...process.env, MONARCAS_DB: arquivo },
    })
    assert.notEqual(resultado.status, 0)
    assert.match(resultado.stderr, /falha sintética no meio da migração/)

    const conferido = new DatabaseSync(arquivo, { readOnly: true })
    try {
        const colunas = conferido.prepare('PRAGMA table_info(usuarios)').all().map(c => c.name)
        assert.deepEqual(colunas, ['id', 'nome', 'moedas', 'ultimo_daily', 'criado_em'])
    } finally { conferido.close() }
})
