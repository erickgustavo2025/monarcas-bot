import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia } from '../../util.js'

const APOSTA_MINIMA = 10
const LADOS = { cara: 'CARA', coroa: 'COROA' }

export default {
    nome: 'moeda',
    apelidos: ['caraoucoroa', 'cc'],
    descricao: 'Cara ou coroa. Dá pra apostar moedas virtuais (ex.: 1k = 1000); dobra se acertar',
    uso: 'moeda [cara|coroa] [valor|tudo]',

    async executar(ctx) {
        const resultado = Math.random() < 0.5 ? 'cara' : 'coroa'
        const [escolha, quantia] = ctx.args.map((a) => a.toLowerCase())

        // sem aposta: só joga a moeda
        if (!escolha) return ctx.responder(`🪙 Deu *${LADOS[resultado]}*!`)

        if (!Object.hasOwn(LADOS, escolha) || !quantia || ctx.args.length > 2) {
            return ctx.recusar(`🪙 Pra apostar: *${ctx.config.prefixo}moeda cara 1k* (ou *coroa*, ou *tudo*).`)
        }

        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = lerQuantia(quantia, u.moedas)
        if (!Number.isSafeInteger(aposta) || aposta < APOSTA_MINIMA) {
            return ctx.recusar(`🪙 A aposta mínima é ${formatarMoedas(APOSTA_MINIMA)}.`)
        }
        if (aposta > u.moedas) {
            return ctx.recusar(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)
        }

        const ganhou = escolha === resultado
        const delta = ganhou ? aposta : -aposta
        if (!mudarMoedas(ctx.usuarioId, delta)) return ctx.recusar('💸 Saldo insuficiente.')
        ctx.confirmarEfeito?.()
        await ctx.progredir('aposta')

        await ctx.responder([
            `🪙 Deu *${LADOS[resultado]}*!`,
            '',
            ganhou ? `🎉 Você acertou! +${formatarMoedas(aposta)}` : `😢 Você errou! -${formatarMoedas(aposta)}`,
            `💰 Saldo: ${formatarMoedas(u.moedas + delta)}`
        ].join('\n'))
    }
}
