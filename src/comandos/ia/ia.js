import { perguntar, iaConfigurada, ErroGroq } from '../../groq.js'
import { lerConfigGrupo, salvarConfigGrupo, salvarTrocaIA, historicoIA, limparHistoricoIA, lembrarFato, memoriasDe, esquecerMemorias } from '../../banco.js'
import { conversaRecente } from '../../conversa.js'
import { contextInfoDe } from '../../mensagem.js'

const LIMITE_DIARIO = 40 // por pessoa, pra proteger o limite grátis do Groq
const HISTORICO_MS = 6 * 3600_000 // o papo com a IA "esfria" depois de 6h sem uso
const respostasDaIA = new Map() // chat -> ids das últimas mensagens que a IA mandou (pra continuar respondendo)
const ultimaVez = new Map() // usuario -> timestamp (freio pra quem responde a IA sem parar)

function usarCota(usuarioId) {
    const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    const chave = `${usuarioId}:${dia}`
    const usado = Number(lerConfigGrupo('uso_ia', chave) ?? 0)
    if (usado >= LIMITE_DIARIO) return false
    salvarConfigGrupo('uso_ia', chave, usado + 1)
    return true
}

function guardarIdResposta(jid, enviada) {
    const id = enviada?.key?.id
    if (!id) return
    const lista = respostasDaIA.get(jid) ?? []
    lista.push(id)
    if (lista.length > 30) lista.shift()
    respostasDaIA.set(jid, lista)
}

async function responderComIA(ctx, pergunta, { porResposta = false } = {}) {
    if (!usarCota(ctx.usuarioId)) return ctx.responder(`🤖 Você já usou as ${LIMITE_DIARIO} perguntas de hoje. Volta amanhã!`)
    const info = contextInfoDe(ctx.m.message)
    const q = info?.quotedMessage
    const textoCitado = q?.conversation || q?.extendedTextMessage?.text || q?.imageMessage?.caption || q?.videoMessage?.caption || ''
    // se a pessoa está respondendo a própria IA, essa mensagem já está no histórico: não precisa repetir
    const citada = porResposta ? '' : textoCitado

    await ctx.reagir('🤖')
    try {
        const { texto, fatos } = await perguntar({
            pergunta: pergunta || 'Explique ou comente essa mensagem.',
            nome: ctx.nome,
            citada,
            conversa: conversaRecente(ctx.jid, { pular: porResposta ? 1 : 0 }),
            historico: historicoIA(ctx.jid, HISTORICO_MS),
            memorias: memoriasDe(ctx.usuarioId)
        })
        const novos = fatos.filter((fato) => lembrarFato(ctx.usuarioId, fato)).length
        const resposta = texto.slice(0, 3500)
        salvarTrocaIA(ctx.jid, `${ctx.nome}: ${pergunta}`.slice(0, 700), resposta.slice(0, 900))
        guardarIdResposta(ctx.jid, await ctx.responder(novos ? `${resposta}\n\n_🧠 anotado na memória_` : resposta))
    } catch (erro) {
        console.error('Erro na IA:', erro instanceof ErroGroq ? `${erro.status} ${erro.message}` : erro.message)
        if (erro.status === 401 || erro.status === 403) return ctx.responder('🤖 A chave da IA foi recusada. Avise o dono do bot.')
        if (erro.status === 429) return ctx.responder('🤖 Muita gente usando a IA agora. Tenta de novo em um minutinho.')
        await ctx.responder('🤖 A IA não respondeu agora. Tenta de novo daqui a pouco.')
    }
}

export default {
    nome: 'ia',
    apelidos: ['ai', 'gpt', 'pergunta-ia', 'chatia'],
    descricao: `Conversa com a inteligência artificial (Groq). Ela lê a conversa recente do chat, lembra do papo e guarda fatos sobre você. Responda a mensagem dela pra continuar. Extras: "ia memoria", "ia esquecer", "ia limpar". ${LIMITE_DIARIO} perguntas por dia`,
    uso: 'ia sua pergunta',
    cooldown: 6,
    async executar(ctx) {
        if (!iaConfigurada()) return ctx.responder('🤖 A IA ainda não foi configurada (falta a chave do Groq no .env).')
        const p = ctx.config.prefixo
        const pergunta = ctx.texto.replace(/^\S+\s*/, '').trim()
        const sub = pergunta.toLowerCase()

        if (sub === 'memoria' || sub === 'memória') {
            const fatos = memoriasDe(ctx.usuarioId)
            return ctx.responder(fatos.length ? `🧠 *O que eu lembro sobre você:*\n\n${fatos.map((f) => `• ${f}`).join('\n')}\n\n_Pra apagar: ${p}ia esquecer_` : '🧠 Ainda não guardei nada sobre você. É só me contar algo, tipo "me chama de Rei".')
        }
        if (sub === 'esquecer') return ctx.responder(`🧠 Pronto, esqueci ${esquecerMemorias(ctx.usuarioId)} coisa(s) sobre você.`)
        if (sub === 'limpar') { limparHistoricoIA(ctx.jid); return ctx.responder('🧹 Zerei o histórico da conversa com a IA neste chat.') }

        const q = contextInfoDe(ctx.m.message)?.quotedMessage
        if (!pergunta && !q) return ctx.responder(`🤖 Pergunta alguma coisa: *${p}ia como funciona um buraco negro?*\n_Ela lê a conversa do chat, então dá pra perguntar "${p}ia resume o que o pessoal falou"._`)
        if (pergunta.length > 800) return ctx.responder('🤖 Pergunta grande demais (máx. 800 caracteres).')
        await responderComIA(ctx, pergunta)
    },

    // responder uma mensagem da IA continua a conversa, sem precisar digitar !ia
    async escutar(ctx) {
        const id = contextInfoDe(ctx.m.message)?.stanzaId
        if (!id || !respostasDaIA.get(ctx.jid)?.includes(id) || !iaConfigurada()) return false
        if (Date.now() - (ultimaVez.get(ctx.usuarioId) ?? 0) < 6000) return true
        ultimaVez.set(ctx.usuarioId, Date.now())
        await responderComIA(ctx, ctx.texto.slice(0, 800), { porResposta: true })
        return true
    }
}
