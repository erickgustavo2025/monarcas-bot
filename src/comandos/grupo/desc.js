export default {
    nome: 'desc',
    apelidos: ['descricao', 'setdesc'],
    descricao: 'Muda a descrição do grupo',
    uso: 'desc nova descrição',
    soAdmin: true,
    botAdmin: true,
    cooldown: 10,

    async executar(ctx) {
        const nova = ctx.args.join(' ').trim()
        if (!nova) return ctx.responder(`📝 Qual a nova descrição? *${ctx.config.prefixo}desc Respeite todo mundo*`)
        if (nova.length > 2048) return ctx.responder('📝 A descrição aceita no máximo 2048 caracteres.')
        await ctx.sock.groupUpdateDescription(ctx.jid, nova)
        ctx.esquecerGrupo()
        await ctx.responder('✅ Descrição atualizada.')
    }
}
