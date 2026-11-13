import { limparAvisos } from '../../banco.js'

export default {
    nome: 'limparavisos',
    apelidos: ['resetavisos', 'perdoar'],
    descricao: 'Zera os avisos de alguém',
    uso: 'limparavisos @pessoa',
    soAdmin: true,

    async executar(ctx) {
        const [alvo] = await ctx.alvos()
        if (!alvo) return ctx.responder(`🕊️ Marca (ou responde) quem vai ser perdoado: *${ctx.config.prefixo}limparavisos @pessoa*`)
        limparAvisos(ctx.jid, alvo.usuarioId)
        await ctx.responder({ text: `🕊️ Avisos de ${ctx.textoMencao(alvo.jid)} zerados.`, mentions: [alvo.jid] })
    }
}
