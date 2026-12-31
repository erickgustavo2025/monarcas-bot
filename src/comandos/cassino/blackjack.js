import { obterUsuario, abrirAposta, fecharApostas } from '../../banco.js'
import { formatarMoedas, formatarTempo, lerQuantia, escolher } from '../../util.js'

const NAIPES = ['♠️', '♥️', '♦️', '♣️']
const FACES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const TEMPO = { ms: 5 * 60 * 1000 } // parado esse tempo, a mesa termina sozinha (objeto pra os testes encurtarem)

const mesas = new Map() // "chat:usuario" -> { id, aposta, jogador, dealer, timer }

const comprar = () => ({ face: escolher(FACES), naipe: escolher(NAIPES) })
const valorCarta = (c) => (c.face === 'A' ? 11 : ['J', 'Q', 'K'].includes(c.face) ? 10 : Number(c.face))
function total(mao) {
    let soma = mao.reduce((s, c) => s + valorCarta(c), 0)
    let ases = mao.filter((c) => c.face === 'A').length
    while (soma > 21 && ases-- > 0) soma -= 10
    return soma
}
const mostrar = (mao) => mao.map((c) => `${c.face}${c.naipe}`).join(' ')
const chave = (ctx) => `${ctx.jid}:${ctx.usuarioId}`
const jogadas = (p) => [{ id: `${p}pedir`, texto: '🃏 Pedir carta' }, { id: `${p}parar`, texto: '✋ Parar' }]

function mesa(ctx, m, escondeDealer) {
    return `🃏 *BLACKJACK* (aposta ${formatarMoedas(m.aposta)})\n\n🧑 Você: ${mostrar(m.jogador)} = *${total(m.jogador)}*\n🎩 Dealer: ${escondeDealer ? `${m.dealer[0].face}${m.dealer[0].naipe} ❓` : `${mostrar(m.dealer)} = *${total(m.dealer)}*`}`
}

// Cada jogada recomeça o relógio. Quem some fica com a mão que tinha: é o mesmo que !parar
function marcarTempo(ctx, m) {
    clearTimeout(m.timer)
    m.timer = setTimeout(() => {
        if (mesas.get(chave(ctx)) !== m) return
        parar(ctx, m, `⏰ Você ficou ${formatarTempo(Math.round(TEMPO.ms / 1000))} sem jogar, então parei com a mão que você tinha.`).catch((e) => console.error('Erro ao encerrar a mesa:', e))
    }, TEMPO.ms)
    m.timer.unref?.()
}

async function encerrar(ctx, m, resultado, aviso, progredir = false) {
    if (mesas.get(chave(ctx)) !== m) return
    const pagamentos = { vitoria: m.aposta * 2, blackjack: Math.floor(m.aposta * 2.5), empate: m.aposta, derrota: 0 }
    const credito = pagamentos[resultado]
    const liquidada = fecharApostas([m.id], [[ctx.usuarioId, credito]])
    clearTimeout(m.timer)
    mesas.delete(chave(ctx))
    if (!liquidada) return
    if (progredir) await ctx.progredir('aposta')
    const u = obterUsuario(ctx.usuarioId, ctx.nome)
    const texto = {
        vitoria: `🎉 *Você ganhou!* +${formatarMoedas(m.aposta)}`,
        blackjack: `🃏 *BLACKJACK!* +${formatarMoedas(credito - m.aposta)}`,
        empate: '🤝 *Empate.* Aposta devolvida.',
        derrota: `😢 *Você perdeu* ${formatarMoedas(m.aposta)}`
    }[resultado]
    const p = ctx.config.prefixo
    const denovo = u.moedas >= m.aposta ? [{ id: `${p}blackjack ${m.aposta}`, texto: `🔁 De novo (${m.aposta})` }] : []
    await ctx.responderComBotoes(`${aviso ? `${aviso}\n\n` : ''}${mesa(ctx, m, false)}\n\n${texto}\n👛 Saldo: ${formatarMoedas(u.moedas)}`, [...denovo, { id: `${p}saldo`, texto: '👛 Saldo' }])
}

export default {
    nome: 'blackjack',
    apelidos: ['bj', '21'],
    descricao: 'Blackjack contra o dealer: chegue o mais perto de 21 sem estourar. Blackjack paga 2,5x. Depois use !pedir e !parar',
    uso: 'blackjack valor|tudo',
    soGrupo: true,
    async executar(ctx) {
        const atual = mesas.get(chave(ctx))
        if (atual) return ctx.responderComBotoes(`🃏 Você já está jogando! Use *${ctx.config.prefixo}pedir* ou *${ctx.config.prefixo}parar*.\n\n${mesa(ctx, atual, true)}`, jogadas(ctx.config.prefixo))

        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = lerQuantia(ctx.args[0], u.moedas)
        if (!(aposta >= 10)) {
            const p = ctx.config.prefixo
            return ctx.responderComBotoes(`🃏 Use: *${p}blackjack 100* (mínimo 10 🪙).`, [100, 500, 1000].filter((v) => v <= u.moedas).map((v) => ({ id: `${p}blackjack ${v}`, texto: `🪙 Apostar ${v}` })))
        }
        const id = aposta <= u.moedas && abrirAposta({ usuario: ctx.usuarioId, mencao: ctx.m.key.participant, chat: ctx.jid, jogo: 'blackjack', valor: aposta })
        if (!id) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)

        const m = { id, aposta, jogador: [comprar(), comprar()], dealer: [comprar(), comprar()] }
        mesas.set(chave(ctx), m)
        // O blackjack natural termina antes de disponibilizar jogadas/timer
        // ou aguardar notificações da missão.
        const bjJogador = total(m.jogador) === 21
        const bjDealer = total(m.dealer) === 21
        if (bjJogador || bjDealer) return encerrar(ctx, m, bjJogador && bjDealer ? 'empate' : bjJogador ? 'blackjack' : 'derrota', undefined, true)
        marcarTempo(ctx, m)
        await ctx.progredir('aposta')
        if (mesas.get(chave(ctx)) !== m) return
        await ctx.responderComBotoes(`${mesa(ctx, m, true)}\n\n*${ctx.config.prefixo}pedir* mais uma carta ou *${ctx.config.prefixo}parar*?`, jogadas(ctx.config.prefixo))
    }
}

export const extras = [
    {
        nome: 'pedir',
        apelidos: ['hit', 'carta'],
        descricao: 'No blackjack: pede mais uma carta',
        uso: 'pedir',
        soGrupo: true,
        async executar(ctx) {
            const m = mesas.get(chave(ctx))
            if (!m) return ctx.responder(`🃏 Você não está numa mesa. Comece com *${ctx.config.prefixo}blackjack 100*.`)
            m.jogador.push(comprar())
            marcarTempo(ctx, m)
            const t = total(m.jogador)
            if (t > 21) return encerrar(ctx, m, 'derrota')
            if (t === 21) return parar(ctx, m)
            await ctx.responderComBotoes(`${mesa(ctx, m, true)}\n\n*${ctx.config.prefixo}pedir* ou *${ctx.config.prefixo}parar*?`, jogadas(ctx.config.prefixo))
        }
    },
    {
        nome: 'parar',
        apelidos: ['stand', 'fico'],
        descricao: 'No blackjack: fica com as cartas que tem e o dealer joga',
        uso: 'parar',
        soGrupo: true,
        async executar(ctx) {
            const m = mesas.get(chave(ctx))
            if (!m) return ctx.responder(`🃏 Você não está numa mesa. Comece com *${ctx.config.prefixo}blackjack 100*.`)
            await parar(ctx, m)
        }
    }
]

async function parar(ctx, m, aviso) {
    while (total(m.dealer) < 17) m.dealer.push(comprar())
    const j = total(m.jogador); const d = total(m.dealer)
    await encerrar(ctx, m, d > 21 || j > d ? 'vitoria' : j === d ? 'empate' : 'derrota', aviso)
}
