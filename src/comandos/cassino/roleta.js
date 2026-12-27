import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia, sortear } from '../../util.js'

const VERMELHOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
const corDe = (n) => (n === 0 ? 'verde' : VERMELHOS.has(n) ? 'vermelho' : 'preto')
// Quanto cada aposta paga (0 = perdeu). O verde é só a casa 0, então paga igual a apostar no número 0.
export function multiplicadorDa(escolha, numero) {
    if (/^\d+$/.test(escolha)) return Number(escolha) === numero ? 36 : 0
    if (escolha !== corDe(numero)) return 0
    return escolha === 'verde' ? 36 : 2
}
const EMOJI = { verde: '🟢', vermelho: '🔴', preto: '⚫' }

export default {
    nome: 'roleta',
    apelidos: ['roulette'],
    descricao: 'Aposta em vermelho/preto (2x), verde ou num número de 0 a 36 (36x)',
    uso: 'roleta vermelho|preto|verde|número valor',

    async executar(ctx) {
        const escolha = ctx.args[0]?.toLowerCase()
        const ehNumero = /^\d{1,2}$/.test(escolha ?? '') && Number(escolha) <= 36
        const ehCor = ['vermelho', 'preto', 'verde'].includes(escolha)
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = lerQuantia(ctx.args[1], u.moedas)

        if (!(ehNumero || ehCor) || !(aposta >= 10)) {
            return ctx.responder(`🎡 Use: *${ctx.config.prefixo}roleta vermelho 100* (ou preto, verde, ou um número de 0 a 36). Mínimo 10 🪙.`)
        }
        if (aposta > u.moedas) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)

        const numero = sortear(0, 36)
        const cor = corDe(numero)
        const multiplicador = multiplicadorDa(escolha, numero)

        const delta = aposta * multiplicador - aposta
        mudarMoedas(ctx.usuarioId, delta)
        await ctx.progredir('aposta')
        await ctx.responder(`🎡 *ROLETA*\n\nCaiu: ${EMOJI[cor]} *${numero}*\n\n${multiplicador ? `🎉 Ganhou ${multiplicador}x! +${formatarMoedas(delta)}` : `😢 Perdeu ${formatarMoedas(aposta)}`}\n💰 Saldo: ${formatarMoedas(u.moedas + delta)}`)
    }
}
