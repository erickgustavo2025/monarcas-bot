import { perguntar, iaConfigurada, ErroGroq } from '../../groq.js'
import { lerConfigGrupo, salvarConfigGrupo } from '../../banco.js'
import { contextInfoDe } from '../../mensagem.js'

const LIMITE_DIARIO = 40 // por pessoa, pra proteger o limite grátis do Groq

function usarCota(usuarioId) {
    const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    const chave = `${usuarioId}:${dia}`
    const usado = Number(lerConfigGrupo('uso_ia', chave) ?? 0)
    if (usado >= LIMITE_DIARIO) return false
    salvarConfigGrupo('uso_ia', chave, usado + 1)
    return true
}

export default {
    nome: 'ia',
    apelidos: ['ai', 'gpt', 'pergunta-ia', 'chatia'],
    descricao: `Pergunta qualquer coisa pra inteligência artificial (Groq). Dá pra responder uma mensagem pra ela usar de contexto. Limite de ${LIMITE_DIARIO} por dia por pessoa`,
    uso: 'ia sua pergunta',
    cooldown: 8,
    async executar(ctx) {
        if (!iaConfigurada()) return ctx.responder('🤖 A IA ainda não foi configurada (falta a chave do Groq no .env).')

        const pergunta = ctx.texto.replace(/^\S+\s*/, '').trim()
        const citada = contextInfoDe(ctx.m.message)?.quotedMessage
        const contexto = citada?.conversation || citada?.extendedTextMessage?.text || citada?.imageMessage?.caption || citada?.videoMessage?.caption || ''

        if (!pergunta && !contexto) return ctx.responder(`🤖 Pergunta alguma coisa: *${ctx.config.prefixo}ia como funciona um buraco negro?*\n_Dá pra responder uma mensagem com ${ctx.config.prefixo}ia pra ela ser usada de contexto._`)
        if (pergunta.length > 800) return ctx.responder('🤖 Pergunta grande demais (máx. 800 caracteres).')
        if (!usarCota(ctx.usuarioId)) return ctx.responder(`🤖 Você já usou as ${LIMITE_DIARIO} perguntas de hoje. Volta amanhã!`)

        await ctx.reagir('🤖')
        try {
            const { texto } = await perguntar({ pergunta: pergunta || 'Explique ou comente essa mensagem.', contexto, nome: ctx.nome })
            await ctx.responder(texto.slice(0, 3500))
        } catch (erro) {
            console.error('Erro na IA:', erro instanceof ErroGroq ? `${erro.status} ${erro.message}` : erro.message)
            if (erro.status === 401 || erro.status === 403) return ctx.responder('🤖 A chave da IA foi recusada. Avise o dono do bot.')
            if (erro.status === 429) return ctx.responder('🤖 Muita gente usando a IA agora. Tenta de novo em um minutinho.')
            await ctx.responder('🤖 A IA não respondeu agora. Tenta de novo daqui a pouco.')
        }
    }
}
