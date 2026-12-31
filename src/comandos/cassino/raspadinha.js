import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, escolher } from '../../util.js'

export const CUSTO = 50
export const PREMIOS = { '💎': 200, '💰': 120, '⭐': 80, '🍀': 50, '🔔': 40, '🍒': 30 }

// Símbolo que aparece 3 vezes ou mais (se forem dois, o que vale mais). undefined = não ganhou
export function vencedorDa(celulas) {
    const contagem = {}
    for (const c of celulas) contagem[c] = (contagem[c] ?? 0) + 1
    return Object.entries(contagem).filter(([, n]) => n >= 3).sort((a, b) => PREMIOS[b[0]] - PREMIOS[a[0]])[0]?.[0]
}

export default {
    nome: 'raspadinha',
    apelidos: ['raspa', 'scratch'],
    descricao: `Raspadinha de ${CUSTO} moedas: 3 símbolos iguais ou mais ganham prêmio (até 200)`,
    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        if (u.moedas < CUSTO) return ctx.responder(`💸 A raspadinha custa ${formatarMoedas(CUSTO)} e você tem ${formatarMoedas(u.moedas)}.`)

        const simbolos = Object.keys(PREMIOS)
        const celulas = Array.from({ length: 6 }, () => escolher(simbolos))
        const vencedor = vencedorDa(celulas)
        const premio = vencedor ? PREMIOS[vencedor] : 0

        mudarMoedas(ctx.usuarioId, premio - CUSTO)
        await ctx.progredir('aposta')
        await ctx.responder(`🎟️ *RASPADINHA*\n\n${celulas.slice(0, 3).join(' ')}\n${celulas.slice(3).join(' ')}\n\n${premio ? `🎉 Três ${vencedor}! Prêmio de ${formatarMoedas(premio)}` : '😢 Nada dessa vez.'}\n👛 Saldo: ${formatarMoedas(u.moedas + premio - CUSTO)}`)
    }
}
