import { carregarHeroi, guardar, ENERGIA_MAX, tempoProximaEnergia } from '../../rpg.js'
import { formatarTempo } from '../../util.js'

export default {
    nome: 'energia',
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['stamina', 'en'],
    descricao: `Mostra sua energia (máx. ${ENERGIA_MAX}, +1 a cada 10 min). Batalha gasta 1, história 1, masmorra 3`,
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpgcriar*.`)
        guardar(h)
        const cheia = h.energia >= ENERGIA_MAX
        await ctx.responder(`⚡ Energia: *${h.energia}/${ENERGIA_MAX}*\n${'🟩'.repeat(Math.min(h.energia, ENERGIA_MAX))}${'⬛'.repeat(Math.max(0, ENERGIA_MAX - h.energia))}\n${cheia ? '✅ Cheia!' : `⏳ +1 em ${formatarTempo(tempoProximaEnergia(h))}`}\n\n_Acabou? Um ⚡ energético da !loja recupera 5._`)
    }
}
