import { topoPorXp, nivelDoXp } from '../../banco.js'

const MEDALHAS = ['🥇', '🥈', '🥉']

export default {
    nome: 'rankxp',
    apelidos: ['toplevel', 'ranknivel'],
    descricao: 'Os 10 maiores níveis do bot',
    cooldown: 5,

    async executar(ctx) {
        const lista = topoPorXp(10)
        if (!lista.length) return ctx.responder('Ninguém ganhou XP ainda.')
        const linhas = ['╭─❮ ⭐ *RANKING DE NÍVEL* ❯', '│']
        lista.forEach((u, i) => linhas.push(`│ ${MEDALHAS[i] ?? `*${i + 1}º*`} ${u.nome} — nível *${nivelDoXp(u.xp)}* (${u.xp} XP)`))
        linhas.push('╰──────────────────')
        await ctx.responder(linhas.join('\n'))
    }
}
