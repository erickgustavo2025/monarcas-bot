import { topHerois } from '../../banco.js'
import { CLASSES } from '../../rpg.js'

export default {
    nome: 'rankingrpg',
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['toprpg', 'rankrpg'],
    descricao: 'Os 10 heróis de maior nível',
    async executar(ctx) {
        const lista = topHerois(10)
        if (!lista.length) return ctx.responder(`🐉 Nenhum herói ainda. Seja o primeiro: *${ctx.config.prefixo}rpgcriar*.`)
        const medalhas = ['🥇', '🥈', '🥉']
        await ctx.responder(['╭━━━〔 🏆 *RANKING RPG* 〕━━━⬣', ...lista.map((h, i) => `┃ ${medalhas[i] ?? `${i + 1}º`} ${CLASSES[h.classe].emoji} ${h.nome ?? 'Herói'} — nível *${h.nivel}* (${h.vitorias}V)`), '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}
