// Regras do RPG novo (!rpg) que não dependem do chat: sequência de dias, caçar numa região, dados dos cartões
// (lugar, mapa, jornada, rankings) e o que melhorou ao subir de nível.
import { statsDe, lutar, pocoesDaLuta, gastarPocoes, somarPocoes, guardar, gastarEnergia, recompensar, tempoProximaEnergia, xpParaProximo, energiaMax, ENERGIA_MS, MONSTROS, BOSS, ESSENCIA, CHANCE_ESSENCIA, NIVEL_ESSENCIA } from './rpg.js'
import { LUGARES, lugarDoHeroi, estaAberto, proximoObjetivo, monstroDoLugar } from './mundo.js'
import { rankingDaTorre } from './torre.js'
import { mudarMoedas, buscarUsuario, darItem, registrarAbate, bestiarioDe, topPvp, topHerois } from './banco.js'
import { hoje } from './missoes.js'
import { formatarTempo } from './util.js'

// ---- sequência de dias jogando ----
// Primeira ação do dia: conta mais um dia (ou recomeça se pulou um) e dá o prêmio. Devolve null se já contou hoje.
// Prêmio: 40 moedas por dia seguido (até 7 = 280) e, a cada 7 dias, um baú que melhora (raro, épico, lendário).
const diaAnterior = (dia) => new Date(Date.parse(`${dia}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
export function contarDia(h, dia = hoje()) {
    if (h.seq_ultimo === dia) return null
    h.seq_dias = h.seq_ultimo === diaAnterior(dia) ? h.seq_dias + 1 : 1
    h.seq_ultimo = dia
    const moedas = 40 * Math.min(h.seq_dias, 7)
    const bau = h.seq_dias % 7 ? null : h.seq_dias >= 28 ? 'bau_lendario' : h.seq_dias >= 14 ? 'bau_epico' : 'bau_raro'
    mudarMoedas(h.usuario, moedas)
    if (bau) darItem(h.usuario, bau, 1)
    return { dias: h.seq_dias, moedas, bau }
}

// ---- caçar na região onde o herói está ----
// Luta automática contra um monstro da região (gasta 1 de energia). Devolve null se não há energia, ou o resultado:
// { monstro, venceu, hpMonstro, xp, moedas, perda, subiu, novo (primeiro desse tipo), drop (id do baú), essencia (0/1), pocoes (quantas bebeu) }
// facil: monstro pela metade (a primeira caçada do tutorial)
export const CHANCE_DROP = 0.08
export function cacar(h, lugar, { rnd = Math.random, facil = false } = {}) {
    if (!gastarEnergia(h, 1)) return null
    const monstro = monstroDoLugar(lugar, h.nivel, rnd)
    if (facil) { monstro.hp = Math.ceil(monstro.hp / 2); monstro.atk = Math.ceil(monstro.atk / 2) }
    const r = lutar(h, monstro, { pocoes: pocoesDaLuta(h), limite: 1, rnd })
    gastarPocoes(h.usuario, r.pocoesUsadas)
    const res = { monstro, venceu: r.venceu, hpMonstro: Math.max(0, monstro.hp - r.danoCausado), xp: 0, moedas: 0, perda: 0, subiu: 0, novo: false, drop: null, essencia: 0, pocoes: somarPocoes(r.pocoesUsadas) }
    if (r.venceu) {
        h.vitorias++
        const g = recompensar(h, { xp: monstro.xp, moedas: Math.round(monstro.moedas / 2), xpClan: 5 })
        Object.assign(res, { xp: g.xp, moedas: g.moedas, subiu: g.subiu })
        res.novo = registrarAbate(h.usuario, monstro.nome)
        if (rnd() < CHANCE_DROP) { res.drop = 'bau_comum'; darItem(h.usuario, 'bau_comum', 1) }
        if (h.nivel >= NIVEL_ESSENCIA && rnd() < CHANCE_ESSENCIA) { res.essencia = 1; darItem(h.usuario, ESSENCIA, 1) }
    } else {
        h.derrotas++
        h.hp = 1
        res.perda = Math.min(buscarUsuario(h.usuario)?.moedas ?? 0, Math.max(20, h.nivel * 15))
        mudarMoedas(h.usuario, -res.perda)
    }
    guardar(h)
    return res
}

// Várias caçadas seguidas numa mensagem só (o botão "Caçar 5x"). Para na primeira derrota, se a vida cair abaixo de
// 25% ou se a energia acabar. Devolve { lutas: [resultado do cacar], parou: 'derrota'|'ferido'|'energia'|null, xp, moedas,
// perda, drops: [id], novos: [nome], pocoes, vitorias }
export function cacarEmLote(h, lugar, n = 5, opcoes = {}) {
    const soma = { lutas: [], parou: null, xp: 0, moedas: 0, perda: 0, drops: [], novos: [], pocoes: 0, vitorias: 0, essencias: 0 }
    for (let i = 0; i < n; i++) {
        if (h.hp < statsDe(h).hpMax * 0.25) { soma.parou = 'ferido'; break }
        const r = cacar(h, lugar, opcoes)
        if (!r) { soma.parou = 'energia'; break }
        soma.lutas.push(r)
        soma.xp += r.xp; soma.moedas += r.moedas; soma.perda += r.perda; soma.pocoes += r.pocoes; soma.essencias += r.essencia
        if (r.drop) soma.drops.push(r.drop)
        if (r.novo) soma.novos.push(r.monstro.nome)
        if (!r.venceu) { soma.parou = 'derrota'; break }
        soma.vitorias++
    }
    return soma
}

// ---- dados pros cartões ----
export const nomeCurto = (nome) => String(nome ?? 'Herói').split(/\s+/).slice(0, 2).join(' ').slice(0, 22)

// Quanto falta pra energia encher ("1h30"), ou '' se já está cheia
export function energiaCheiaEm(h) {
    if (h.energia >= energiaMax(h)) return ''
    const segundos = tempoProximaEnergia(h) + (energiaMax(h) - h.energia - 1) * (ENERGIA_MS / 1000)
    return formatarTempo(segundos)
}

export function dadosDoHeroi(h, nome) {
    const s = statsDe(h)
    return {
        nome: nomeCurto(nome), classe: h.classe, nivel: h.nivel, renascimentos: h.renascimentos ?? 0, hp: h.hp, hpMax: s.hpMax, xp: h.xp, xpMax: xpParaProximo(h.nivel),
        energia: h.energia, energiaMax: energiaMax(h), energiaCheia: energiaCheiaEm(h)
    }
}

export function dadosDoLugar(h, nome) {
    const lugar = lugarDoHeroi(h)
    return { lugar, heroi: dadosDoHeroi(h, nome), objetivo: proximoObjetivo(h) }
}

export function dadosDoMapa(h) {
    const atual = lugarDoHeroi(h)
    return { heroi: { classe: h.classe }, lugares: LUGARES.map((l) => ({ id: l.id, nome: l.nome, cenario: l.cenario, aberto: estaAberto(h, l), atual: l.id === atual.id })) }
}

// Fragmentos da coroa: um por capítulo fechado (no Novo Jogo+ já tem os 5)
export const fragmentosDe = (h) => (h.ciclo > 0 ? 5 : h.capitulo - 1)
// Chefes de capítulo derrotados ao todo (5 por ciclo completo)
export const chefesDe = (h) => h.ciclo * 5 + (h.capitulo - 1)

export function dadosDaJornada(h, nome) {
    const visto = bestiarioDe(h.usuario)
    const bestiario = [...MONSTROS.map((m) => ({ nome: m[0], emoji: m[1] })), { nome: BOSS[0], emoji: BOSS[1] }].map((m) => ({ ...m, visto: Boolean(visto[m.nome]) }))
    const ranking = topPvp(100)
    const posicao = ranking.findIndex((r) => r.usuario === h.usuario) + 1
    return {
        heroi: dadosDoHeroi(h, nome), cor: { guerreiro: '#922b21', mago: '#6c3483', arqueiro: '#1e8449', ladino: '#2c3e50', clerigo: '#9a7d0a' }[h.classe],
        fragmentos: fragmentosDe(h), ciclo: h.ciclo, seqDias: h.seq_dias,
        pvp: h.pvp_v + h.pvp_d > 0 ? { rating: h.rating, posicao } : null,
        terras: LUGARES.filter((l) => estaAberto(h, l)).map((l) => l.nome.split(' ')[0]),
        bestiario
    }
}

// Rankings do Mural: 'nivel', 'chefes' ou 'pvp'
export function dadosDoRanking(tipo) {
    if (tipo === 'torre') {
        return { titulo: 'TORRE INFINITA · SEMANA', linhas: rankingDaTorre(10).map(({ h, andar }, i) => ({ pos: i + 1, nome: nomeCurto(h.nome), classe: h.classe, valor: `Andar ${andar} · recorde ${h.torre_recorde ?? 0}` })) }
    }
    if (tipo === 'pvp') {
        return { titulo: 'ARENA · RANKING PvP', linhas: topPvp(10).map((h, i) => ({ pos: i + 1, nome: nomeCurto(h.nome), classe: h.classe, valor: `${h.rating} (${h.pvp_v}V/${h.pvp_d}D)` })) }
    }
    const todos = topHerois(500)
    if (tipo === 'chefes') {
        const lista = todos.map((h) => ({ h, chefes: chefesDe(h) })).filter((x) => x.chefes > 0).sort((a, b) => b.chefes - a.chefes || b.h.nivel - a.h.nivel).slice(0, 10)
        return { titulo: 'CAÇADORES DE CHEFES', linhas: lista.map(({ h, chefes }, i) => ({ pos: i + 1, nome: nomeCurto(h.nome), classe: h.classe, valor: `${chefes} chefe${chefes === 1 ? '' : 's'}` })) }
    }
    return { titulo: 'HERÓIS MAIS FORTES', linhas: todos.slice(0, 10).map((h, i) => ({ pos: i + 1, nome: nomeCurto(h.nome), classe: h.classe, valor: `${h.renascimentos ? `★${h.renascimentos} · ` : ''}Nível ${h.nivel}` })) }
}

// O que melhorou ao subir de nível (compara os atributos de antes e de agora)
export function novidadesDoNivel(antes, h) {
    const a = statsDe({ ...h, nivel: antes })
    const d = statsDe(h)
    return [`Vida máxima ${a.hpMax} → ${d.hpMax}`, `Ataque ${a.atk} → ${d.atk}`, `Defesa ${a.def} → ${d.def}`, 'Vida cheia de novo']
}

