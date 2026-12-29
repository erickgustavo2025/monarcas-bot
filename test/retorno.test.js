// Quanto cada jogo de sorte devolve, em média, do que a pessoa aposta. Acima de 100% dá pra ficar rico girando sem parar.
import test from 'node:test'
import assert from 'node:assert/strict'
import { banco, registro } from './apoio.js'

const { multiplicadorDa } = await import('../src/comandos/cassino/roleta.js')
const { vencedorDa, PREMIOS, CUSTO } = await import('../src/comandos/cassino/raspadinha.js')

const APOSTA = 1000
const EU = 'retorno@lid'
const ctx = { usuarioId: EU, nome: 'Teste', config: { prefixo: '!' }, progredir: async () => {}, responder: async () => {}, responderComBotoes: async () => {} }

// Joga o comando de verdade uma vez por sorteio da lista e calcula a média. Cada sorteio é uma fila de Math.random()
async function retornoDe(nome, args, sorteios) {
    const original = Math.random
    let devolvido = 0
    try {
        for (const fila of sorteios) {
            const { moedas } = banco.obterUsuario(EU, 'Teste')
            banco.mudarMoedas(EU, 1_000_000 - moedas)
            const resto = [...fila]
            Math.random = () => resto.shift() ?? 0.5
            await registro.comandos.get(nome).executar({ ...ctx, args })
            devolvido += banco.obterUsuario(EU, 'Teste').moedas - 1_000_000 + APOSTA
        }
    } finally { Math.random = original }
    return devolvido / (sorteios.length * APOSTA)
}
// n valores espalhados por igual entre 0 e 1
const faixas = (n) => Array.from({ length: n }, (_, i) => (i + 0.5) / n)
const ate100 = (retorno) => assert.ok(retorno <= 1 && retorno > 0.5, `devolve ${(retorno * 100).toFixed(1)}%`)

test('roleta: toda aposta devolve menos do que recebe, e verde paga igual ao 0', () => {
    const numeros = Array.from({ length: 37 }, (_, i) => i)
    const retorno = (escolha) => numeros.reduce((s, n) => s + multiplicadorDa(escolha, n), 0) / 37
    for (const escolha of ['vermelho', 'preto', 'verde', ...numeros.map(String)]) ate100(retorno(escolha))
    assert.equal(retorno('verde'), retorno('0'))
})

test('roleta: o comando paga o que a conta diz', async () => {
    const todas = faixas(37).map((x) => [x])
    assert.equal(await retornoDe('roleta', ['verde', String(APOSTA)], todas), 36 / 37)
    assert.equal(await retornoDe('roleta', ['0', String(APOSTA)], todas), 36 / 37)
    assert.equal(await retornoDe('roleta', ['preto', String(APOSTA)], todas), 36 / 37)
})

test('corrida, crash, moeda e pedra-papel-tesoura não passam de 100%', async () => {
    ate100(await retornoDe('corrida', ['3', String(APOSTA)], faixas(5).map((x) => [x])))
    for (const alvo of ['1.1', '2', '10']) ate100(await retornoDe('crash', [String(APOSTA), alvo], faixas(2000).map((x) => [x])))
    ate100(await retornoDe('moeda', ['cara', String(APOSTA)], faixas(2).map((x) => [x])))
    ate100(await retornoDe('ppt', ['pedra', String(APOSTA)], faixas(3).map((x) => [x])))
})

test('raspadinha não passa de 100%', () => {
    const simbolos = Object.keys(PREMIOS)
    const total = simbolos.length ** 6
    let soma = 0
    for (let i = 0; i < total; i++) {
        const celulas = Array.from({ length: 6 }, (_, k) => simbolos[Math.floor(i / simbolos.length ** k) % simbolos.length])
        soma += PREMIOS[vencedorDa(celulas)] ?? 0
    }
    ate100(soma / total / CUSTO)
})

test('caça-níquel não passa de 100%', async () => {
    const f = faixas(6)
    ate100(await retornoDe('slot', [String(APOSTA)], f.flatMap((a) => f.flatMap((b) => f.map((c) => [a, b, c])))))
})

test('caça-níquel: o par paga 1,7x em moedas inteiras, e o trio segue igual', async () => {
    const [cereja, limao, diamante, sete] = [0.05, 0.2, 0.7, 0.95]
    const pagou = async (aposta, fila) => Math.round(((await retornoDe('slot', [String(aposta)], [fila])) - 1) * APOSTA) + aposta
    assert.equal(await pagou(10, [cereja, cereja, limao]), 17)
    assert.equal(await pagou(15, [cereja, limao, cereja]), 25)
    assert.equal(await pagou(1000, [limao, cereja, cereja]), 1700)
    assert.equal(await pagou(1000, [cereja, cereja, cereja]), 5000)
    assert.equal(await pagou(1000, [diamante, diamante, diamante]), 10000)
    assert.equal(await pagou(1000, [sete, sete, sete]), 20000)
})
