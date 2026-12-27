import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as dormir } from 'node:timers/promises'
import { banco, criarGrupo, saldoExato, ADMIN, MEMBRO } from './apoio.js'

const { TEMPO } = await import('../src/comandos/cassino/blackjack.js')
const moedas = (quem) => banco.buscarUsuario(quem).moedas
const rico = (quem) => saldoExato(quem, 10_000)
const emAberto = () => banco.devolverApostas().length

// abre uma mesa que não terminou de cara com um 21
async function abrirMesa(g, quem) {
    for (;;) {
        rico(quem)
        if ((await g.digitar(quem, '!blackjack 100')).includes('ou *!parar*?')) return
    }
}

test('mesa parada no blackjack termina com a mão que a pessoa tinha, com aviso', async () => {
    const g = criarGrupo()
    TEMPO.ms = 40
    try {
        await abrirMesa(g, MEMBRO)
        const saidas = []
        g.aoEnviar = (c) => saidas.push(JSON.stringify(c))
        await dormir(150)
        const fim = saidas.find((s) => s.includes('sem jogar'))
        assert.ok(fim, 'avisou')
        assert.match(fim, /Você ganhou|Você perdeu|Empate/)
        assert.match(await g.digitar(MEMBRO, '!parar'), /não está numa mesa/)
        assert.equal(emAberto(), 0)
    } finally { TEMPO.ms = 5 * 60 * 1000 }
})

test('blackjack jogado até o fim fecha a aposta e paga certo', async () => {
    const g = criarGrupo()
    for (let i = 0; i < 40; i++) {
        await abrirMesa(g, MEMBRO)
        const antes = moedas(MEMBRO)
        const saida = await g.digitar(MEMBRO, '!parar')
        // "Você ganhou" devolve a aposta e paga o mesmo valor; empate só devolve
        const esperado = saida.includes('Você ganhou') ? 200 : saida.includes('Empate') ? 100 : 0
        assert.equal(moedas(MEMBRO) - antes, esperado)
    }
    assert.equal(emAberto(), 0)
})

test('rinha: o vencedor leva o pote menos a taxa', async () => {
    const g = criarGrupo()
    rico(ADMIN); rico(MEMBRO)
    assert.match(await g.digitar(ADMIN, '!rinha 20000'), /Você só tem/)
    await g.digitar(ADMIN, '!rinha 1000')
    await g.digitar(MEMBRO, '!entrar')
    assert.equal(moedas(ADMIN), 9000)
    assert.equal(moedas(MEMBRO), 9000)
    assert.match(await g.digitar(ADMIN, '!rinha começar'), /venceu e levou/)
    assert.deepEqual([moedas(ADMIN), moedas(MEMBRO)].sort(), [10900, 9000].sort())
    assert.equal(emAberto(), 0)
})

test('rinha sem adversário é cancelada e devolve a entrada', async () => {
    mock.timers.enable({ apis: ['setTimeout'] })
    try {
        const g = criarGrupo()
        rico(ADMIN)
        await g.digitar(ADMIN, '!rinha 1000')
        assert.equal(moedas(ADMIN), 9000)
        mock.timers.tick(60_000)
        assert.equal(moedas(ADMIN), 10_000)
        assert.equal(emAberto(), 0)
    } finally { mock.timers.reset() }
})

test('PvP valendo moeda: quem vence leva, e quem não tem saldo não prende a aposta do outro', async () => {
    const g = criarGrupo()
    await g.digitar(ADMIN, '!rpgcriar guerreiro'); await g.digitar(MEMBRO, '!rpgcriar mago')
    const desafiar = () => g.mandar(ADMIN, { extendedTextMessage: { text: '!pvp @200 500', contextInfo: { mentionedJid: [MEMBRO] } } })
    rico(ADMIN); rico(MEMBRO); banco.mudarMoedas(MEMBRO, -9_900)
    await desafiar()
    assert.match(await g.digitar(MEMBRO, '!aceitar'), /Você precisa de 500/)
    assert.equal(moedas(ADMIN), 10_000)
    assert.equal(emAberto(), 0)

    rico(MEMBRO)
    await desafiar()
    await g.digitar(MEMBRO, '!aceitar')
    assert.equal(moedas(ADMIN), 9_500)
    await g.digitar(MEMBRO, '!desistir')
    assert.ok(moedas(ADMIN) >= 9_500 + 950, `${moedas(ADMIN)}`)
    assert.equal(emAberto(), 0)
})

test('reiniciar no meio da partida devolve a aposta e avisa, uma vez só', () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'monarcas-'))
    const url = (arquivo) => JSON.stringify(new URL(arquivo, import.meta.url).href)
    const rodar = (codigo) => execFileSync(process.execPath, ['--input-type=module', '-e', codigo], { env: { ...process.env, MONARCAS_DB: path.join(pasta, 'teste.sqlite') }, encoding: 'utf8' }).trim().split('\n').at(-1)
    const ligar = `
        const { devolverPendentes } = await import(${url('../src/apostas.js')})
        const b = await import(${url('../src/banco.js')})
        const avisos = []
        const sock = { sendMessage: async (jid, c) => { avisos.push([jid, c.text]) } }
        await devolverPendentes(sock); await devolverPendentes(sock)
        console.log(JSON.stringify({ avisos, moedas: b.buscarUsuario('200@lid').moedas }))`
    try {
        rodar(`
            const { criarGrupo, banco, MEMBRO } = await import(${url('./apoio.js')})
            const g = criarGrupo()
            do { banco.obterUsuario(MEMBRO, 'Teste'); banco.mudarMoedas(MEMBRO, 10000 - banco.buscarUsuario(MEMBRO).moedas) } while (!(await g.digitar(MEMBRO, '!blackjack 100')).includes('ou *!parar*?'))
            banco.mudarMoedas(MEMBRO, 5000 - banco.buscarUsuario(MEMBRO).moedas)
            process.exit(0)`)
        const primeira = JSON.parse(rodar(ligar))
        assert.equal(primeira.moedas, 5100)
        assert.equal(primeira.avisos.length, 1)
        assert.equal(primeira.avisos[0][0], '1@g.us')
        assert.match(primeira.avisos[0][1], /@200: 100 🪙 \(blackjack\)/)
        const segunda = JSON.parse(rodar(ligar))
        assert.deepEqual(segunda, { avisos: [], moedas: 5100 })
    } finally { rmSync(pasta, { recursive: true, force: true }) }
})
