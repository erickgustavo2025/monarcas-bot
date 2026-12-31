import { carregarHeroi, guardar, recompensar, pocoesDe, CLASSES } from '../../rpg.js'
import { combatenteDoHeroi, novaBatalha } from '../../combate.js'
import { iniciarLuta, sessaoDe } from '../../turnos.js'
import { criarPedido, temPedido, botoesDoPedido } from '../../pedidos.js'
import { buscarUsuario, abrirAposta, fecharApostas, lerConfigGrupo, salvarConfigGrupo, topPvp } from '../../banco.js'
import { progredir, hoje } from '../../missoes.js'
import { formatarMoedas, lerQuantia } from '../../util.js'

const TAXA = 0.05 // fica com a casa: segura a inflação de moedas
const MAX_DIF_NIVEL_APOSTA = 5
const PREMIO_VITORIA = 60
const PREMIOS_POR_DIA = 10

// Elo: quanto o rating muda depende da diferença entre os dois
function elo(ra, rb, venceuA) {
    const esperado = 1 / (1 + 10 ** ((rb - ra) / 400))
    return Math.round(32 * ((venceuA ? 1 : 0) - esperado))
}

function premioDoDia(usuario) {
    const chave = `${usuario}:${hoje()}`
    const n = Number(lerConfigGrupo('pvp_premios', chave) ?? 0)
    if (n >= PREMIOS_POR_DIA) return false
    salvarConfigGrupo('pvp_premios', chave, n + 1)
    return true
}

export default {
    nome: 'pvp',
    apelidos: ['desafiar', 'batalharcom', 'x1rpg'],
    descricao: `Desafia alguém pra um duelo de heróis por turnos (com modo auto). Aposta opcional (taxa de ${TAXA * 100}%; níveis com até ${MAX_DIF_NIVEL_APOSTA} de diferença). Vale ranking`,
    uso: 'pvp @pessoa [aposta]',
    soGrupo: true,
    async executar(ctx) {
        const [alvo] = await ctx.alvos()
        if (!alvo) return ctx.responder(`🤺 Marca quem você quer desafiar: *${ctx.config.prefixo}pvp @pessoa* (ou *${ctx.config.prefixo}pvp @pessoa 500* valendo moedas)`)
        if (alvo.usuarioId === ctx.usuarioId) return ctx.responder('🤨 Lutar contra si mesmo? Treina com *!treinar*.')
        const eu = carregarHeroi(ctx.usuarioId); const ele = carregarHeroi(alvo.usuarioId)
        if (!eu) return ctx.responder(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpgcriar*.`)
        if (!ele) return ctx.responder({ text: `🐉 ${ctx.textoMencao(alvo.jid)} ainda não tem herói (*${ctx.config.prefixo}rpgcriar*).`, mentions: [alvo.jid] })
        if (sessaoDe(ctx.usuarioId) || sessaoDe(alvo.usuarioId)) return ctx.responder('⚔️ Um de vocês já está numa luta.')
        if (temPedido(alvo.usuarioId)) return ctx.responder('⏳ Essa pessoa já tem um pedido pendente.')

        const minhas = buscarUsuario(ctx.usuarioId)?.moedas ?? 0
        const aposta = ctx.args.find((a) => !a.startsWith('@')) ? lerQuantia(ctx.args.find((a) => !a.startsWith('@')), minhas) : 0
        if (Number.isNaN(aposta) || aposta < 0) return ctx.responder('💸 Aposta inválida.')
        if (aposta > 0) {
            if (aposta < 50) return ctx.responder('💸 Aposta mínima no PvP: 50 🪙.')
            if (Math.abs(eu.nivel - ele.nivel) > MAX_DIF_NIVEL_APOSTA) return ctx.responder(`⚖️ Pra valer moedas a diferença de nível tem que ser de no máximo ${MAX_DIF_NIVEL_APOSTA} (vocês: ${eu.nivel} x ${ele.nivel}). Sem aposta pode!`)
            if (aposta > minhas) return ctx.responder(`💸 Você só tem ${formatarMoedas(minhas)}.`)
        }

        const meuJid = ctx.m.key.participant; const meuId = ctx.usuarioId; const meuNome = ctx.nome
        criarPedido(alvo.usuarioId, {
            async aoAceitar(c) {
                if (sessaoDe(meuId) || sessaoDe(alvo.usuarioId)) return c.responder('⚔️ Um de vocês já entrou em outra luta.')
                let apostas = []
                if (aposta > 0) {
                    const cobrar = (usuario, mencao) => abrirAposta({ usuario, mencao, chat: c.jid, jogo: 'PvP', valor: aposta })
                    const minha = cobrar(meuId, meuJid)
                    if (!minha) return c.responder('💸 O desafiante não tem mais moedas suficientes.')
                    const dele = cobrar(alvo.usuarioId, alvo.jid)
                    apostas = [minha, dele]
                    if (!dele) { fecharApostas([minha], [[meuId, aposta]]); return c.responder(`💸 Você precisa de ${formatarMoedas(aposta)} pra aceitar.`) }
                }
                const h1 = carregarHeroi(meuId); const h2 = carregarHeroi(alvo.usuarioId)
                const a = combatenteDoHeroi(h1, { nome: `${CLASSES[h1.classe].emoji} ${meuNome}`, jid: meuJid, usuarioId: meuId, pocoes: pocoesDe(meuId), limitePocoes: 2, hpCheio: true, pvp: true })
                const b = combatenteDoHeroi(h2, { nome: `${CLASSES[h2.classe].emoji} ${c.nome}`, jid: alvo.jid, usuarioId: alvo.usuarioId, pocoes: pocoesDe(alvo.usuarioId), limitePocoes: 2, hpCheio: true, pvp: true })
                await iniciarLuta({
                    bat: novaBatalha(a, b), jid: c.jid, enviar: c.enviar, enviarComBotoes: c.enviarComBotoes,
                    titulo: `🤺 *PvP*: ${a.nome} (nv ${h1.nivel}) x ${b.nome} (nv ${h2.nivel})${aposta ? ` — valendo ${formatarMoedas(aposta * 2)}` : ''}`,
                    async aoTerminar(s) {
                        const iv = s.bat.fim.vencedor
                        const lados = [{ id: meuId, jid: meuJid }, { id: alvo.usuarioId, jid: alvo.jid }]
                        const [hv, hp] = [carregarHeroi(lados[iv].id), carregarHeroi(lados[1 - iv].id)]
                        const delta = elo(hv.rating, hp.rating, true)
                        hv.rating += delta; hp.rating = Math.max(0, hp.rating - delta)
                        hv.pvp_v++; hp.pvp_d++
                        const linhas = [`🏆 *${s.bat.lados[iv].nome} venceu!*`, `📈 Rating: ${hv.rating} (+${delta}) · 📉 ${hp.rating} (-${delta})`]
                        if (aposta) {
                            const pote = Math.floor(aposta * 2 * (1 - TAXA))
                            if (fecharApostas(apostas, [[lados[iv].id, pote]])) linhas.push(`💰 Levou ${formatarMoedas(pote)} da aposta (taxa ${TAXA * 100}%)`)
                            else linhas.push('💰 As apostas já foram encerradas ou devolvidas.')
                        }
                        // desistência relâmpago não dá prêmio (evita combinar de perder pra farmar)
                        const valeu = !(s.bat.fim.motivo === 'desistencia' && s.bat.rodada < 3)
                        if (valeu && premioDoDia(lados[iv].id)) {
                            const r = recompensar(hv, { xp: 40 + hp.nivel * 3, moedas: PREMIO_VITORIA, xpClan: 15 })
                            linhas.push(`🎁 Prêmio de vitória: +${r.xp} XP · +${formatarMoedas(r.moedas)}${r.subiu ? ` · 🆙 nível ${hv.nivel}!` : ''}`)
                        }
                        guardar(hv); guardar(hp)
                        for (const l of lados) linhas.push(...progredir(l.id, 'pvp'))
                        return { texto: linhas.join('\n'), mencoes: lados.map((l) => l.jid) }
                    }
                })
            },
            async aoRecusar(c) {
                await c.responder({ text: `🐔 ${c.textoMencao(alvo.jid)} recusou o desafio de ${c.textoMencao(meuJid)}.`, mentions: [meuJid, alvo.jid] })
            }
        })
        await ctx.responderComBotoes(`🤺 ${ctx.textoMencao(meuJid)} (${CLASSES[eu.classe].emoji} nv ${eu.nivel}) desafiou ${ctx.textoMencao(alvo.jid)} (${CLASSES[ele.classe].emoji} nv ${ele.nivel}) pra um PvP${aposta ? ` valendo *${formatarMoedas(aposta)}* de cada` : ''}!\n\n${ctx.textoMencao(alvo.jid)}: *${ctx.config.prefixo}aceitar* ou *${ctx.config.prefixo}recusar* (2 min).`, botoesDoPedido(ctx.config.prefixo), { mencoes: [meuJid, alvo.jid] })
    }
}

export const extras = [{
    nome: 'rankpvp',
    apelidos: ['toppvp', 'rankingpvp', 'arena'],
    descricao: 'Ranking de PvP (rating Elo)',
    async executar(ctx) {
        const lista = topPvp(10)
        if (!lista.length) return ctx.responder(`🤺 Ninguém jogou PvP ainda. Desafie alguém: *${ctx.config.prefixo}pvp @pessoa*`)
        const medalhas = ['🥇', '🥈', '🥉']
        await ctx.responder(['╭━━━〔 🤺 *ARENA PvP* 〕━━━⬣', ...lista.map((h, i) => `┃ ${medalhas[i] ?? `${i + 1}º`} ${CLASSES[h.classe].emoji} ${h.nome ?? 'Herói'} — *${h.rating}* (${h.pvp_v}V/${h.pvp_d}D)`), '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}]
