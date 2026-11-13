import { sortear } from '../../util.js'

export default {
    nome: 'medidor',
    apelidos: ['quantoe', 'taxa'],
    descricao: 'Mede o quanto você (ou quem marcar) tem de alguma coisa (zoeira)',
    uso: 'medidor coisa [@pessoa]',
    cooldown: 5,

    async executar(ctx) {
        const coisa = ctx.args.filter((a) => !a.startsWith('@')).join(' ')
        if (!coisa) return ctx.responder(`📏 Mede o quê? *${ctx.config.prefixo}medidor preguiça*`)
        const [alvo] = ctx.ehGrupo ? await ctx.alvos() : []
        const pct = sortear(0, 100)
        const barra = '🟩'.repeat(Math.round(pct / 10)) + '⬜'.repeat(10 - Math.round(pct / 10))
        const quem = alvo ? ctx.textoMencao(alvo.jid) : `*${ctx.nome}*`
        await ctx.responder({ text: `📏 *Medidor de ${coisa}*\n${quem}\n\n${barra} *${pct}%*`, mentions: alvo ? [alvo.jid] : [] })
    }
}
