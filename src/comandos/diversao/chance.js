import { sortear } from '../../util.js'

export default {
    nome: 'chance',
    apelidos: ['probabilidade', 'sera'],
    descricao: 'Diz a chance (em %) de algo acontecer',
    uso: 'chance de eu ficar rico',
    cooldown: 4,
    async executar(ctx) {
        const frase = ctx.args.join(' ')
        if (!frase) return ctx.responder(`🎲 Use: *${ctx.config.prefixo}chance de chover amanhã*`)
        await ctx.responder(`🎲 A chance ${frase.startsWith('de') ? '' : 'de '}${frase} é de *${sortear(0, 100)}%*!`)
    }
}
