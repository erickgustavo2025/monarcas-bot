import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'

export default {
    nome: 'x9',
    apelidos: ['dedoduro', 'avisaradm'],
    descricao: 'Avisa no grupo quando alguém é promovido, rebaixado, adicionado ou removido (e por quem)',
    uso: 'x9 on|off',
    soAdmin: true,
    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        if (arg === 'on') { salvarConfigGrupo(ctx.jid, 'x9', '1'); return ctx.responder('👀 X9 *ligado*. Eu aviso tudo que acontecer com os membros.') }
        if (arg === 'off') { apagarConfigGrupo(ctx.jid, 'x9'); return ctx.responder('👀 X9 *desligado*.') }
        await ctx.responder(`👀 X9: *${lerConfigGrupo(ctx.jid, 'x9') === '1' ? 'ligado' : 'desligado'}*. Use *${ctx.config.prefixo}x9 on* ou *off*.`)
    }
}
