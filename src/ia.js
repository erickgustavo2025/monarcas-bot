// Tudo que a IA faz no chat: responder (comando ou resposta à mensagem dela), se intrometer na conversa
// de vez em quando e aprender as gírias de cada grupo.
import { perguntar, extrairGirias, iaConfigurada, ErroGroq } from './groq.js'
import { lerConfigGrupo, salvarConfigGrupo, salvarTrocaIA, historicoIA, lembrarFato, memoriasDe, giriasDe, salvarGiria } from './banco.js'
import { conversaRecente, registrarMensagem, nomeDe } from './conversa.js'
import { idsDoBot } from './grupo.js'
import { normalizar } from './identidade.js'
import { contextInfoDe } from './mensagem.js'
import { hoje } from './missoes.js'

export const LIMITE_DIARIO = 40 // perguntas por pessoa por dia
export const LIMITE_PERGUNTA = 5000 // caracteres que a pessoa pode mandar numa pergunta
const HISTORICO_MS = 6 * 3600_000 // o papo com a IA "esfria" depois de 6h
export const CHANCE_PADRAO = 4 // % de chance de se intrometer numa mensagem
const INTERVALO_INTROMETER = 8 * 60_000
const INTROMETER_POR_DIA = 40
const GIRIAS_A_CADA = 50 // mensagens novas no grupo
const GIRIAS_INTERVALO = 30 * 60_000

const respostasDaIA = new Map() // chat -> ids das últimas mensagens da IA (responder a elas continua o papo)
const ultimaIntromissao = new Map() // grupo -> timestamp
const contadorGirias = new Map() // grupo -> { msgs, ultima }

function contador(chave, limite) {
    const usado = Number(lerConfigGrupo('uso_ia', chave) ?? 0)
    if (usado >= limite) return false
    salvarConfigGrupo('uso_ia', chave, usado + 1)
    return true
}

export const ehRespostaDaIA = (jid, id) => Boolean(id && respostasDaIA.get(jid)?.includes(id))

function guardarIdResposta(jid, enviada) {
    const id = enviada?.key?.id
    if (!id) return
    const lista = respostasDaIA.get(jid) ?? []
    lista.push(id)
    if (lista.length > 30) lista.shift()
    respostasDaIA.set(jid, lista)
}

const ms = (ini) => `${Date.now() - ini}ms`

// De quem é a mensagem que a pessoa respondeu (a própria IA, alguém conhecido ou "outra pessoa")
function autorDaCitada(ctx, info) {
    if (ehRespostaDaIA(ctx.jid, info?.stanzaId)) return 'Monarcas Bot'
    const id = info?.participant ? normalizar(info.participant) : undefined
    if (!id) return 'outra pessoa'
    if (idsDoBot(ctx.sock).includes(id)) return 'Monarcas Bot'
    if (id === ctx.usuarioId) return ctx.nome
    return nomeDe([id]) ?? 'outra pessoa'
}

async function gerar(ctx, pergunta, { citada = '', citadaAutor = '', espontaneo = false, pularConversa = 0, registrarPergunta = false } = {}) {
    const ini = Date.now()
    const conversa = conversaRecente(ctx.jid, { pular: pularConversa })
    const { texto, fatos } = await perguntar({
        pergunta, nome: ctx.nome, citada, citadaAutor, espontaneo, conversa,
        // com a conversa na mão, o histórico antigo (todo mundo misturado) só atrapalha
        historico: conversa ? [] : historicoIA(ctx.jid, HISTORICO_MS),
        memorias: memoriasDe(ctx.usuarioId),
        girias: ctx.ehGrupo ? giriasDe(ctx.jid).slice(0, 25) : []
    })
    if (Date.now() - ini > 4000) console.warn(`[lento] Groq levou ${ms(ini)} (${espontaneo ? 'espontânea' : 'resposta'})`)
    const novos = espontaneo ? 0 : fatos.filter((f) => lembrarFato(ctx.usuarioId, f)).length
    const resposta = texto.slice(0, 3500)
    salvarTrocaIA(ctx.jid, `${ctx.nome}: ${pergunta}`.slice(0, LIMITE_PERGUNTA + 100), resposta.slice(0, 900))
    // a linha do tempo do chat passa a ter o pedido (comandos não entram sozinhos) e a resposta da IA
    if (registrarPergunta) registrarMensagem(ctx.jid, ctx.nome, pergunta)
    registrarMensagem(ctx.jid, `Monarcas Bot (respondendo ${ctx.nome})`, resposta)
    return novos ? `${resposta}\n\n_🧠 anotado na memória_` : resposta
}

// Resposta a quem chamou (!ia ou respondendo a mensagem da IA)
export async function responderComIA(ctx, pergunta, { porResposta = false } = {}) {
    if (!contador(`${ctx.usuarioId}:${hoje()}`, LIMITE_DIARIO)) return ctx.responder(`🤖 Tu já gastou as ${LIMITE_DIARIO} perguntas de hoje, fominha. Volta amanhã kkkk`)
    const info = contextInfoDe(ctx.m.message)
    const q = info?.quotedMessage
    const citada = (q?.conversation || q?.extendedTextMessage?.text || q?.imageMessage?.caption || q?.videoMessage?.caption || '')
    const t0 = Date.now()
    ctx.reagir('🤖').catch(() => {}) // a reação não precisa atrasar a resposta
    try {
        const texto = await gerar(ctx, pergunta || 'Comenta essa mensagem aí.', { citada, citadaAutor: citada ? autorDaCitada(ctx, info) : '', pularConversa: porResposta ? 1 : 0, registrarPergunta: !porResposta })
        const tEnvio = Date.now()
        guardarIdResposta(ctx.jid, await ctx.responder(texto))
        if (Date.now() - t0 > 4000) console.warn(`[lento] IA total ${ms(t0)} (gerar ${tEnvio - t0}ms, enviar pro WhatsApp ${ms(tEnvio)})`)
    } catch (erro) {
        console.error('Erro na IA:', erro instanceof ErroGroq ? `${erro.status} ${erro.message}` : erro.message)
        if (erro.status === 401 || erro.status === 403) return ctx.responder('🤖 A chave da IA foi recusada. Avise o dono do bot.')
        if (erro.status === 429) return ctx.responder('🤖 Muita gente usando a IA agora. Tenta de novo em um minutinho.')
        await ctx.responder('🤖 A IA não respondeu agora. Tenta de novo daqui a pouco.')
    }
}

export function chanceDoGrupo(jid) {
    const v = lerConfigGrupo(jid, 'ia_aleatorio')
    if (v === 'off') return 0
    return v ? Number(v) : CHANCE_PADRAO
}

// De vez em quando a IA entra na conversa sozinha (só em grupos, com freios pra não virar spam)
export async function talvezSeIntrometer(ctx) {
    if (!iaConfigurada() || !ctx.ehGrupo || ctx.texto.length < 12) return
    if (Math.random() * 100 >= chanceDoGrupo(ctx.jid)) return
    if (Date.now() - (ultimaIntromissao.get(ctx.jid) ?? 0) < INTERVALO_INTROMETER) return
    if (!contador(`grupo:${ctx.jid}:${hoje()}`, INTROMETER_POR_DIA)) return
    ultimaIntromissao.set(ctx.jid, Date.now())
    try {
        guardarIdResposta(ctx.jid, await ctx.responder(await gerar(ctx, ctx.texto.slice(0, 500), { espontaneo: true, pularConversa: 1 })))
    } catch (erro) {
        console.error('Erro na IA (espontânea):', erro.message)
    }
}

// Conta mensagens do grupo e, de tempos em tempos, aprende gírias novas (em segundo plano)
export function observarGirias(ctx) {
    if (!iaConfigurada() || !ctx.ehGrupo) return
    const c = contadorGirias.get(ctx.jid) ?? { msgs: 0, ultima: 0 }
    c.msgs++
    contadorGirias.set(ctx.jid, c)
    if (c.msgs < GIRIAS_A_CADA || Date.now() - c.ultima < GIRIAS_INTERVALO) return
    c.msgs = 0; c.ultima = Date.now()
    aprenderGirias(ctx.jid).catch((e) => console.error('Erro ao aprender gírias:', e.message))
}

export async function aprenderGirias(jid) {
    const conversa = conversaRecente(jid, { maxChars: 3500 })
    if (conversa.length < 200) return []
    const novas = await extrairGirias(conversa, giriasDe(jid).map((g) => g.termo))
    for (const g of novas) salvarGiria(jid, g.termo, g.significado)
    return novas
}
