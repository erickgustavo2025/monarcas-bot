export default {
    nome: 'promover',
    apelidos: ['promote', 'daradm'],
    descricao: 'Dá admin pra alguém. Marca ou responde a pessoa',
    uso: 'promover @pessoa',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        const alvos = (await ctx.alvos()).filter((a) => !a.admin)
        if (!alvos.length) return ctx.responder(`⭐ Marca (ou responde) quem ainda não é admin: *${ctx.config.prefixo}promover @pessoa*`)

        const jids = alvos.map((a) => a.jid)
        await ctx.sock.groupParticipantsUpdate(ctx.jid, jids, 'promote')
        ctx.esquecerGrupo()
        await ctx.responder({ text: `⭐ Agora é admin: ${jids.map(ctx.textoMencao).join(', ')}`, mentions: jids })
    }
}
