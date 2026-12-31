export default {
    nome: 'dado',
    apelidos: ['d', 'roll'],
    descricao: 'Rola um dado (padrão 6 lados, máx. 1000)',
    uso: 'dado [lados]',

    async executar(ctx) {
        const lados = ctx.args.length ? Number(ctx.args[0]) : 6
        if (ctx.args.length > 1 || (ctx.args.length && !/^\d+$/.test(ctx.args[0])) || !Number.isInteger(lados) || lados < 2 || lados > 1000) {
            return ctx.recusar('🎲 Escolhe um número de lados entre 2 e 1000.')
        }
        const resultado = Math.floor(Math.random() * lados) + 1
        await ctx.responder(`🎲 Dado de ${lados} lados: *${resultado}*`)
    }
}
