import { carregarHeroi, ganharXpHeroi, guardar, statsDe, gastarEnergia, monstroPara, tempoProximaEnergia } from '../../rpg.js'
import { lerConfigGrupo, salvarConfigGrupo } from '../../banco.js'
import { hoje } from '../../missoes.js'
import { formatarTempo } from '../../util.js'

// Treino: XP sem risco, mas gasta energia e tem limite por dia (antes era de graça e sem fim: dava pra zerar só treinando)
export const TREINOS_POR_DIA = 10

export default {
    nome: 'treinar',
    cooldown: 3, // segundos: evita tocar nos botões várias vezes seguidas
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['treino', 'train'],
    descricao: `Treina no campo: metade do XP de uma caçada, sem risco. Gasta 1 de energia; até ${TREINOS_POR_DIA} por dia`,
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${p}rpg*.`)
        const chave = `${ctx.usuarioId}:${hoje()}`
        const feitos = Number(lerConfigGrupo('treinos', chave) ?? 0)
        if (feitos >= TREINOS_POR_DIA) return ctx.responderComBotoes(`🏋️ Você já treinou ${TREINOS_POR_DIA} vezes hoje. O corpo precisa descansar: volte amanhã, ou vá caçar.`, [{ id: `${p}rpg cacar`, texto: '⚔️ Caçar' }])
        if (!gastarEnergia(h, 1)) return ctx.responder(`⚡ Sem energia pra treinar. +1 em ${formatarTempo(tempoProximaEnergia(h))}.`)
        salvarConfigGrupo('treinos', chave, feitos + 1)
        const xp = Math.max(5, Math.round(monstroPara(h.nivel, () => 0.5).xp / 2))
        const subiu = ganharXpHeroi(h, xp)
        guardar(h)
        await ctx.responder(`🏋️ Você treinou duro e ganhou *${xp} XP*! _(treino ${feitos + 1}/${TREINOS_POR_DIA} de hoje · ⚡ ${h.energia})_${subiu ? `\n🆙 Subiu pro nível ${h.nivel}! (HP ${statsDe(h).hpMax})` : ''}`)
    }
}
