import test from 'node:test'
import assert from 'node:assert/strict'
import { banco, criarGrupo, ADMIN, MEMBRO, GRUPO } from './apoio.js'

test('luta por turnos: joga até o fim, guarda a vida e libera pra próxima', async () => {
    const g = criarGrupo()
    await g.digitar(MEMBRO, '!rpgcriar guerreiro')
    const antes = banco.buscarHeroi(MEMBRO)
    let saida = await g.digitar(MEMBRO, '!historia jogar')
    assert.match(saida, /Vez de/)
    assert.match(await g.digitar(MEMBRO, '!historia jogar'), /já está numa luta/)
    for (let i = 0; i < 100 && !/VITÓRIA|Derrota/.test(saida); i++) saida = await g.tocar(MEMBRO, '!atacar')
    assert.match(saida, /VITÓRIA|Derrota/)
    const depois = banco.buscarHeroi(MEMBRO)
    assert.equal(depois.energia, antes.energia - 1)
    assert.equal(depois.vitorias + depois.derrotas, 1)
    assert.ok(depois.hp >= 1)
    assert.match(await g.digitar(MEMBRO, '!atacar'), /não está em nenhuma luta/)
})

test('no terceiro aviso a pessoa sai do grupo e a contagem zera; membro comum não avisa ninguém', async () => {
    const g = criarGrupo()
    const avisar = (quem, alvo) => g.mandar(quem, { extendedTextMessage: { text: '!aviso @x', contextInfo: { mentionedJid: [alvo] } } })
    await avisar(MEMBRO, ADMIN)
    assert.equal(banco.avisosDe(GRUPO, ADMIN), 0)
    await avisar(ADMIN, MEMBRO)
    await avisar(ADMIN, MEMBRO)
    assert.equal(banco.avisosDe(GRUPO, MEMBRO), 2)
    assert.deepEqual(g.removidos, [])
    await avisar(ADMIN, MEMBRO)
    assert.deepEqual(g.removidos, [MEMBRO])
    assert.equal(banco.avisosDe(GRUPO, MEMBRO), 0)
})
