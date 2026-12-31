// Enquetes com prazo: o WhatsApp não encerra enquete nem conta voto pra bots, então o bot faz isso sozinho.
// Os votos chegam cifrados (só quem tem a chave da enquete, no caso o próprio bot, consegue ler).
import { createHash } from 'node:crypto'
import { decryptPollVote } from '@whiskeysockets/baileys'
import { buscarEnquete, salvarVoto, votosDaEnquete, enquetesVencidas, encerrarEnquete, limparEnquetesAntigas, prepararEncerramentoEnquete, reivindicarResultadoEnquete, adiarResultadoEnquete } from './banco.js'
import { idsDoBot } from './grupo.js'
import { idsDoRemetente, idDoRemetente, normalizar } from './identidade.js'
import { formatarTempo } from './util.js'
import { entregarVencidos, entregarPaginas, relogio } from './fila.js'

const hashDaOpcao = (nome) => createHash('sha256').update(nome).digest('hex')

// Tenta decifrar o voto. O WhatsApp pode ter usado o id do bot/votante como número ou como LID: testa as
// combinações (um palpite errado simplesmente falha na autenticação, então não existe resultado "falso").
function decifrar(sock, enquete, m, vote) {
    const bot = idsDoBot(sock)
    const criadores = [...new Set([...bot, sock.user?.id, sock.user?.lid].filter(Boolean))]
    const k = m.key
    const bruto = m.key.fromMe
        ? [...bot, sock.user?.id, sock.user?.lid]
        : [k.participant, k.participantAlt, k.remoteJid, k.remoteJidAlt]
    const votantes = [...new Set(bruto.filter((j) => j && !j.endsWith('@g.us')).flatMap((j) => [j, normalizar(j)]))]
    const chave = Buffer.from(enquete.segredo, 'base64')
    for (const pollCreatorJid of criadores) {
        for (const voterJid of votantes) {
            try {
                return decryptPollVote(vote, { pollCreatorJid, pollMsgId: enquete.id, pollEncKey: chave, voterJid })
            } catch { /* combinação errada */ }
        }
    }
    return null
}

// Chamado pra toda mensagem de voto que chega. Retorna true se era voto de uma enquete que o bot acompanha.
export function registrarVoto(sock, m) {
    const u = m.message?.pollUpdateMessage
    const id = u?.pollCreationMessageKey?.id
    if (!u?.vote || !id) return false
    const enquete = buscarEnquete(id)
    if (!enquete || enquete.jid !== m.key.remoteJid || enquete.encerrada || (enquete.fim !== null && Date.now() >= enquete.fim)) return false
    const voto = decifrar(sock, enquete, m, u.vote)
    if (!voto) {
        console.warn(`[enquete] não consegui decifrar um voto da enquete ${id}`)
        return false
    }
    const ids = m.key.fromMe ? idsDoBot(sock) : idsDoRemetente(m)
    const votante = m.key.fromMe ? (ids.find((j) => j.endsWith('@lid')) ?? ids[0]) : idDoRemetente(m)
    const selecionadas = (voto.selectedOptions ?? []).map((o) => Buffer.from(o).toString('hex'))
    return salvarVoto(id, votante, ids, selecionadas, Number(u.senderTimestampMs ?? Date.now()), m.key.remoteJid)
}

// { opcoes: [{ nome, votos, pct }], pessoas }
export function contar(enquete) {
    const votos = votosDaEnquete(enquete.id)
    const pessoas = votos.filter((v) => v.selecionadas.length).length
    const opcoes = enquete.opcoes.map((nome) => {
        const h = hashDaOpcao(nome)
        const n = votos.filter((v) => v.selecionadas.includes(h)).length
        return { nome, votos: n, pct: pessoas ? Math.round((n / pessoas) * 100) : 0 }
    })
    return { opcoes, pessoas }
}

const MEDALHAS = ['🥇', '🥈', '🥉']
const barra = (pct) => '▰'.repeat(Math.round(pct / 10)) + '▱'.repeat(10 - Math.round(pct / 10))

export function formatarResultado(enquete, { final = false, agora = Date.now() } = {}) {
    const { opcoes, pessoas } = contar(enquete)
    const ordenadas = [...opcoes].sort((a, b) => b.votos - a.votos)
    const linhas = ordenadas.map((o, i) => `${o.votos > 0 && i < 3 ? MEDALHAS[i] : '▫️'} *${o.nome}*: ${o.votos} voto${o.votos === 1 ? '' : 's'} (${o.pct}%)\n${barra(o.pct)}`)
    const topo = ordenadas[0]?.votos ?? 0
    const lideres = topo > 0 ? ordenadas.filter((o) => o.votos === topo) : []
    let rodape
    if (!pessoas) rodape = final ? '😴 Ninguém votou.' : '😴 Ainda ninguém votou.'
    else if (final) rodape = lideres.length === 1 ? `🏆 *${lideres[0].nome}* venceu!` : `🤝 Empate entre ${lideres.map((o) => `*${o.nome}*`).join(' e ')}.`
    else rodape = enquete.fim ? `⏳ Termina em ${formatarTempo(Math.max(1, Math.round((enquete.fim - agora) / 1000)))}.` : ''
    return [
        final ? '📊 *ENQUETE ENCERRADA*' : '📊 *PARCIAL DA ENQUETE*',
        `_${enquete.pergunta}_`,
        '',
        linhas.join('\n\n'),
        '',
        `👥 ${pessoas} ${pessoas === 1 ? 'pessoa votou' : 'pessoas votaram'}`,
        rodape,
        final ? '_Votos depois daqui não contam._' : ''
    ].filter((l, i, a) => l !== '' || (a[i - 1] !== '' && i !== a.length - 1)).join('\n').trim()
}

function entregaResultados(sock, timeoutMs) {
    return {
        nome: 'enquete', timeoutMs,
        venceuEm: (e) => e.resultado_em ?? e.fim,
        reivindicar: (e, agora, ate) => reivindicarResultadoEnquete(e.id, agora, ate),
        adiar: (e, quando) => adiarResultadoEnquete(e.id, quando),
        concluir: (e) => encerrarEnquete(e.id),
        entregar: (e) => sock.sendMessage(e.jid, { text: formatarResultado(e, { final: true }) }, { messageId: e.envio_id })
    }
}

export async function encerrar(sock, enquete, { timeoutMs } = {}) {
    // A reivindicação de resultado é compartilhada pelo comando e pelo relógio.
    prepararEncerramentoEnquete(enquete.id, enquete.jid)
    const atual = buscarEnquete(enquete.id)
    if (!atual || atual.jid !== enquete.jid || !atual.resultado_pendente) return 'concluido'
    const [resultado] = await entregarVencidos([atual], entregaResultados(sock, timeoutMs))
    return resultado
}

export const entregarResultados = (sock, { timeoutMs } = {}) =>
    entregarPaginas(enquetesVencidas, entregaResultados(sock, timeoutMs))

let sockAtual
let timer

export function iniciarEnquetes(sock) {
    sockAtual = sock
    try { limparEnquetesAntigas() } catch { /* limpeza não é essencial */ }
    timer ??= relogio(() => entregarResultados(sockAtual))
}
