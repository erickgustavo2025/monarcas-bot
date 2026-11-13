import { salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'

export default {
    nome: 'setregras',
    apelidos: ['definirregras'],
    descricao: 'Define as regras do grupo (use "apagar" pra remover)',
    uso: 'setregras texto',
    soAdmin: true,

    async executar(ctx) {
        const texto = ctx.texto.replace(/^\S+\s*/, '').trim()
        if (ctx.args.length === 0) return ctx.responder(`📜 Escreve as regras: *${ctx.config.prefixo}setregras 1. Respeito sempre...*`)
        if (ctx.args[0].toLowerCase() === 'apagar') {
            apagarConfigGrupo(ctx.jid, 'regras')
            return ctx.responder('🗑️ Regras apagadas.')
        }
        if (texto.length > 3000) return ctx.responder('📜 Muito grande! Máx. 3000 caracteres.')
        salvarConfigGrupo(ctx.jid, 'regras', texto)
        await ctx.responder('✅ Regras salvas! Todo mundo vê com *!regras*.')
    }
}
