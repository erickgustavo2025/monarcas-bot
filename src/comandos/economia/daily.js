import { obterUsuario, resgatarDaily, definirSequencia, darItem } from '../../banco.js'
import { formatarMoedas, formatarTempo } from '../../util.js'

const BASE = 500
const POR_DIA = 100 // a cada dia seguido, +100 (até 10 dias)
export const INTERVALO_DAILY = 24 * 60 * 60 * 1000
const PERDE_SEQUENCIA = 48 * 60 * 60 * 1000 // ficar mais de 2 dias sem pegar zera a sequência

export default {
    nome: 'daily',
    apelidos: ['diario', 'diária', 'diaria'],
    descricao: `Resgata moedas grátis 1x por dia. Dias seguidos aumentam o prêmio (até ${BASE + POR_DIA * 9}) e a cada 7 dias vem um Baú Raro`,
    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const sequencia = u.ultimo_daily && Date.now() - u.ultimo_daily < PERDE_SEQUENCIA ? u.sequencia + 1 : 1
        const recompensa = BASE + Math.min(sequencia - 1, 9) * POR_DIA

        if (!resgatarDaily(ctx.usuarioId, recompensa, INTERVALO_DAILY)) {
            const falta = Math.ceil((u.ultimo_daily + INTERVALO_DAILY - Date.now()) / 1000)
            return ctx.responder(`⏳ Você já pegou seu daily hoje!\nVolta em *${formatarTempo(falta)}* (🔥 sequência de ${u.sequencia} ${u.sequencia === 1 ? 'dia' : 'dias'}).`)
        }
        definirSequencia(ctx.usuarioId, sequencia)
        const bau = sequencia % 7 === 0
        if (bau) darItem(ctx.usuarioId, 'bau_raro', 1)

        await ctx.responder([
            '🎁 *DAILY RESGATADO!*',
            '',
            `+${formatarMoedas(recompensa)}`,
            `🔥 Sequência: *${sequencia}* ${sequencia === 1 ? 'dia' : 'dias'}${sequencia < 10 ? ` (amanhã: +${formatarMoedas(BASE + Math.min(sequencia, 9) * POR_DIA)})` : ' (prêmio máximo!)'}`,
            ...(bau ? ['🔵 *Bônus de 7 dias:* você ganhou um Baú Raro! (*!bau*)'] : []),
            `💰 Saldo: ${formatarMoedas(u.moedas + recompensa)}`
        ].join('\n'))
    }
}
