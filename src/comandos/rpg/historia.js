import { CAPITULOS, nivelRecomendado, indiceDaFase, TOTAL_FASES } from '../../historia.js'
import { carregarHeroi, guardar, ENERGIA_MAX, tempoProximaEnergia } from '../../rpg.js'
import { iniciarLuta } from '../../turnos.js'
import { prepararFase, montarFase, concluirFase } from '../../fases.js'
import { formatarTempo } from '../../util.js'

const barra = (feitas, total) => '🟨'.repeat(feitas) + '⬛'.repeat(total - feitas)

function status(ctx, h) {
    const cap = CAPITULOS[h.capitulo - 1]
    const [nome, emoji] = cap.fases[h.fase - 1]
    const rec = nivelRecomendado(indiceDaFase(h.capitulo, h.fase), h.ciclo)
    const feitas = indiceDaFase(h.capitulo, h.fase)
    return [
        `╭━━━〔 📖 *A COROA DOS MONARCAS*${h.ciclo ? ` +${h.ciclo}` : ''} 〕━━━⬣`,
        `┃ 📜 Capítulo ${h.capitulo}: *${cap.titulo}*`,
        `┃ 🗺️ ${cap.lugar}`,
        `┃ ${barra(h.fase - 1, 5)} fase ${h.fase}/5`,
        `┃ 🏁 Progresso total: ${feitas}/${TOTAL_FASES}`,
        '┃',
        `┃ Próximo: ${emoji} *${nome}*${h.fase === 5 ? ' 👑 CHEFE' : ''}`,
        `┃ Nível recomendado: *${rec}* (você: ${h.nivel}) ${h.nivel >= rec ? '✅' : '⚠️'}`,
        `┃ ⚡ Energia: ${h.energia}/${ENERGIA_MAX}${h.energia < ENERGIA_MAX ? ` (+1 em ${formatarTempo(tempoProximaEnergia(h))})` : ''}`,
        '┃',
        `┃ *${ctx.config.prefixo}historia jogar* — você escolhe cada jogada`,
        `┃ *${ctx.config.prefixo}historia auto* — a IA luta por você`,
        '╰━━━━━━━━━━━━━━━━⬣'
    ].join('\n')
}

export default {
    nome: 'historia',
    cooldown: 3, // segundos: evita tocar nos botões várias vezes seguidas
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['história', 'campanha', 'story'],
    descricao: 'Modo história: 5 capítulos com chefes, recompensas e Novo Jogo+. Luta por turnos ("jogar") ou automática ("auto"). Cada fase gasta 1 de energia',
    uso: 'historia [jogar|auto]',
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpgcriar*.`, [{ id: `${ctx.config.prefixo}rpgcriar`, texto: '🐉 Criar herói' }])
        const modo = ctx.args[0]?.toLowerCase()
        if (modo !== 'jogar' && modo !== 'auto') {
            guardar(h)
            const p = ctx.config.prefixo
            return ctx.responderComBotoes(status(ctx, h), [{ id: `${p}historia jogar`, texto: '🎮 Jogar' }, { id: `${p}historia auto`, texto: '🤖 Automático' }, { id: `${p}rpgperfil`, texto: '🧙 Meu herói' }])
        }

        const erro = prepararFase(ctx, h)
        if (erro) return ctx.responder(erro)
        const luta = montarFase(ctx, h, { auto: modo === 'auto' })
        await iniciarLuta({
            bat: luta.bat, jid: ctx.jid, enviar: ctx.enviar, enviarComBotoes: ctx.enviarComBotoes, introducao: luta.introducao, titulo: luta.titulo,
            async aoTerminar(sessao) {
                const fim = concluirFase(ctx, luta, sessao.bat)
                const dica = fim.venceu ? `Próxima fase: *${ctx.config.prefixo}historia*`
                    : '💡 Dicas: *!treinar* e *!batalhar* pra subir de nível, *!lojarpg* pra equipamentos, *!pocao* durante a luta.'
                return { texto: [...fim.linhas, '', dica].join('\n') }
            }
        })
    }
}
