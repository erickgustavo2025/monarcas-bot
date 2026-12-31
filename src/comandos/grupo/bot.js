import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'
import { invalidarPermissaoGrupo } from '../../privacidade-ia.js'
import { esquecerConversa } from '../../conversa.js'

export default {
    nome: 'bot',
    apelidos: ['botonoff', 'ativarbot'],
    descricao: 'Liga ou desliga o bot neste grupo (desligado, ele ignora todos os comandos). Só admins',
    uso: 'bot on|off',
    soAdmin: true,
    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        const desligado = lerConfigGrupo(ctx.jid, 'bot_off') === '1'
        if (arg === 'off') { invalidarPermissaoGrupo(ctx.jid); esquecerConversa(ctx.jid); salvarConfigGrupo(ctx.jid, 'bot_off', '1'); return ctx.responder(`😴 Bot *desligado* neste grupo. Pra ligar de novo: *${ctx.config.prefixo}bot on*`) }
        if (arg === 'on') { if(desligado){invalidarPermissaoGrupo(ctx.jid);esquecerConversa(ctx.jid)} apagarConfigGrupo(ctx.jid, 'bot_off'); return ctx.responder('✅ Bot *ligado* neste grupo!') }
        await ctx.responder(`🤖 O bot está *${desligado ? 'desligado 😴' : 'ligado ✅'}* neste grupo.\nUse *${ctx.config.prefixo}bot on* ou *${ctx.config.prefixo}bot off*.`)
    }
}
