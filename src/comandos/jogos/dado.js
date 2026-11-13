export default {
    nome: 'dado',
    apelidos: ['d', 'roll'],
    descricao: 'Rola um dado (padrão 6 lados, máx. 1000)',
    uso: 'dado [lados]',
    cooldown: 2,

    async executar(ctx) {
        const lados = Number(ctx.args[0]) || 6
        if (!Number.isInteger(lados) || lados < 2 || lados > 1000) {
            return ctx.responder('🎲 Escolhe um número de lados entre 2 e 1000.')
        }
        const resultado = Math.floor(Math.random() * lados) + 1
        await ctx.responder(`🎲 Dado de ${lados} lados: *${resultado}*`)
    }
}
