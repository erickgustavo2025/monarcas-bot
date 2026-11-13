import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'

export default {
    nome: 'antiflood',
    apelidos: ['antispam'],
    descricao: 'Apaga mensagens de quem manda mais de 6 em 8 segundos (não vale pra admins). Reincidência dá aviso',
    uso: 'antiflood on|off',
    soAdmin: true,
    botAdmin: true,
    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        if (arg === 'on') { salvarConfigGrupo(ctx.jid, 'antiflood', '1'); return ctx.responder('🌊 Anti-flood *ligado*.') }
        if (arg === 'off') { apagarConfigGrupo(ctx.jid, 'antiflood'); return ctx.responder('🌊 Anti-flood *desligado*.') }
        await ctx.responder(`🌊 Anti-flood: *${lerConfigGrupo(ctx.jid, 'antiflood') === '1' ? 'ligado' : 'desligado'}*. Use *${ctx.config.prefixo}antiflood on* ou *off*.`)
    }
}
