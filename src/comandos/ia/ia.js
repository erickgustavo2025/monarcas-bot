import { iaConfigurada } from '../../groq.js'
import { memoriasDe, esquecerMemorias, limparHistoricoIA, giriasDe, esquecerGirias, salvarConfigGrupo } from '../../banco.js'
import { responderComIA, ehRespostaDaIA, chanceDoGrupo, aprenderGirias, CHANCE_PADRAO, LIMITE_PERGUNTA } from '../../ia.js'
import { contextInfoDe } from '../../mensagem.js'

const ultimaVez = new Map() // freio pra quem responde a IA sem parar

export default {
    nome: 'ia',
    apelidos: ['ai', 'gpt', 'pergunta-ia', 'chatia'],
    descricao: `Conversa com a IA sarcástica do grupo (Groq). Ela lê a conversa, lembra do papo, guarda fatos sobre você, aprende as gírias do grupo e às vezes se intromete sozinha. Responda a mensagem dela pra continuar. Extras: ia memoria · ia esquecer · ia limpar · ia girias · ia aleatorio on/off/% (admin)`,
    uso: 'ia sua pergunta',
    async executar(ctx) {
        if (!iaConfigurada()) return ctx.responder('🤖 A IA ainda não foi configurada (falta a chave do Groq no .env).')
        const p = ctx.config.prefixo
        const pergunta = ctx.texto.replace(/^\S+\s*/, '').trim()
        const [sub, valor] = pergunta.toLowerCase().split(/\s+/)

        if (sub === 'memoria' || sub === 'memória') {
            const fatos = memoriasDe(ctx.usuarioId)
            return ctx.responder(fatos.length ? `🧠 *O que eu sei sobre você:*\n\n${fatos.map((f) => `• ${f}`).join('\n')}\n\n_Pra apagar: ${p}ia esquecer_` : '🧠 Ainda não sei nada sobre você. Me conta algo, tipo "me chama de Rei".')
        }
        if (sub === 'esquecer') { const n = esquecerMemorias(ctx.usuarioId); return ctx.responder(n ? `🧠 Pronto, esqueci ${n} ${n === 1 ? 'coisa' : 'coisas'} sobre você.` : '🧠 Eu não lembrava de nada sobre você.') }
        if (sub === 'limpar') { limparHistoricoIA(ctx.jid); return ctx.responder('🧹 Zerei o histórico do papo com a IA neste chat.') }

        if (sub === 'girias' || sub === 'gírias') {
            if (!ctx.ehGrupo) return ctx.responder('🗣️ Gírias são aprendidas nos grupos.')
            if (valor === 'aprender' && await ctx.souAdmin()) { await aprenderGirias(ctx.jid) }
            if (valor === 'esquecer' && await ctx.souAdmin()) { const n = esquecerGirias(ctx.jid); return ctx.responder(n ? `🗣️ Esqueci ${n} ${n === 1 ? 'gíria' : 'gírias'} deste grupo.` : '🗣️ Eu não tinha aprendido nenhuma gíria aqui.') }
            const lista = giriasDe(ctx.jid)
            return ctx.responder(lista.length ? `🗣️ *Gírias que aprendi aqui* (${lista.length})\n\n${lista.map((g) => `• *${g.termo}*: ${g.significado}`).join('\n')}` : '🗣️ Ainda não aprendi gíria nenhuma aqui. Conversem mais que eu pego o jeito de vocês.')
        }

        if (sub === 'aleatorio' || sub === 'aleatório') {
            if (!ctx.ehGrupo) return ctx.responder('🎲 Isso é configurado por grupo.')
            if (!valor) return ctx.responder(`🎲 Chance de eu me intrometer nas conversas: *${chanceDoGrupo(ctx.jid)}%* por mensagem (padrão ${CHANCE_PADRAO}%).\nAdmin muda com *${p}ia aleatorio 10*, *on* ou *off*.`)
            if (!await ctx.souAdmin()) return ctx.responder('🚫 Só admin muda isso.')
            const n = valor === 'on' ? CHANCE_PADRAO : valor === 'off' ? 'off' : Number(valor)
            if (n !== 'off' && !(n >= 1 && n <= 30)) return ctx.responder('🎲 Use *on*, *off* ou um número de 1 a 30 (%).')
            salvarConfigGrupo(ctx.jid, 'ia_aleatorio', n)
            return ctx.responder(n === 'off' ? '🤐 Beleza, só falo quando me chamarem.' : `🎲 Fechou: ${n}% de chance de eu dar pitaco em cada mensagem.`)
        }

        const q = contextInfoDe(ctx.m.message)?.quotedMessage
        if (!pergunta && !q) return ctx.responder(`🤖 Fala, pergunta alguma coisa: *${p}ia como funciona um buraco negro?*\n_Eu leio a conversa, então dá pra pedir "${p}ia resume o que o pessoal falou"._`)
        if (pergunta.length > LIMITE_PERGUNTA) return ctx.responder(`🤖 Textão demais, resume aí (máx. ${LIMITE_PERGUNTA} caracteres).`)
        await responderComIA(ctx, pergunta)
    },

    // responder uma mensagem da IA continua a conversa, sem precisar digitar !ia
    async escutar(ctx) {
        if (!iaConfigurada() || !ehRespostaDaIA(ctx.jid, contextInfoDe(ctx.m.message)?.stanzaId)) return false
        if (Date.now() - (ultimaVez.get(ctx.usuarioId) ?? 0) < 6000) return true
        ultimaVez.set(ctx.usuarioId, Date.now())
        await responderComIA(ctx, ctx.texto.slice(0, LIMITE_PERGUNTA), { porResposta: true })
        return true
    }
}
