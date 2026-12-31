import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { banco, criarGrupo, MEMBRO } from './apoio.js'

const { TREINOS_POR_DIA } = await import('../src/comandos/rpg/treinar.js')
const HORA = 60 * 60 * 1000

test('uma hora treinando sem parar não passa do limite nem sobe o herói pro nível 10', async () => {
    mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-20T15:00:00Z') })
    try {
        const g = criarGrupo()
        await g.digitar(MEMBRO, '!rpgcriar guerreiro')
        assert.ok(banco.buscarHeroi(MEMBRO), 'herói criado')
        const energia = banco.buscarHeroi(MEMBRO).energia
        let feitos = 0
        for (let i = 0; i < 300; i++) {
            if ((await g.digitar(MEMBRO, '!treinar')).includes('Você treinou duro')) feitos++
            mock.timers.tick(HORA / 300)
        }
        assert.equal(feitos, TREINOS_POR_DIA)
        assert.ok(banco.buscarHeroi(MEMBRO).energia < energia, 'gastou energia')
        assert.ok(banco.buscarHeroi(MEMBRO).nivel < 5, `nível ${banco.buscarHeroi(MEMBRO).nivel}`)

        mock.timers.tick(24 * HORA)
        assert.match(await g.digitar(MEMBRO, '!treinar'), /treino 1\/10/)
    } finally { mock.timers.reset() }
})

test('só treinando, leva dias pra chegar ao nível 10', async () => {
    mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-20T15:00:00Z') })
    try {
        const g = criarGrupo()
        const outro = '300@lid'
        await g.digitar(outro, '!rpgcriar mago')
        let dias = 0
        while (banco.buscarHeroi(outro).nivel < 10 && dias < 60) {
            for (let i = 0; i < 12; i++) await g.digitar(outro, '!treinar')
            mock.timers.tick(24 * HORA)
            dias++
        }
        assert.ok(dias >= 3, `chegou em ${dias} dias`)
    } finally { mock.timers.reset() }
})

test('sem energia não treina', async () => {
    const g = criarGrupo()
    const h = banco.buscarHeroi(MEMBRO)
    banco.salvarHeroi({ ...h, energia: 0, energia_ts: Date.now() })
    assert.match(await g.digitar(MEMBRO, '!treinar'), /Sem energia/)
})
