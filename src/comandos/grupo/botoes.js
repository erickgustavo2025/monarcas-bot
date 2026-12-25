import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'

export default {
    nome: 'botoes',
    apelidos: ['botões', 'listas'],
    descricao: 'Liga ou desliga os botões e listas do bot neste grupo (desligados, vem só texto e tudo continua funcionando pelos comandos). Só admins',
    uso: 'botoes on|off',
    soAdmin: true,
    async executar(ctx) {
        const p = ctx.config.prefixo
        const arg = ctx.args[0]?.toLowerCase()
        if (arg === 'off') { salvarConfigGrupo(ctx.jid, 'botoes_off', '1'); return ctx.responder(`🔘 Botões e listas *desligados* neste grupo. Os comandos continuam iguais. Pra ligar: *${p}botoes on*`) }
        if (arg === 'on') { apagarConfigGrupo(ctx.jid, 'botoes_off'); return ctx.responder('🔘 Botões e listas *ligados* neste grupo!') }
        const desligados = lerConfigGrupo(ctx.jid, 'botoes_off') === '1'
        await ctx.responderComBotoes(
            `🔘 Botões e listas estão *${desligados ? 'desligados' : 'ligados'}* neste grupo.\n_No iPhone os botões podem aparecer desativados; os comandos digitados sempre funcionam._\n\nUse *${p}botoes on* ou *${p}botoes off*.`,
            [{ id: `${p}botoes on`, texto: '✅ Ligar' }, { id: `${p}botoes off`, texto: '⛔ Desligar' }]
        )
    }
}
