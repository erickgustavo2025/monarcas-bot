import test from 'node:test'
import assert from 'node:assert/strict'
import { Boom } from '@hapi/boom'
import { banco } from './apoio.js'

const { entregarLembretes } = await import('../src/lembretes.js')
const { entregarResultados } = await import('../src/enquetes.js')
const HORA = 3600 * 1000

// erros iguais aos que o Baileys levanta
const proibido = () => new Boom('forbidden', { data: 403 })
const semConexao = () => new Boom('Connection Closed', { statusCode: 428 })

function sockCom(erros) {
    const enviadas = []
    return { enviadas, sendMessage: async (jid, c) => { if (erros[jid]) throw erros[jid](); enviadas.push([jid, c.text]) } }
}
const lembrar = (jid, texto, atraso = 1000) => banco.criarLembrete({ jid, usuario: 'fila@lid', mencao: '1@lid', quando: Date.now() - atraso, texto })
const naFila = () => banco.lembretesDe('fila@lid').map((l) => l.texto)
const limpar = () => banco.apagarLembretesDe('fila@lid')

test('lembrete num grupo de onde o bot saiu é descartado e o próximo chega na mesma hora', async () => {
    limpar(); lembrar('fora@g.us', 'perdido', 2000); lembrar('ok@g.us', 'chega')
    const sock = sockCom({ 'fora@g.us': proibido })
    await entregarLembretes(sock)
    assert.equal(sock.enviadas.length, 1)
    assert.match(sock.enviadas[0][1], /chega/)
    assert.deepEqual(naFila(), [])
})

test('sem conexão a fila inteira espera, mesmo o que já passou de 24 horas', async () => {
    limpar(); lembrar('a@g.us', 'velho', 30 * HORA); lembrar('b@g.us', 'novo')
    await entregarLembretes(sockCom({ 'a@g.us': semConexao, 'b@g.us': semConexao }))
    assert.deepEqual(naFila(), ['velho', 'novo'])
    const sock = sockCom({})
    await entregarLembretes(sock)
    assert.equal(sock.enviadas.length, 2)
    assert.deepEqual(naFila(), [])
})

test('erro desconhecido não trava os outros: tenta de novo e desiste depois de 24 horas', async () => {
    limpar(); lembrar('x@g.us', 'recente', 2000); lembrar('x@g.us', 'antigo', 25 * HORA); lembrar('ok@g.us', 'chega')
    const sock = sockCom({ 'x@g.us': () => new Error('algo estranho') })
    await entregarLembretes(sock)
    assert.equal(sock.enviadas.length, 1)
    assert.deepEqual(naFila(), ['recente'])
    limpar()
})

test('enquete num grupo proibido não segura o resultado da outra', async () => {
    const criar = (id, jid) => banco.criarEnquete({ id, jid, criador: 'fila@lid', segredo: 'x', pergunta: id, opcoes: ['sim', 'não'], multi: false, fim: Date.now() - 1000 })
    criar('proibida', 'fora@g.us'); criar('normal', 'ok@g.us')
    const parado = sockCom({ 'fora@g.us': semConexao, 'ok@g.us': semConexao })
    await entregarResultados(parado)
    assert.equal(banco.enquetesVencidas().length, 2)
    const sock = sockCom({ 'fora@g.us': proibido })
    await entregarResultados(sock)
    assert.equal(sock.enviadas.length, 1)
    assert.match(sock.enviadas[0][1], /ENQUETE ENCERRADA/)
    assert.equal(banco.enquetesVencidas().length, 0)
})
