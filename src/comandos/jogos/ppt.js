import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia, escolher } from '../../util.js'

const JOGADAS = { pedra: '🪨', papel: '📄', tesoura: '✂️' }
const VENCE = { pedra: 'tesoura', papel: 'pedra', tesoura: 'papel' }
// botões com as três jogadas (mantendo a aposta, se tiver)
const botoes = (p, aposta) => Object.entries(JOGADAS).map(([j, e]) => ({ id: `${p}ppt ${j}${aposta ? ` ${aposta}` : ''}`, texto: `${e} ${j[0].toUpperCase()}${j.slice(1)}` }))

export default {
    nome: 'ppt',
    apelidos: ['pedrapapeltesoura', 'jokenpo'],
    descricao: 'Pedra, papel ou tesoura contra o bot. Aposta opcional: ganhou dobra',
    uso: 'ppt pedra|papel|tesoura [aposta]',
    cooldown: 4,

    async executar(ctx) {
        const minha = ctx.args[0]?.toLowerCase()
        const p = ctx.config.prefixo
        if (!Object.hasOwn(JOGADAS, minha ?? '')) {
            // "!ppt" sozinho ou "!ppt 50" (só a aposta): mostra as jogadas
            const apostaPedida = /^\d+$/.test(minha ?? '') ? minha : ''
            return ctx.responderComBotoes(`✊ Escolha: *${p}ppt pedra* (ou papel, tesoura). Pode apostar: *${p}ppt papel 50*`, botoes(p, apostaPedida))
        }

        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = ctx.args[1] ? lerQuantia(ctx.args[1], u.moedas) : 0
        if (Number.isNaN(aposta) || aposta < 0) return ctx.responder('💸 Aposta inválida.')
        if (aposta > u.moedas) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)

        const bot = escolher(Object.keys(JOGADAS))
        const placar = `Você ${JOGADAS[minha]}  x  ${JOGADAS[bot]} Bot`
        if (bot === minha) return ctx.responderComBotoes(`${placar}\n\n🤝 *Empate!* Ninguém perde nada.`, botoes(p, aposta))

        const ganhou = VENCE[minha] === bot
        const delta = ganhou ? aposta : -aposta
        if (delta) mudarMoedas(ctx.usuarioId, delta)
        const extra = aposta ? `\n💰 ${ganhou ? '+' : '-'}${formatarMoedas(aposta)} · Saldo: ${formatarMoedas(u.moedas + delta)}` : ''
        await ctx.responderComBotoes(`${placar}\n\n${ganhou ? '🎉 *Você ganhou!*' : '😢 *Você perdeu!*'}${extra}\n\n_De novo?_`, botoes(p, aposta && u.moedas + delta >= aposta ? aposta : 0))
    }
}
