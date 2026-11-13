export default {
    nome: 'fechar',
    apelidos: ['close', 'silenciargrupo'],
    descricao: 'Fecha o grupo: só admins podem mandar mensagem',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        await ctx.sock.groupSettingUpdate(ctx.jid, 'announcement')
        ctx.esquecerGrupo()
        await ctx.responder('🔒 Grupo *fechado*. Só admins falam agora.')
    }
}
