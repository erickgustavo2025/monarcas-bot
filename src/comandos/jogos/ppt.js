import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia, escolher } from '../../util.js'

const JOGADAS = { pedra: '🪨', papel: '📄', tesoura: '✂️' }
const VENCE = { pedra: 'tesoura', papel: 'pedra', tesoura: 'papel' }

export default {
    nome: 'ppt',
    apelidos: ['pedrapapeltesoura', 'jokenpo'],
    descricao: 'Pedra, papel ou tesoura contra o bot. Aposta opcional: ganhou dobra',
    uso: 'ppt pedra|papel|tesoura [aposta]',
    cooldown: 4,

    async executar(ctx) {
        const minha = ctx.args[0]?.toLowerCase()
        if (!Object.hasOwn(JOGADAS, minha ?? '')) return ctx.responder(`✊ Use: *${ctx.config.prefixo}ppt pedra* (ou papel, tesoura). Pode apostar: *${ctx.config.prefixo}ppt papel 50*`)

        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = ctx.args[1] ? lerQuantia(ctx.args[1], u.moedas) : 0
        if (Number.isNaN(aposta) || aposta < 0) return ctx.responder('💸 Aposta inválida.')
        if (aposta > u.moedas) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)

        const bot = escolher(Object.keys(JOGADAS))
        const placar = `Você ${JOGADAS[minha]}  x  ${JOGADAS[bot]} Bot`
        if (bot === minha) return ctx.responder(`${placar}\n\n🤝 *Empate!* Ninguém perde nada.`)

        const ganhou = VENCE[minha] === bot
        const delta = ganhou ? aposta : -aposta
        if (delta) mudarMoedas(ctx.usuarioId, delta)
        const extra = aposta ? `\n💰 ${ganhou ? '+' : '-'}${formatarMoedas(aposta)} · Saldo: ${formatarMoedas(u.moedas + delta)}` : ''
        await ctx.responder(`${placar}\n\n${ganhou ? '🎉 *Você ganhou!*' : '😢 *Você perdeu!*'}${extra}`)
    }
}
