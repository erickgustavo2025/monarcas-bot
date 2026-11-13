import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'

export const PADRAO_DESPEDIDA = '👋 {nome} saiu do *{grupo}*. Até mais!'

export default {
    nome: 'despedida',
    apelidos: ['bye', 'goodbye'],
    descricao: 'Liga/desliga a mensagem de despedida ou define o texto. Use {nome} e {grupo}',
    uso: 'despedida on|off|texto',
    soAdmin: true,

    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        if (!arg) {
            const ligado = lerConfigGrupo(ctx.jid, 'despedida') === '1'
            const msg = lerConfigGrupo(ctx.jid, 'despedida_msg') ?? PADRAO_DESPEDIDA
            return ctx.responder(`👋 Despedida: *${ligado ? 'ligada' : 'desligada'}*\n\n_Mensagem atual:_\n${msg}\n\nUse *${ctx.config.prefixo}despedida on*, *off* ou escreva um texto novo (com {nome} e {grupo}).`)
        }
        if (arg === 'on') {
            salvarConfigGrupo(ctx.jid, 'despedida', '1')
            return ctx.responder('✅ Despedida *ligada*.')
        }
        if (arg === 'off') {
            apagarConfigGrupo(ctx.jid, 'despedida')
            return ctx.responder('✅ Despedida *desligada*.')
        }
        const texto = ctx.texto.replace(/^\S+\s*/, '').trim()
        if (texto.length > 1000) return ctx.responder('Muito grande! Máx. 1000 caracteres.')
        salvarConfigGrupo(ctx.jid, 'despedida_msg', texto)
        salvarConfigGrupo(ctx.jid, 'despedida', '1')
        await ctx.responder('✅ Mensagem salva e despedida *ligada*!')
    }
}
