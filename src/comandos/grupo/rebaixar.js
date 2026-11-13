export default {
    nome: 'rebaixar',
    apelidos: ['demote', 'tiraradm'],
    descricao: 'Tira o admin de alguém. Marca ou responde a pessoa',
    uso: 'rebaixar @pessoa',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        const alvos = (await ctx.alvos()).filter((a) => a.admin)
        if (!alvos.length) return ctx.responder(`⬇️ Marca (ou responde) um admin: *${ctx.config.prefixo}rebaixar @pessoa*`)

        const jids = alvos.map((a) => a.jid)
        await ctx.sock.groupParticipantsUpdate(ctx.jid, jids, 'demote')
        ctx.esquecerGrupo()
        await ctx.responder({ text: `⬇️ Não é mais admin: ${jids.map(ctx.textoMencao).join(', ')}`, mentions: jids })
    }
}
