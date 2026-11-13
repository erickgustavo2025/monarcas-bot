import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

const APOSTA_MINIMA = 10
const LADOS = { cara: 'CARA', coroa: 'COROA' }

export default {
    nome: 'moeda',
    apelidos: ['caraoucoroa', 'cc'],
    descricao: 'Cara ou coroa. Dá pra apostar moedas: dobra se acertar',
    uso: 'moeda [cara|coroa] [valor|tudo]',
    cooldown: 3,

    async executar(ctx) {
        const resultado = Math.random() < 0.5 ? 'cara' : 'coroa'
        const [escolha, quantia] = ctx.args.map((a) => a.toLowerCase())

        // sem aposta: só joga a moeda
        if (!escolha) return ctx.responder(`🪙 Deu *${LADOS[resultado]}*!`)

        if (!Object.hasOwn(LADOS, escolha) || !quantia) {
            return ctx.responder(`🪙 Pra apostar: *${ctx.config.prefixo}moeda cara 100* (ou *coroa*, ou *tudo*).`)
        }

        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = quantia === 'tudo' ? u.moedas : Number(quantia)
        if (!Number.isInteger(aposta) || aposta < APOSTA_MINIMA) {
            return ctx.responder(`🪙 A aposta mínima é ${formatarMoedas(APOSTA_MINIMA)}.`)
        }
        if (aposta > u.moedas) {
            return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)
        }

        const ganhou = escolha === resultado
        const delta = ganhou ? aposta : -aposta
        mudarMoedas(ctx.usuarioId, delta)
        await ctx.progredir('aposta')

        await ctx.responder([
            `🪙 Deu *${LADOS[resultado]}*!`,
            '',
            ganhou ? `🎉 Você acertou! +${formatarMoedas(aposta)}` : `😢 Você errou! -${formatarMoedas(aposta)}`,
            `💰 Saldo: ${formatarMoedas(u.moedas + delta)}`
        ].join('\n'))
    }
}
