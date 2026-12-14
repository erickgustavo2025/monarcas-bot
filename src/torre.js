// Torre Infinita: o fim de jogo. Cada andar é uma luta automática (1 de energia) contra um inimigo sorteado entre
// todos os monstros e inimigos da história, cada vez mais forte, sem teto. A cada 10 andares, um Guardião (mais vida,
// mais poções liberadas) e um baú. Toda segunda-feira o andar volta pro 1 (temporada semanal); o recorde fica.
import { createHash } from 'node:crypto'
import { MONSTROS, BOSS, lutar, pocoesDaLuta, gastarPocoes, somarPocoes, recompensar, gastarEnergia, guardar, statsDe, ESSENCIA } from './rpg.js'
import { CAPITULOS } from './historia.js'
import { darItem, topHerois } from './banco.js'

export const NIVEL_TORRE = 25 // ou ter zerado a história
export const podeEntrar = (h) => h.ciclo >= 1 || h.nivel >= NIVEL_TORRE

// Semana da temporada: a segunda-feira (horário de Brasília) que abriu a semana, "AAAA-MM-DD"
export function semanaAtual(agora = Date.now()) {
    const dia = new Date(new Date(agora).toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }))
    const desde = (dia.getDay() + 6) % 7 // segunda = 0
    dia.setDate(dia.getDate() - desde)
    return `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`
}

// Quando a temporada recomeça ("21/12", a próxima segunda)
export function proximaTemporada(agora = Date.now()) {
    const [a, m, d] = semanaAtual(agora).split('-').map(Number)
    const seg = new Date(a, m - 1, d + 7)
    return `${String(seg.getDate()).padStart(2, '0')}/${String(seg.getMonth() + 1).padStart(2, '0')}`
}

// Se virou a semana, o herói volta pro andar 1 (muda h; quem chama salva)
export function conferirSemana(h, agora = Date.now()) {
    const semana = semanaAtual(agora)
    if (h.torre_semana === semana) return false
    h.torre_semana = semana
    h.torre_andar = 1
    return true
}

// Todos os rostos possíveis da torre: os monstros da lista, a Hidra e os inimigos da história (menos o rei)
const ELENCO = [...MONSTROS.map((m) => [m[0], m[1]]), [BOSS[0], BOSS[1]], ...CAPITULOS.flatMap((c) => c.fases.map(([nome, emoji]) => [nome, emoji]))]
    .filter(([nome], i, todos) => nome !== 'O Rei Sem Coroa' && todos.findIndex(([n]) => n === nome) === i)
const sortear = (texto, n) => createHash('sha256').update(texto).digest().readUInt32BE(0) % n

// Nível de um andar: o 1 é ~nível 9; cada andar +1,2
export const nivelDoAndar = (andar) => Math.round(8 + 1.2 * andar)
export const ehGuardiao = (andar) => andar % 10 === 0
const ESCALA = 1.02
// Mesma curva dos inimigos da história (acima do 20 cresce 75% mais devagar)
function curva(nivel) {
    const n = Math.max(0, nivel - 1)
    const e = n <= 20 ? n : 20 + (n - 20) * 0.75
    return { hp: 80 + 19.5 * e, atk: 12 + 2.8 * e, def: 4 + 1.25 * e }
}

// O inimigo de um andar nesta semana (o mesmo pra todo mundo: dá pra comparar no grupo)
export function inimigoDoAndar(andar, semana = semanaAtual()) {
    const [nome, emoji] = ELENCO[sortear(`${semana}:${andar}`, ELENCO.length)]
    const nivel = nivelDoAndar(andar)
    const c = curva(nivel)
    const guardiao = ehGuardiao(andar)
    // Além da curva, +ESCALA por andar acumulado: sem isso um herói renascido e refinado subia 70 andares de primeira
    const k = ESCALA ** andar
    const f = guardiao ? { hp: 1.7 * k, atk: 1.08 * k, def: 1.1 * k } : { hp: k, atk: k, def: k }
    return {
        nome: guardiao ? `Guardião ${nome}` : nome, sprite: nome, emoji, nivel, guardiao,
        hp: Math.round(c.hp * f.hp), atk: Math.round(c.atk * f.atk), def: Math.round(c.def * f.def),
        xp: Math.round(c.hp * (guardiao ? 2.4 : 0.8)), moedas: Math.round(c.hp * (guardiao ? 2 : 0.6))
    }
}

// Baú de cada Guardião: lendário a cada 50, épico a cada 30, raro a cada 20, comum nos outros
export const bauDoAndar = (andar) => !ehGuardiao(andar) ? null : andar % 50 === 0 ? 'bau_lendario' : andar % 30 === 0 ? 'bau_epico' : andar % 20 === 0 ? 'bau_raro' : 'bau_comum'

// Sobe um andar: gasta 1 de energia e luta. null se não tem energia. Ganhou: avança o andar, XP, moedas,
// 1 Essência Sombria (3 no Guardião) e o baú do Guardião. Perdeu: fica no andar, com 1 de vida (sem perder moedas).
export function subirAndar(h, { rnd = Math.random } = {}) {
    conferirSemana(h)
    if (!gastarEnergia(h, 1)) return null
    const andar = h.torre_andar
    const inimigo = inimigoDoAndar(andar, h.torre_semana)
    const r = lutar(h, inimigo, { pocoes: pocoesDaLuta(h), limite: inimigo.guardiao ? 3 : 1, rnd })
    gastarPocoes(h.usuario, r.pocoesUsadas)
    const res = { andar, inimigo, venceu: r.venceu, hpInimigo: Math.max(0, inimigo.hp - r.danoCausado), xp: 0, moedas: 0, subiu: 0, essencias: 0, bau: null, recorde: false, pocoes: somarPocoes(r.pocoesUsadas) }
    if (r.venceu) {
        h.vitorias++
        const g = recompensar(h, { xp: inimigo.xp, moedas: inimigo.moedas, xpClan: inimigo.guardiao ? 15 : 3 })
        Object.assign(res, { xp: g.xp, moedas: g.moedas, subiu: g.subiu, essencias: inimigo.guardiao ? 3 : 1, bau: bauDoAndar(andar) })
        darItem(h.usuario, ESSENCIA, res.essencias)
        if (res.bau) darItem(h.usuario, res.bau, 1)
        h.torre_andar = andar + 1
        if (andar > (h.torre_recorde ?? 0)) { h.torre_recorde = andar; res.recorde = true }
    } else {
        h.derrotas++
        h.hp = 1
    }
    guardar(h)
    return res
}

// Vários andares seguidos (o botão "Subir 5"). Para na derrota, com a vida abaixo de 25% ou sem energia.
export function subirVarios(h, n = 5, opcoes = {}) {
    const soma = { lutas: [], parou: null, xp: 0, moedas: 0, essencias: 0, baus: [], recorde: false, pocoes: 0, subiu: 0 }
    for (let i = 0; i < n; i++) {
        if (h.hp < statsDe(h).hpMax * 0.25) { soma.parou = 'ferido'; break }
        const r = subirAndar(h, opcoes)
        if (!r) { soma.parou = 'energia'; break }
        soma.lutas.push(r)
        soma.xp += r.xp; soma.moedas += r.moedas; soma.essencias += r.essencias; soma.pocoes += r.pocoes; soma.subiu += r.subiu
        if (r.bau) soma.baus.push(r.bau)
        if (r.recorde) soma.recorde = true
        if (!r.venceu) { soma.parou = 'derrota'; break }
    }
    return soma
}

// Ranking da semana: quem subiu mais nesta temporada (desempate: recorde)
export function rankingDaTorre(limite = 10) {
    const semana = semanaAtual()
    return topHerois(500)
        .map((h) => ({ h, andar: h.torre_semana === semana ? h.torre_andar - 1 : 0 }))
        .filter((x) => x.andar > 0 || (x.h.torre_recorde ?? 0) > 0)
        .sort((a, b) => b.andar - a.andar || (b.h.torre_recorde ?? 0) - (a.h.torre_recorde ?? 0))
        .slice(0, limite)
}
