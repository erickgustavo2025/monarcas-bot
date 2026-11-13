import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'

export default {
    nome: 'autoaprovacao',
    apelidos: ['aprovarauto', 'autoaprovar'],
    descricao: 'Aprova automaticamente quem pedir pra entrar no grupo (funciona se o grupo exige aprovação de admin)',
    uso: 'autoaprovacao on|off',
    soAdmin: true,
    botAdmin: true,
    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        if (arg === 'on') { salvarConfigGrupo(ctx.jid, 'autoaprovacao', '1'); return ctx.responder('✅ Aprovação automática *ligada*. Eu aceito quem pedir pra entrar.') }
        if (arg === 'off') { apagarConfigGrupo(ctx.jid, 'autoaprovacao'); return ctx.responder('✅ Aprovação automática *desligada*.') }
        await ctx.responder(`🚪 Aprovação automática: *${lerConfigGrupo(ctx.jid, 'autoaprovacao') === '1' ? 'ligada' : 'desligada'}*. Use *${ctx.config.prefixo}autoaprovacao on* ou *off*.`)
    }
}
