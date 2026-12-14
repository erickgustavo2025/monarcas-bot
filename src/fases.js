// Fases da história (os 5 capítulos de src/historia.js): preparar, montar a luta e dar a recompensa no fim.
// Usado pelo !historia e pelas missões do !rpg (lá a luta é automática, a não ser no chefe).
import { CAPITULOS, PROLOGO, inimigoDaFase, recompensaDaFase } from './historia.js'
import { carregarHeroi, statsDe, gastarEnergia, guardar, recompensar, estoquePocoes, pocoesDaLuta, tempoProximaEnergia } from './rpg.js'
import { combatenteDoHeroi, combatenteInimigo, novaBatalha } from './combate.js'
import { sessaoDe } from './turnos.js'
import { darItem } from './banco.js'
import { BAUS } from './baus.js'
import { progredir } from './missoes.js'
import { formatarMoedas, formatarTempo } from './util.js'

// Confere se dá pra jogar a próxima fase e gasta a energia. Devolve o texto do erro, ou null se pode lutar.
export function prepararFase(ctx, h) {
    const p = ctx.config.prefixo
    if (sessaoDe(ctx.usuarioId)) return '⚔️ Você já está numa luta! Termine ela primeiro.'
    const s = statsDe(h)
    if (h.hp < s.hpMax * 0.4) return `🩹 Você está ferido demais (${h.hp}/${s.hpMax} HP). Use *${p}curar* ou espere regenerar.`
    if (!gastarEnergia(h, 1)) return `⚡ Sem energia! Recupera 1 a cada 5 min (próxima em ${formatarTempo(tempoProximaEnergia(h))}) ou use um *energético* (${p}loja).`
    guardar(h)
    return null
}

// Monta a luta da fase atual do herói. auto: a IA joga pelo herói.
export function montarFase(ctx, h, { auto = false } = {}) {
    const { capitulo, fase, ciclo } = h
    const cap = CAPITULOS[capitulo - 1]
    const [, , texto] = cap.fases[fase - 1]
    const dados = inimigoDaFase(capitulo, fase, ciclo)
    const eu = combatenteDoHeroi(h, { nome: ctx.nome, jid: ctx.m.key.participant || ctx.jid, usuarioId: ctx.usuarioId, pocoes: auto ? pocoesDaLuta(h) : estoquePocoes(ctx.usuarioId) }) // no automático, respeita o !rpg pocoes off
    eu.auto = auto
    const bat = novaBatalha(eu, combatenteInimigo(dados), { primeiro: 0 })
    const introducao = [
        ...(capitulo === 1 && fase === 1 && ciclo === 0 ? [`_${PROLOGO[h.classe]}_`] : []),
        ...(fase === 1 ? [`_${cap.abertura}_`] : []),
        `_${texto}_`
    ].join('\n')
    const titulo = `📖 *Cap. ${capitulo}* — missão ${fase}/5${dados.chefe ? ' 👑 CHEFE' : ''}: *${dados.nome}*`
    return { bat, dados, introducao, titulo, capitulo, fase, ciclo }
}

// Fim da luta: dá a recompensa e avança a história. Devolve { venceu, linhas, heroi, rec, r, capituloFechado, novoCiclo }
export function concluirFase(ctx, luta, bat) {
    const { capitulo, fase, ciclo, dados } = luta
    const cap = CAPITULOS[capitulo - 1]
    const heroi = carregarHeroi(ctx.usuarioId)
    const venceu = bat.fim.vencedor === 0
    heroi.hp = Math.max(1, bat.lados[0].hp)
    if (!venceu) {
        heroi.derrotas++
        guardar(heroi)
        return { venceu, heroi, linhas: [`💀 *Derrota...* ${dados.nome} foi forte demais.`] }
    }
    const rec = recompensaDaFase(capitulo, fase, ciclo)
    const r = recompensar(heroi, { xp: rec.xp, moedas: rec.moedas, xpClan: dados.chefe ? 30 : 10 })
    heroi.vitorias++
    if (rec.bau) darItem(ctx.usuarioId, rec.bau, 1)
    const linhas = [`🏆 *VITÓRIA!*`, `+${r.xp} XP · +${formatarMoedas(r.moedas)}${r.bonus > 1 ? ` _(bônus do clã +${Math.round((r.bonus - 1) * 100)}%)_` : ''}`,
        ...(rec.bau ? [`🎁 Ganhou um ${BAUS[rec.bau].emoji} *${BAUS[rec.bau].nome}*! (*!bau*)`] : []),
        ...(r.subiu ? [`🆙 Subiu pro nível *${heroi.nivel}*!`] : [])]
    let capituloFechado = false
    let novoCiclo = false
    if (fase < 5) heroi.fase++
    else if (capitulo < CAPITULOS.length) { heroi.capitulo++; heroi.fase = 1; capituloFechado = true; linhas.push('', `📜 _${cap.final}_`, `🧩 Fragmento ${capitulo}/5 recuperado!`) }
    else { heroi.ciclo++; heroi.capitulo = 1; heroi.fase = 1; capituloFechado = true; novoCiclo = true; linhas.push('', `👑 _${cap.final}_`, `🔥 *NOVO JOGO+ ${heroi.ciclo} LIBERADO!* Inimigos mais fortes, recompensas maiores.`) }
    guardar(heroi)
    linhas.push(...progredir(ctx.usuarioId, 'historia'))
    return { venceu, heroi, linhas, rec, r, capituloFechado, novoCiclo }
}
