import { reservarPerguntaQuiz, premiarQuiz, placarQuiz } from '../../banco.js'
import { embaralhar, escolher, formatarMoedas } from '../../util.js'
import { jogoAtivo, ocupar, liberar } from '../../jogoAtivo.js'
import { CATEGORIAS_QUIZ, PERGUNTAS } from '../../perguntasQuiz.js'
import { semAcento } from '../../listas.js'

const LETRAS = ['A', 'B', 'C', 'D']
const RECOMPENSA = 100
const TEMPO = 30_000
const IDS = PERGUNTAS.map(p => p.id)
const POR_ID = new Map(PERGUNTAS.map(p => [p.id, p]))
const NOMES = { matematica: 'Matemática', historia: 'História', tecnologia: 'Tecnologia' }
const ALIASES = { mat: 'matematica', hist: 'historia', tec: 'tecnologia', tech: 'tecnologia' }
const rodadas = new Map()

function concluir(jid, rodada) {
    if (rodadas.get(jid) !== rodada) return false
    clearTimeout(rodada.timer)
    rodadas.delete(jid)
    liberar(jid, 'quiz')
    return true
}

export default {
    nome: 'quiz',
    apelidos: ['pergunta', 'trivia'],
    descricao: `150 perguntas originais de matemática, história e tecnologia, sem repetir no chat até completar o ciclo. Primeiro acerto em 30s ganha ${RECOMPENSA} moedas virtuais; placar por chat`,
    uso: 'quiz [matematica|historia|tecnologia|placar]',

    async executar(ctx) {
        const p = ctx.config.prefixo
        const argumento = semAcento(ctx.args.join(' ').trim())
        if (['placar', 'ranking', 'rank'].includes(argumento)) {
            const lista = placarQuiz(ctx.jid)
            return ctx.responder(lista.length
                ? ['🏆 *PLACAR DO QUIZ (este chat)*', ...lista.map((u, i) => `${i + 1}. ${u.nome} — ${u.acertos} acerto(s)`)].join('\n')
                : '🏆 Ainda não há acertos de quiz neste chat.')
        }
        const categoria = ALIASES[argumento] ?? argumento
        if (categoria && !CATEGORIAS_QUIZ.includes(categoria)) return ctx.recusar(
            `❓ Categorias: ${CATEGORIAS_QUIZ.map(c => '*' + p + 'quiz ' + c + '*').join(', ')}. Sem categoria, sorteia entre todas. Placar: *${p}quiz placar*.`)
        if (rodadas.has(ctx.jid)) return ctx.recusar('❓ Já tem uma pergunta rolando! Responde com A, B, C ou D.')
        const outro = jogoAtivo(ctx.jid)
        if (outro) return ctx.recusar(`🎮 Já tem um *${outro}* rolando nesse grupo.`)

        const elegiveis = categoria ? PERGUNTAS.filter(q => q.categoria === categoria).map(q => q.id) : IDS
        const id = reservarPerguntaQuiz(ctx.jid, IDS, elegiveis, escolher)
        if (!id) return ctx.recusar(`❓ Todas as perguntas dessa categoria já saíram neste ciclo. Use *${p}quiz* ou escolha outra categoria até completar as 150.`)
        const { pergunta, certa, erradas, categoria: tema } = POR_ID.get(id)
        const opcoes = embaralhar([certa, ...erradas])
        const indice = opcoes.indexOf(certa)
        const rodada = { correta: indice, resposta: certa, tentou: new Set(), timer: undefined }
        rodada.timer = setTimeout(() => {
            if (!concluir(ctx.jid, rodada)) return
            ctx.enviar(`⏰ *Acabou o tempo!* A resposta era *${LETRAS[indice]}) ${certa}*.`).catch(() => {})
        }, TEMPO)
        rodada.timer.unref?.()
        rodadas.set(ctx.jid, rodada)
        ocupar(ctx.jid, 'quiz')
        try {
            await ctx.responderComBotoes(`❓ *QUIZ — ${NOMES[tema]}!* (30s)\n\n${pergunta}\n\n${opcoes.map((o, i) => `*${LETRAS[i]})* ${o}`).join('\n')}\n\n_Manda só a letra (ou toca no botão). Cada um tem uma tentativa._`,
                opcoes.map((o, i) => ({ id: LETRAS[i], texto: `${LETRAS[i]}) ${o}` })))
        } catch (erro) {
            concluir(ctx.jid, rodada)
            throw erro
        }
    },

    async escutar(ctx) {
        const r = rodadas.get(ctx.jid)
        if (!r || !/^[a-dA-D]$/.test(ctx.texto)) return false
        if (r.tentou.has(ctx.usuarioId)) return false
        r.tentou.add(ctx.usuarioId)
        if (ctx.texto.toUpperCase() !== LETRAS[r.correta]) { await ctx.reagir('❌'); return true }
        if (!concluir(ctx.jid, r)) return false

        const u = premiarQuiz(ctx.jid, ctx.usuarioId, ctx.nome, RECOMPENSA)
        await ctx.responderComBotoes(`✅ *${ctx.nome} acertou!* A resposta era *${LETRAS[r.correta]}) ${r.resposta}*\n+${formatarMoedas(RECOMPENSA)} · Saldo: ${formatarMoedas(u.moedas)}`, [
            { id: `${ctx.config.prefixo}quiz`, texto: '❓ Outra pergunta' },
            { id: `${ctx.config.prefixo}quiz placar`, texto: '🏆 Placar' }
        ])
        return true
    }
}
