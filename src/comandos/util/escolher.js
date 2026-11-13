import { escolher } from '../../util.js'

export default {
    nome: 'escolher',
    apelidos: ['decida', 'ou', 'sorte'],
    descricao: 'Escolhe uma opção pra você (separe por vírgula ou "ou")',
    uso: 'escolher pizza, hambúrguer, sushi',
    cooldown: 3,

    async executar(ctx) {
        const opcoes = ctx.args.join(' ').split(/,|;|\bou\b/i).map((o) => o.trim()).filter(Boolean)
        if (opcoes.length < 2) return ctx.responder(`🤔 Dá pelo menos 2 opções: *${ctx.config.prefixo}escolher pizza, sushi*`)
        await ctx.responder(`🤔 Eu escolho... *${escolher(opcoes)}*!`)
    }
}
