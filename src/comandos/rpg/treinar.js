import { carregarHeroi, ganharXpHeroi, guardar, sortear, statsDe } from '../../rpg.js'

export default {
    nome: 'treinar',
    apelidos: ['treino', 'train'],
    descricao: 'Treina no campo e ganha um pouco de XP sem arriscar a vida (a cada 10 min)',
    cooldown: 10 * 60,
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpgcriar*.`)
        const xp = sortear(8, 20) + h.nivel * 2
        const subiu = ganharXpHeroi(h, xp)
        guardar(h)
        await ctx.responder(`🏋️ Você treinou duro e ganhou *${xp} XP*!${subiu ? `\n🆙 Subiu pro nível ${h.nivel}! (HP ${statsDe(h).hpMax})` : ''}`)
    }
}
