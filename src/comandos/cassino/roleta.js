import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia, sortear } from '../../util.js'

const VERMELHOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
const corDe = (n) => (n === 0 ? 'verde' : VERMELHOS.has(n) ? 'vermelho' : 'preto')
const EMOJI = { verde: '🟢', vermelho: '🔴', preto: '⚫' }

export default {
    nome: 'roleta',
    apelidos: ['roulette'],
    descricao: 'Aposta em vermelho/preto (2x), verde (14x) ou num número de 0 a 36 (36x)',
    uso: 'roleta vermelho|preto|verde|número valor',
    cooldown: 6,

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
        let multiplicador = 0
        if (ehNumero && Number(escolha) === numero) multiplicador = 36
        else if (ehCor && escolha === cor) multiplicador = cor === 'verde' ? 14 : 2

        const delta = aposta * multiplicador - aposta
        mudarMoedas(ctx.usuarioId, delta)
        await ctx.progredir('aposta')
        await ctx.responder(`🎡 *ROLETA*\n\nCaiu: ${EMOJI[cor]} *${numero}*\n\n${multiplicador ? `🎉 Ganhou ${multiplicador}x! +${formatarMoedas(delta)}` : `😢 Perdeu ${formatarMoedas(aposta)}`}\n💰 Saldo: ${formatarMoedas(u.moedas + delta)}`)
    }
}
