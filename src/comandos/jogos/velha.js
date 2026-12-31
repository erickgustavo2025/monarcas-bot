import { escolher } from '../../util.js'

// jogo da velha entre dois membros do grupo. Estado em memória (some se o bot reiniciar).
const partidas = new Map() // jid do grupo -> partida
const LINHAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const NUMS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣']
const TEMPO_MAX = 10 * 60 * 1000

const desenhar = (tab) => [0, 3, 6].map((i) => tab.slice(i, i + 3).map((c, k) => c ?? NUMS[i + k]).join(' ')).join('\n')
const POSICOES = ['em cima, à esquerda', 'em cima, no meio', 'em cima, à direita', 'no meio, à esquerda', 'bem no meio', 'no meio, à direita', 'embaixo, à esquerda', 'embaixo, no meio', 'embaixo, à direita']
// lista com as casas livres: tocar numa linha manda o número, igual a digitar
const casasLivres = (tab, mencoes) => ({
    botao: 'Escolher casa',
    secoes: [{ titulo: 'Casas livres', linhas: tab.map((c, i) => (c ? null : { id: String(i + 1), titulo: `${NUMS[i]} Casa ${i + 1}`, descricao: POSICOES[i] })).filter(Boolean) }],
    mencoes
})
const vencedor = (tab) => LINHAS.find(([a, b, c]) => tab[a] && tab[a] === tab[b] && tab[a] === tab[c])

export default {
    nome: 'velha',
    apelidos: ['jogodavelha', 'ttt'],
    descricao: 'Jogo da velha com outra pessoa. Marca o adversário; ele aceita jogando. Só os participantes podem usar "velha parar"',
    uso: 'velha @pessoa',
    soGrupo: true,

    async executar(ctx) {
        const atual = partidas.get(ctx.jid)
        if (ctx.args[0]?.toLowerCase() === 'parar') {
            if (!atual || Date.now() - atual.inicio >= TEMPO_MAX) {
                partidas.delete(ctx.jid)
                return ctx.recusar('Não tem partida rolando.')
            }
            if (!atual.jogadores.some(j => j.id === ctx.usuarioId || ctx.idsDoUsuario?.includes(j.id))) {
                return ctx.recusar('Só quem está jogando pode cancelar essa partida.')
            }
            partidas.delete(ctx.jid)
            return ctx.responder('🛑 Partida cancelada.')
        }
        if (atual && Date.now() - atual.inicio < TEMPO_MAX) return ctx.responder('🎮 Já tem uma partida rolando nesse grupo! Os participantes podem usar *!velha parar* pra cancelar.')

        const [alvo] = await ctx.alvos()
        if (!alvo) return ctx.responder(`⭕ Marque com quem quer jogar: *${ctx.config.prefixo}velha @pessoa*`)
        if (alvo.usuarioId === ctx.usuarioId) return ctx.responder('🤨 Marca outra pessoa.')

        const eu = ctx.m.key.participant
        const partida = {
            tab: Array(9).fill(null), inicio: Date.now(),
            jogadores: [{ id: ctx.usuarioId, jid: eu, marca: '❌' }, { id: alvo.usuarioId, jid: alvo.jid, marca: '⭕' }],
            vez: escolher([0, 1])
        }
        partidas.set(ctx.jid, partida)
        const j = partida.jogadores[partida.vez]
        await ctx.responderComLista(`🎮 *JOGO DA VELHA*\n${ctx.textoMencao(partida.jogadores[0].jid)} ❌  x  ⭕ ${ctx.textoMencao(alvo.jid)}\n\n${desenhar(partida.tab)}\n\nComeça ${ctx.textoMencao(j.jid)} ${j.marca}. Manda o número da casa (1-9).`, casasLivres(partida.tab, partida.jogadores.map((x) => x.jid)))
    },

    // lê mensagens "1" a "9" de quem está jogando
    async escutar(ctx) {
        const partida = partidas.get(ctx.jid)
        if (!partida || !/^[1-9]$/.test(ctx.texto)) return false
        if (Date.now() - partida.inicio > TEMPO_MAX) { partidas.delete(ctx.jid); return false }

        const j = partida.jogadores[partida.vez]
        if (j.id !== ctx.usuarioId) return false
        const casa = Number(ctx.texto) - 1
        if (partida.tab[casa]) { await ctx.responder('Essa casa já está ocupada, escolhe outra.'); return true }

        partida.tab[casa] = j.marca
        const menc = partida.jogadores.map((x) => x.jid)
        const linha = vencedor(partida.tab)
        if (linha) {
            partidas.delete(ctx.jid)
            await ctx.responder({ text: `🏆 ${ctx.textoMencao(j.jid)} ${j.marca} *VENCEU!*\n\n${desenhar(partida.tab)}`, mentions: menc })
        } else if (partida.tab.every(Boolean)) {
            partidas.delete(ctx.jid)
            await ctx.responder(`🤝 *Deu velha!* Empate.\n\n${desenhar(partida.tab)}`)
        } else {
            partida.vez = 1 - partida.vez
            const prox = partida.jogadores[partida.vez]
            await ctx.responderComLista(`${desenhar(partida.tab)}\n\nVez de ${ctx.textoMencao(prox.jid)} ${prox.marca} (número da casa, 1-9)`, casasLivres(partida.tab, menc))
        }
        return true
    }
}
