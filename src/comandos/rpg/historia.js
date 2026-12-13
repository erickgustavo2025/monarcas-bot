import { CAPITULOS, PROLOGO, inimigoDaFase, recompensaDaFase, nivelRecomendado, indiceDaFase, TOTAL_FASES } from '../../historia.js'
import { carregarHeroi, statsDe, gastarEnergia, guardar, recompensar, pocoesDe, ENERGIA_MAX, tempoProximaEnergia, CLASSES } from '../../rpg.js'
import { combatenteDoHeroi, combatenteInimigo, novaBatalha } from '../../combate.js'
import { iniciarLuta, sessaoDe } from '../../turnos.js'
import { darItem } from '../../banco.js'
import { BAUS } from '../../baus.js'
import { progredir } from '../../missoes.js'
import { formatarMoedas, formatarTempo } from '../../util.js'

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
    apelidos: ['história', 'campanha', 'story'],
    descricao: 'Modo história: 5 capítulos com chefes, recompensas e Novo Jogo+. Luta por turnos ("jogar") ou automática ("auto"). Cada fase gasta 1 de energia',
    uso: 'historia [jogar|auto]',
    cooldown: 1,
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpgcriar*.`, [{ id: `${ctx.config.prefixo}rpgcriar`, texto: '🐉 Criar herói' }])
        const modo = ctx.args[0]?.toLowerCase()
        if (modo !== 'jogar' && modo !== 'auto') {
            guardar(h)
            const p = ctx.config.prefixo
            return ctx.responderComBotoes(status(ctx, h), [{ id: `${p}historia jogar`, texto: '🎮 Jogar' }, { id: `${p}historia auto`, texto: '🤖 Automático' }, { id: `${p}rpgperfil`, texto: '🧙 Meu herói' }])
        }

        if (sessaoDe(ctx.usuarioId)) return ctx.responder('⚔️ Você já está numa luta! Termine ela primeiro.')
        const s = statsDe(h)
        if (h.hp < s.hpMax * 0.4) return ctx.responder(`🩹 Você está ferido demais (${h.hp}/${s.hpMax} HP). Use *${ctx.config.prefixo}curar* ou espere regenerar.`)
        if (!gastarEnergia(h, 1)) return ctx.responder(`⚡ Sem energia! Recupera 1 a cada 10 min (próxima em ${formatarTempo(tempoProximaEnergia(h))}) ou use um *energético* (!loja).`)
        guardar(h)

        const { capitulo, fase, ciclo } = h
        const cap = CAPITULOS[capitulo - 1]
        const [, , texto] = cap.fases[fase - 1]
        const dados = inimigoDaFase(capitulo, fase, ciclo)
        const eu = combatenteDoHeroi(h, { nome: `${CLASSES[h.classe].emoji} ${ctx.nome}`, jid: ctx.m.key.participant || ctx.jid, usuarioId: ctx.usuarioId, pocoes: pocoesDe(ctx.usuarioId) })
        eu.auto = modo === 'auto'
        const bat = novaBatalha(eu, combatenteInimigo(dados), { primeiro: 0 })

        const introducao = [
            ...(capitulo === 1 && fase === 1 && ciclo === 0 ? [`_${PROLOGO[h.classe]}_`] : []),
            ...(fase === 1 ? [`_${cap.abertura}_`] : []),
            `_${texto}_`
        ].join('\n')

        await iniciarLuta({
            bat, jid: ctx.jid, enviar: ctx.enviar, enviarComBotoes: ctx.enviarComBotoes, introducao,
            titulo: `📖 *Cap. ${capitulo}* — fase ${fase}/5${dados.chefe ? ' 👑 CHEFE' : ''}: ${dados.emoji} ${dados.nome}`,
            async aoTerminar(sessao) {
                const heroi = carregarHeroi(ctx.usuarioId)
                const venceu = sessao.bat.fim.vencedor === 0
                heroi.hp = Math.max(1, sessao.bat.lados[0].hp)
                if (!venceu) {
                    heroi.derrotas++
                    guardar(heroi)
                    return { texto: `💀 *Derrota...* ${dados.nome} foi forte demais.\n\n💡 Dicas: *!treinar* e *!batalhar* pra subir de nível, *!lojarpg* pra equipamentos, *!pocao* durante a luta.` }
                }
                const rec = recompensaDaFase(capitulo, fase, ciclo)
                const r = recompensar(heroi, { xp: rec.xp, moedas: rec.moedas, xpClan: dados.chefe ? 30 : 10 })
                heroi.vitorias++
                if (rec.bau) darItem(ctx.usuarioId, rec.bau, 1)
                let extra = ''
                if (fase < 5) heroi.fase++
                else if (capitulo < CAPITULOS.length) { heroi.capitulo++; heroi.fase = 1; extra = `\n\n📜 _${cap.final}_\n🧩 Fragmento ${capitulo}/5 recuperado!` }
                else { heroi.ciclo++; heroi.capitulo = 1; heroi.fase = 1; extra = `\n\n👑 _${cap.final}_\n🔥 *NOVO JOGO+ ${heroi.ciclo} LIBERADO!* Inimigos mais fortes, recompensas maiores.` }
                guardar(heroi)
                const missoes = progredir(ctx.usuarioId, 'historia')
                return {
                    texto: [`🏆 *VITÓRIA!*`, `+${r.xp} XP · +${formatarMoedas(r.moedas)}${r.bonus > 1 ? ` _(bônus do clã +${Math.round((r.bonus - 1) * 100)}%)_` : ''}`,
                        ...(rec.bau ? [`🎁 Ganhou um ${BAUS[rec.bau].emoji} *${BAUS[rec.bau].nome}*! (*!bau*)`] : []),
                        ...(r.subiu ? [`🆙 Subiu pro nível *${heroi.nivel}*!`] : []), extra, ...missoes, '', `Próxima fase: *${ctx.config.prefixo}historia*`].join('\n')
                }
            }
        })
    }
}
