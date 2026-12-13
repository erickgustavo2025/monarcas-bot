export default {
    nome: 'ban',
    apelidos: ['remover', 'kick', 'expulsar'],
    descricao: 'Remove alguém do grupo. Marca ou responde a pessoa',
    uso: 'ban @pessoa',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        const alvos = await ctx.alvos()
        if (!alvos.length) return ctx.responder(`👢 Marca (ou responde) quem você quer remover: *${ctx.config.prefixo}ban @pessoa*`)

        const remover = alvos.filter((a) => !a.admin)
        if (!remover.length) return ctx.responder('🛡️ Não dá pra remover admin. Tira o admin dela primeiro com *!rebaixar*.')

        await ctx.sock.groupParticipantsUpdate(ctx.jid, remover.map((a) => a.jid), 'remove')
        ctx.esquecerGrupo()
        const jids = remover.map((a) => a.jid)
        await ctx.responder({ text: `👢 ${jids.length === 1 ? 'Removido' : 'Removidos'}: ${jids.map(ctx.textoMencao).join(', ')}`, mentions: jids })
    }
}
