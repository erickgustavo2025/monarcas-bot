import test from 'node:test'
import assert from 'node:assert/strict'

process.env.MONARCAS_DB = ':memory:'
const { conteudoComLista, conteudoDaPagina, textoDaResposta, criarEnvios } = await import('../src/interativo.js')
const { salvarConfigGrupo } = await import('../src/banco.js')
const linhas = Array.from({ length: 15 }, (_, i) => ({ id: '!item ' + i, titulo: 'Item ' + i }))

test('só a conversa de origem pode continuar a lista', () => {
    const lista = conteudoComLista('Itens', { secoes: [{ linhas }] }, 'origem')
    const botoes = lista.interactive.nativeFlow.buttons
    assert.equal(botoes.length, 10)
    const [, token, pagina] = botoes.at(-1).id.split(' ')
    assert.equal(conteudoDaPagina(token, pagina, 'outra'), null)
    const segunda = conteudoDaPagina(token, pagina, 'origem')
    assert.deepEqual(segunda.conteudo.interactive.nativeFlow.buttons.map(b => b.id), linhas.slice(9).map(l => l.id))
})

test('o grupo que desligou os botões continua recebendo texto', async () => {
    const jid = '123@g.us'
    salvarConfigGrupo(jid, 'botoes_off', '1')
    const sock = { sendMessage: (_, conteudo) => conteudo }
    assert.deepEqual(await criarEnvios(sock, jid, {}).enviarComLista('Itens', { secoes: [{ linhas }] }), { text: 'Itens' })
})

test('o toque é lido como comando e uma mensagem comum não gera um comando extra', () => {
    assert.equal(textoDaResposta({ interactiveResponseMessage: { nativeFlowResponseMessage: {
        name: 'quick_reply', paramsJson: JSON.stringify({ id: '!menu 2' })
    } } }), '!menu 2')
    assert.equal(textoDaResposta({ conversation: 'Olá' }), '')
})
