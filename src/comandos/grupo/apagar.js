import { contextInfoDe } from '../../mensagem.js'

export default {
    nome: 'apagar',
    apelidos: ['del', 'delete'],
    descricao: 'Apaga a mensagem que você responder, pra todo mundo',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        const info = contextInfoDe(ctx.m.message)
        if (!info?.stanzaId) return ctx.responder(`🗑️ Responde a mensagem que quer apagar com *${ctx.config.prefixo}apagar*.`)
        await ctx.sock.sendMessage(ctx.jid, {
            delete: { remoteJid: ctx.jid, fromMe: false, id: info.stanzaId, participant: info.participant }
        })
        await ctx.sock.sendMessage(ctx.jid, { delete: ctx.m.key }) // apaga o comando também
    }
}
