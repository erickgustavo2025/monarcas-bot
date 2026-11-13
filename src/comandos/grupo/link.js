export default {
    nome: 'link',
    apelidos: ['convite', 'linkgrupo'],
    descricao: 'Mostra o link de convite do grupo',
    soAdmin: true,
    botAdmin: true,
    cooldown: 10,

    async executar(ctx) {
        const codigo = await ctx.sock.groupInviteCode(ctx.jid)
        await ctx.responder(`🔗 *Link do grupo*\nhttps://chat.whatsapp.com/${codigo}`)
    }
}
