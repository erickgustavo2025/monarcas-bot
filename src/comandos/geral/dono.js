import { codigoDono, ehDono, virarDono, temDono } from '../../dono.js'

export default {
    nome: 'dono',
    apelidos: ['owner', 'souodono'],
    descricao: 'Vira dono do bot com o código que aparece no terminal onde o bot roda. O dono controla a GPU do Kaggle',
    uso: 'dono CODIGO',
    cooldown: 5,
    async executar(ctx) {
        if (ehDono(ctx)) return ctx.responder('👑 Você já é dono do bot.')
        const tentativa = ctx.args[0]?.toLowerCase()
        if (!tentativa) return ctx.responder(`👑 ${temDono() ? 'Já tem dono. Pra adicionar outro,' : 'Ainda não tem dono.'} olhe o terminal onde o bot roda: ele mostra um código. Mande *${ctx.config.prefixo}dono CODIGO*.`)
        if (tentativa !== codigoDono) return ctx.responder('🚫 Código errado.')
        virarDono(ctx)
        await ctx.responder('👑 Pronto, você agora é dono do bot. Pode usar *!gpu*.')
    }
}
