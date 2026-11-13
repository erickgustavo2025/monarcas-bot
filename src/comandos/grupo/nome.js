export default {
    nome: 'nome',
    apelidos: ['setnome', 'renomear'],
    descricao: 'Muda o nome do grupo',
    uso: 'nome novo nome',
    soAdmin: true,
    botAdmin: true,
    cooldown: 10,

    async executar(ctx) {
        const novo = ctx.args.join(' ').trim()
        if (!novo) return ctx.responder(`✏️ Qual o novo nome? *${ctx.config.prefixo}nome Monarcas VIP*`)
        if (novo.length > 100) return ctx.responder('✏️ O nome do grupo tem no máximo 100 caracteres.')
        await ctx.sock.groupUpdateSubject(ctx.jid, novo)
        ctx.esquecerGrupo()
        await ctx.responder(`✅ Nome mudado pra *${novo}*`)
    }
}
