import { obterUsuario, resgatarRendimento } from '../../banco.js'
import { formatarMoedas, formatarTempo } from '../../util.js'

const TAXA = 0.02
const TETO = 2000
const INTERVALO = 24 * 60 * 60 * 1000

export default {
    nome: 'rendimento',
    apelidos: ['juros', 'rendimentos'],
    descricao: `Seu dinheiro no banco rende ${TAXA * 100}% por dia (máx. ${TETO} moedas). Resgate uma vez a cada 24h`,
    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        if (u.banco < 100) return ctx.responder(`🏦 Você precisa de pelo menos 100 🪙 no banco. Use *${ctx.config.prefixo}depositar*.`)
        const ganho = resgatarRendimento(ctx.usuarioId, TAXA, INTERVALO, TETO)
        if (ganho === null) {
            const falta = Math.ceil((u.rendimento_em + INTERVALO - Date.now()) / 1000)
            return ctx.responder(`⏳ O rendimento de hoje já foi resgatado. Volta em *${formatarTempo(falta)}*.`)
        }
        await ctx.responder(`📈 *RENDIMENTO*\n\n+${formatarMoedas(ganho)} caíram no seu banco!\n🏦 Banco: ${formatarMoedas(u.banco + ganho)}`)
    }
}
