import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'

export const PADRAO_BOAS_VINDAS = '👋 Bem-vindo(a), {nome}, ao *{grupo}*! Leia as regras com *!regras*.'

export default {
    nome: 'boasvindas',
    apelidos: ['welcome', 'bv'],
    descricao: 'Liga/desliga a mensagem de boas-vindas ou define o texto. Use {nome} e {grupo}',
    uso: 'boasvindas on|off|texto',
    soAdmin: true,

    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        if (!arg) {
            const ligado = lerConfigGrupo(ctx.jid, 'boasvindas') === '1'
            const msg = lerConfigGrupo(ctx.jid, 'boasvindas_msg') ?? PADRAO_BOAS_VINDAS
            return ctx.responder(`👋 Boas-vindas: *${ligado ? 'ligadas' : 'desligadas'}*\n\n_Mensagem atual:_\n${msg}\n\nUse *${ctx.config.prefixo}boasvindas on*, *off* ou escreva um texto novo (com {nome} e {grupo}).`)
        }
        if (arg === 'on') {
            salvarConfigGrupo(ctx.jid, 'boasvindas', '1')
            return ctx.responder('✅ Boas-vindas *ligadas*.')
        }
        if (arg === 'off') {
            apagarConfigGrupo(ctx.jid, 'boasvindas')
            return ctx.responder('✅ Boas-vindas *desligadas*.')
        }
        const texto = ctx.texto.replace(/^\S+\s*/, '').trim()
        if (texto.length > 1000) return ctx.responder('Muito grande! Máx. 1000 caracteres.')
        salvarConfigGrupo(ctx.jid, 'boasvindas_msg', texto)
        salvarConfigGrupo(ctx.jid, 'boasvindas', '1')
        await ctx.responder('✅ Mensagem salva e boas-vindas *ligadas*!')
    }
}
