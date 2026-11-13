import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia, sortear } from '../../util.js'

const CAVALOS = ['🐎 Trovão', '🏇 Relâmpago', '🦄 Estrela', '🐴 Sombra', '🐎 Furacão']

export default {
    nome: 'corrida',
    apelidos: ['cavalos', 'horse'],
    descricao: 'Corrida de cavalos: escolhe o número (1 a 5) e aposta. Acertar o vencedor paga 4,5x',
    uso: 'corrida cavalo(1-5) valor',
    cooldown: 8,
    async executar(ctx) {
        const escolha = Number(ctx.args[0])
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = lerQuantia(ctx.args[1], u.moedas)
        if (!Number.isInteger(escolha) || escolha < 1 || escolha > 5 || !(aposta >= 10)) {
            return ctx.responder(`🏇 Use: *${ctx.config.prefixo}corrida 3 100*\n\n${CAVALOS.map((c, i) => `${i + 1}. ${c}`).join('\n')}`)
        }
        if (aposta > u.moedas) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)

        const vencedor = sortear(1, 5)
        const ganhou = vencedor === escolha
        const delta = ganhou ? Math.floor(aposta * 4.5) - aposta : -aposta
        mudarMoedas(ctx.usuarioId, delta)
        await ctx.progredir('aposta')
        const pista = CAVALOS.map((c, i) => `${'▫️'.repeat(i + 1 === vencedor ? 1 : sortear(2, 4))}${c}${i + 1 === vencedor ? ' 🏁' : ''}`).join('\n')
        await ctx.responder(`🏇 *CORRIDA DE CAVALOS*\n\n${pista}\n\n🏆 Venceu: *${CAVALOS[vencedor - 1]}*\n${ganhou ? `🎉 Você acertou! +${formatarMoedas(delta)}` : `😢 Você apostou no ${escolha}. Perdeu ${formatarMoedas(aposta)}`}\n👛 Saldo: ${formatarMoedas(u.moedas + delta)}`)
    }
}
