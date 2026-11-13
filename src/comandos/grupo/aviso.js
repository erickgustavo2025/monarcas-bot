import { adicionarAviso, limparAvisos } from '../../banco.js'

const LIMITE = 3

export default {
    nome: 'aviso',
    apelidos: ['warn', 'advertir'],
    descricao: `Dá um aviso a alguém. Com ${LIMITE} avisos a pessoa é removida`,
    uso: 'aviso @pessoa [motivo]',
    soAdmin: true,

    async executar(ctx) {
        const [alvo] = await ctx.alvos()
        if (!alvo) return ctx.responder(`⚠️ Marca (ou responde) quem vai levar o aviso: *${ctx.config.prefixo}aviso @pessoa motivo*`)
        if (alvo.admin) return ctx.responder('🛡️ Não dá pra dar aviso em admin.')

        const motivo = ctx.args.filter((a) => !a.startsWith('@')).join(' ') || 'sem motivo informado'
        const total = adicionarAviso(ctx.jid, alvo.usuarioId)

        if (total >= LIMITE) {
            limparAvisos(ctx.jid, alvo.usuarioId)
            try {
                await ctx.sock.groupParticipantsUpdate(ctx.jid, [alvo.jid], 'remove')
                ctx.esquecerGrupo()
                return ctx.responder({ text: `🚫 ${ctx.textoMencao(alvo.jid)} chegou a ${LIMITE} avisos e foi removido.\n📝 Último motivo: ${motivo}`, mentions: [alvo.jid] })
            } catch {
                return ctx.responder({ text: `🚫 ${ctx.textoMencao(alvo.jid)} chegou a ${LIMITE} avisos, mas eu não consegui remover (preciso ser admin).`, mentions: [alvo.jid] })
            }
        }
        await ctx.responder({ text: `⚠️ ${ctx.textoMencao(alvo.jid)} recebeu um aviso (*${total}/${LIMITE}*)\n📝 Motivo: ${motivo}`, mentions: [alvo.jid] })
    }
}
