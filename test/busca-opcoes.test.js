import assert from 'node:assert/strict'
import test from 'node:test'
import busca, { criarBusca } from '../src/comandos/pesquisas/buscarmidia.js'

test('busca: zero, 00 e índices fora da lista avisam a faixa sem baixar mídia', async () => {
    const fixture = criarBusca({
        nome: 'fixture', emoji: '🔎', titulo: 'Teste', funcao: async () => [{ titulo: 'A', url: 'fixture:a' }],
        padrao: 'video', quantidade: 1, descricao: 'Teste local'
    })
    const respostas = []
    const ctx = { jid: '1@g.us', usuarioId: '2@lid', config: { prefixo: '!' }, args: ['amostra'],
        m: { message: {} }, reagir: async () => {}, pararDeEsperarMenu: () => {},
        responder: async msg => respostas.push(msg), responderComLista: async () => ({key:{id:'lista-sintetica'}}) }
    await fixture.executar(ctx)
    for (const texto of ['0', '00', 'a0', 'v00', '2', '99']) {
        ctx.texto = texto
        assert.equal(await busca.escutar(ctx), true)
        assert.match(respostas.at(-1), /Escolha um número de 1 a 1/)
    }
    assert.equal(respostas.length, 6)
})
