import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia } from '../../util.js'

// [chance acumulada, variação]
const RESULTADOS = [[0.30, -0.30], [0.50, -0.10], [0.75, 0.15], [0.95, 0.40], [1, 1.20]]

export default {
    nome: 'investir',
    apelidos: ['invest', 'bolsa'],
    descricao: 'Investe moedas da carteira: pode render até +120% ou perder até 30%. Mínimo 100, a cada hora',
    uso: 'investir valor|tudo',
    cooldown: 60 * 60,
    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const valor = lerQuantia(ctx.args[0], u.moedas)
        if (!(valor >= 100)) return ctx.recusar(`📊 Use: *${ctx.config.prefixo}investir 500* (mínimo 100 🪙).`)
        if (valor > u.moedas) return ctx.recusar(`💸 Você só tem ${formatarMoedas(u.moedas)} na carteira.`)

        const sorte = Math.random()
        const [, variacao] = RESULTADOS.find(([limite]) => sorte < limite)
        const delta = Math.round(valor * variacao)
        if (!mudarMoedas(ctx.usuarioId, delta)) return ctx.recusar('💸 Não deu pra concluir o investimento.')
        ctx.confirmarEfeito()
        const pct = Math.round(variacao * 100)
        await ctx.responder(`📊 *INVESTIMENTO*\n\nVocê investiu ${formatarMoedas(valor)}\n${delta >= 0 ? `📈 Valorizou ${pct}%! +${formatarMoedas(delta)}` : `📉 Desvalorizou ${-pct}%... -${formatarMoedas(-delta)}`}\n👛 Carteira: ${formatarMoedas(u.moedas + delta)}`)
    }
}
