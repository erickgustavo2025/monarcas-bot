import { carregarHeroi, guardar, energiaMax, tempoProximaEnergia, ENERGIA_MAX, ENERGIA_MS } from '../../rpg.js'
import { energiaCheiaEm } from '../../jornada.js'
import { quantidadeDoItem } from '../../banco.js'
import { formatarTempo } from '../../util.js'

export default {
    nome: 'energia',
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['stamina', 'en'],
    descricao: `Mostra sua energia (máx. ${ENERGIA_MAX}, +1 a cada ${ENERGIA_MS / 60_000} min). Caçar, missão e treino gastam 1; masmorra 3`,
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${p}rpg*.`)
        guardar(h)
        const max = energiaMax(h)
        const cheia = h.energia >= max
        // barra de 10 pedaços (com 40 de energia, um quadrado por ponto virava um muro)
        const pedacos = Math.max(0, Math.min(10, Math.round((h.energia / max) * 10)))
        const tem = { energetico: quantidadeDoItem(ctx.usuarioId, 'energetico'), elixir: quantidadeDoItem(ctx.usuarioId, 'elixir') }
        const botoes = [
            ...(tem.energetico ? [{ id: `${p}usar energetico`, texto: `⚡ Energético (${tem.energetico})` }] : []),
            ...(tem.elixir ? [{ id: `${p}usar elixir`, texto: `🧉 Elixir (${tem.elixir})` }] : []),
            { id: `${p}loja`, texto: '🧺 Loja' }, { id: `${p}rpg`, texto: '↩️ Voltar' }
        ]
        await ctx.responderComBotoes(`⚡ Energia: *${h.energia}/${max}*\n${'🟨'.repeat(pedacos)}${'⬛'.repeat(10 - pedacos)}\n${cheia ? '✅ Cheia!' : `⏳ +1 em ${formatarTempo(tempoProximaEnergia(h))} · cheia em ${energiaCheiaEm(h)}`}\n\n_Acabou? Energético (+10) e Elixir de Vigor (enche tudo) na !loja._`, botoes)
    }
}
