// Carrega os comandos de verdade e roda cada um sem argumento, num grupo de mentira.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

// nada de achar programas ou credenciais da máquina de quem roda o teste
const vazia = mkdtempSync(path.join(tmpdir(), 'monarcas-vazia-'))
process.env.HOME = vazia
process.env.PATH = vazia
for (const chave of Object.keys(process.env)) if (/KEY|TOKEN|SECRET|KAGGLE/i.test(chave)) delete process.env[chave]
const { registro, criarGrupo, ADMIN } = await import('./apoio.js')
const { categorias } = await import('../src/config.js')

test('nenhum nome ou apelido repetido entre os comandos', () => {
    const donos = new Map()
    const repetidos = []
    for (const cmd of registro.lista) {
        for (const nome of new Set([cmd.nome, ...cmd.apelidos])) {
            if (donos.has(nome)) repetidos.push(`${nome} (${donos.get(nome)} e ${cmd.nome})`)
            donos.set(nome, cmd.nome)
        }
    }
    assert.deepEqual(repetidos, [])
})

test('todo comando tem descrição, categoria do menu e nomes que dá pra digitar', () => {
    assert.ok(registro.lista.length > 200, `${registro.lista.length} comandos`)
    for (const cmd of registro.lista) {
        assert.ok(cmd.descricao, `${cmd.nome} sem descrição`)
        assert.ok(categorias[cmd.categoria], `${cmd.nome}: categoria "${cmd.categoria}" não está no menu`)
        for (const nome of [cmd.nome, ...cmd.apelidos]) assert.match(nome, /^[^\sA-Z]+$/, `${cmd.nome}: "${nome}" não dá pra digitar`)
    }
})

test('cada comando roda sem argumento e responde alguma coisa', async (t) => {
    for (const cmd of registro.lista) {
        await t.test(`!${cmd.nome}`, async () => {
            const g = criarGrupo()
            const saida = await g.digitar(ADMIN, `!${cmd.nome}`)
            assert.ok(g.enviadas.length + g.apagadas > 0, 'não respondeu nada')
            assert.doesNotMatch(saida, /Deu ruim aqui/)
            assert.doesNotMatch(saida, /undefined|\[object Object\]|NaN/)
        })
    }
})
