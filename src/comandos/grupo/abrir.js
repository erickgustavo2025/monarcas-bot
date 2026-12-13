import { apagarConfigGrupo } from '../../banco.js'

export default {
    nome: 'abrir',
    apelidos: ['open'],
    descricao: 'Abre o grupo: todo mundo pode mandar mensagem',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        await ctx.sock.groupSettingUpdate(ctx.jid, 'not_announcement')
        apagarConfigGrupo(ctx.jid, 'reabrir_em') // se tinha um !fechar com tempo, não reabre de novo depois
        ctx.esquecerGrupo()
        await ctx.responder('🔓 Grupo *aberto*. Todo mundo pode falar.')
    }
}
