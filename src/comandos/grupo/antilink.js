import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'

export default {
    nome: 'antilink',
    descricao: 'Apaga links de quem não é admin e dá aviso (3 avisos = removido). "on" bloqueia convites de grupo, "tudo" bloqueia qualquer link',
    uso: 'antilink on|tudo|off',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        const atual = lerConfigGrupo(ctx.jid, 'antilink')
        const rotulo = { on: 'convites de grupo', tudo: 'qualquer link' }

        if (!arg) {
            return ctx.responder(`🔗 Anti-link: *${atual ? `ligado (${rotulo[atual]})` : 'desligado'}*\n\nUse *${ctx.config.prefixo}antilink on*, *tudo* ou *off*.`)
        }
        if (arg === 'off') {
            apagarConfigGrupo(ctx.jid, 'antilink')
            return ctx.responder('✅ Anti-link *desligado*.')
        }
        if (arg !== 'on' && arg !== 'tudo') return ctx.responder('Use: *on*, *tudo* ou *off*.')
        salvarConfigGrupo(ctx.jid, 'antilink', arg)
        await ctx.responder(`✅ Anti-link *ligado* (${rotulo[arg]}). Admins podem mandar link à vontade.`)
    }
}
