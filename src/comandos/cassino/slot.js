import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia, escolher } from '../../util.js'

const SIMBOLOS = ['🍒', '🍋', '🍇', '🔔', '💎', '7️⃣']
const APOSTA_MINIMA = 10
// Com 2x o jogo devolvia 106,5% em média; com 1,7x devolve 94%
const PAR = 1.7

export default {
    nome: 'slot',
    apelidos: ['cacaniquel', 'maquininha'],
    descricao: 'Caça-níquel: 2 iguais paga 1,7x, 3 iguais paga 5x (💎 10x, 7️⃣ 20x)',
    uso: 'slot valor|tudo',

    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = lerQuantia(ctx.args[0], u.moedas)
        if (!(aposta >= APOSTA_MINIMA)) return ctx.responder(`🎰 Use: *${ctx.config.prefixo}slot 100* (mínimo ${formatarMoedas(APOSTA_MINIMA)}).`)
        if (aposta > u.moedas) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)

        const rodada = [escolher(SIMBOLOS), escolher(SIMBOLOS), escolher(SIMBOLOS)]
        const [a, b, c] = rodada
        let multiplicador = 0
        if (a === b && b === c) multiplicador = a === '7️⃣' ? 20 : a === '💎' ? 10 : 5
        else if (a === b || b === c || a === c) multiplicador = PAR

        const delta = Math.floor(aposta * multiplicador) - aposta
        mudarMoedas(ctx.usuarioId, delta)
        await ctx.progredir('aposta')
        const resultado = multiplicador === 0
            ? `😢 Perdeu ${formatarMoedas(aposta)}`
            : multiplicador === PAR
                ? `🙂 Par! 1,7x → +${formatarMoedas(delta)}`
                : `🎉 *JACKPOT ${multiplicador}x!* +${formatarMoedas(delta)}`

        await ctx.responder(`🎰 *CAÇA-NÍQUEL*\n\n┃ ${rodada.join(' ┃ ')} ┃\n\n${resultado}\n💰 Saldo: ${formatarMoedas(u.moedas + delta)}`)
    }
}
