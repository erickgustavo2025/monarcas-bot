export default {
    nome: 'revogar',
    apelidos: ['resetlink', 'novolink'],
    descricao: 'Invalida o link de convite atual e gera um novo',
    soAdmin: true,
    botAdmin: true,
    cooldown: 30,

    async executar(ctx) {
        const codigo = await ctx.sock.groupRevokeInvite(ctx.jid)
        await ctx.responder(`♻️ Link antigo invalidado!\n🔗 Novo: https://chat.whatsapp.com/${codigo}`)
    }
}
