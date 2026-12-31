import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { banco, criarGrupo, MEMBRO, saldoExato } from './apoio.js'

test('!comprar recusa quantidade inválida sem cobrar', async () => {
    const g = criarGrupo()
    banco.obterUsuario(MEMBRO, 'Teste')
    banco.mudarMoedas(MEMBRO, 100_000)
    const antes = banco.buscarUsuario(MEMBRO).moedas
    for (const qtd of ['2.5', '2,5', '0', '-3', 'abc', '9999', '100', '1e1']) {
        assert.match(await g.digitar(MEMBRO, `!comprar pocao ${qtd}`), /número inteiro de 1 a 99/, qtd)
    }
    assert.equal(banco.buscarUsuario(MEMBRO).moedas, antes)
    assert.equal(banco.quantidadeDoItem(MEMBRO, 'pocao'), 0)
})

test('!comprar aceita de 1 a 99, e sem número compra uma', async () => {
    const g = criarGrupo()
    saldoExato(MEMBRO, 100_000) // isola o preço de recompensas de conquistas
    const antes = banco.buscarUsuario(MEMBRO).moedas
    await g.digitar(MEMBRO, '!comprar pocao')
    await g.digitar(MEMBRO, '!comprar pocao 3')
    await g.digitar(MEMBRO, '!comprar pocao 99')
    assert.equal(banco.quantidadeDoItem(MEMBRO, 'pocao'), 103)
    assert.equal(banco.buscarUsuario(MEMBRO).moedas, antes - 103 * 150)
})

test('quantidade quebrada só é arredondada na migração explícita', () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'monarcas-'))
    const rodar = (codigo) => execFileSync(process.execPath, ['--input-type=module', '-e', `const b = await import(${JSON.stringify(new URL('../src/banco.js', import.meta.url).href)}); ${codigo}`],
        { env: { ...process.env, MONARCAS_DB: path.join(pasta, 'teste.sqlite') }, encoding: 'utf8' }).trim()
    try {
        rodar("b.darItem('a', 'pocao', 104.5); b.darItem('b', 'pocao', 7)")
        assert.throws(()=>rodar(''),/Inventário legado/)
        execFileSync(process.execPath,['scripts/migrar-inventario.mjs','--aplicar',path.join(pasta,'teste.sqlite')])
        assert.equal(rodar("console.log(b.quantidadeDoItem('a', 'pocao'), b.quantidadeDoItem('b', 'pocao'))"), '105 7')
    } finally { rmSync(pasta, { recursive: true, force: true }) }
})
