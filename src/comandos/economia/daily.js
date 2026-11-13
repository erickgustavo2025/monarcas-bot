import { obterUsuario, resgatarDaily } from '../../banco.js'
import { formatarMoedas, formatarTempo } from '../../util.js'

const RECOMPENSA = 500
const INTERVALO = 24 * 60 * 60 * 1000

export default {
    nome: 'daily',
    apelidos: ['diario', 'diária', 'diaria'],
    descricao: `Resgata ${RECOMPENSA} moedas grátis, uma vez por dia`,

    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)

        if (!resgatarDaily(ctx.usuarioId, RECOMPENSA, INTERVALO)) {
            const falta = Math.ceil((u.ultimo_daily + INTERVALO - Date.now()) / 1000)
            return ctx.responder(`⏳ Você já pegou seu daily hoje!\nVolta em *${formatarTempo(falta)}*.`)
        }

        await ctx.responder([
            '🎁 *DAILY RESGATADO!*',
            '',
            `+${formatarMoedas(RECOMPENSA)}`,
            `💰 Saldo: ${formatarMoedas(u.moedas + RECOMPENSA)}`
        ].join('\n'))
    }
}
