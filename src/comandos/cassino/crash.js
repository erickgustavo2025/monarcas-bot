import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia } from '../../util.js'

export default {
    nome: 'crash',
    apelidos: ['foguete', 'aviaozinho'],
    descricao: 'Escolhe um multiplicador-alvo e aposta: se o foguete passar dele, você ganha (alvo maior = mais arriscado)',
    uso: 'crash valor [alvo]  ex: crash 100 2.5',
    cooldown: 6,
    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = lerQuantia(ctx.args[0], u.moedas)
        const alvo = ctx.args[1] ? Number(ctx.args[1].replace(',', '.').replace(/x$/i, '')) : 2
        if (!(aposta >= 10) || !(alvo >= 1.1 && alvo <= 50)) {
            return ctx.responder(`🚀 Use: *${ctx.config.prefixo}crash 100 2.5* (aposta mínima 10 🪙; alvo de 1.1x a 50x, padrão 2x).`)
        }
        if (aposta > u.moedas) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)

        // P(foguete passar de x) = 0.96 / x  (margem pequena pra casa)
        const ponto = Math.max(1, Math.floor((0.96 / (1 - Math.random())) * 100) / 100)
        const ganhou = ponto >= alvo
        const delta = ganhou ? Math.floor(aposta * alvo) - aposta : -aposta
        mudarMoedas(ctx.usuarioId, delta)
        await ctx.progredir('aposta')
        await ctx.responder(`🚀 *CRASH*\n\nSeu alvo: *${alvo}x*\n💥 O foguete explodiu em *${ponto.toFixed(2)}x*\n\n${ganhou ? `🎉 Você ganhou! +${formatarMoedas(delta)}` : `😢 Perdeu ${formatarMoedas(aposta)}`}\n👛 Saldo: ${formatarMoedas(u.moedas + delta)}`)
    }
}
