// Bosses do mundo: luta por turnos, tabela de drop visível, proteção contra azar e a primeira descoberta de Secreto.
import { BOSSES, BASES, SETS, RARIDADES, NOME_RARIDADE, ordemRaridade, pecasDoBoss, sortearRaridade } from './loot.js'
import { darEquipamento, POEIRA } from './arsenal.js'
import { pityDe, salvarPity, descoberta, registrarDescoberta, darItem } from './banco.js'
import { recompensar, guardar } from './rpg.js'
import { sortear } from './util.js'

export const ENERGIA_BOSS = 5
export const PITY = 40 // a cada 40 vitórias num boss sem Lendário (ou melhor), o próximo drop é Lendário garantido
export const CHANCE_SEGUNDO_DROP = 0.25
export const NIVEL_ANTES = 3 // dá pra enfrentar a partir de 3 níveis abaixo do boss

export const bossLiberado = (h, id) => (h.renascimentos ?? 0) >= (BOSSES[id].renascer ?? 0) && h.nivel >= BOSSES[id].nivel - NIVEL_ANTES
export const listaDeBosses = (h) => Object.entries(BOSSES).map(([id, b]) => ({ id, ...b, liberado: bossLiberado(h, id) }))
// O boss "da vez" pro herói: o mais forte que ele já pode enfrentar (ou o primeiro)
export const bossRecomendado = (h) => listaDeBosses(h).filter((b) => b.liberado).at(-1) ?? listaDeBosses(h)[0]

export function acharBoss(texto) {
    const t = String(texto ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    if (!t) return null
    return Object.keys(BOSSES).find((id) => id === t || BOSSES[id].nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(t)) ?? null
}

// Mesma curva dos inimigos da história; o boss tem 3,2x a vida e 80% do ataque (lutas de ~9 rodadas: dá pra pensar).
// Simulado: no nível do boss, com equipamento da Ferreira e 3 poções, ~77% de vitória no Ent e ~60% no Golem (no automático);
// com as peças épicas do boss anterior, ~90%
function curva(nivel) {
    const n = Math.max(0, nivel - 1)
    const e = n <= 20 ? n : 20 + (n - 20) * 0.75
    return { hp: 80 + 19.5 * e, atk: 12 + 2.8 * e, def: 4 + 1.25 * e }
}
export function montarBoss(id) {
    const b = BOSSES[id]
    const c = curva(b.nivel)
    // quem renasceu tem +10% em tudo por ★: os bosses de renascimento compensam
    const forca = 1 + 0.14 * (b.renascer ?? 0)
    return {
        nome: b.nome, emoji: b.emoji, nivel: b.nivel, chefe: true,
        hp: Math.round(c.hp * 3.2 * (b.vida ?? 1) * forca), atk: Math.round(c.atk * 0.8 * (b.ataque ?? 1) * forca), def: Math.round(c.def * 1.15 * (b.defesa ?? 1)), crit: 0.1, habilidade: b.habilidade,
        xp: Math.round(35 * b.nivel ** 1.15), moedas: Math.round(45 * b.nivel ** 1.15)
    }
}

// Tabela de drop pro cartão/texto: [{ raridade, nome, chance, oculto }]. O Secreto fica "???" até alguém achar.
export function tabelaDeDrop(id) {
    const achado = Boolean(descoberta('secreto'))
    return RARIDADES.map((r) => ({ raridade: r, nome: r === 'secreto' && !achado ? '???' : NOME_RARIDADE[r], chance: BOSSES[id].drops[r] ?? 0, oculto: r === 'secreto' && !achado }))
}
export const textoChance = (c) => (c >= 0.1 ? `${Math.round(c * 100)}%` : c >= 0.01 ? `${(c * 100).toFixed(1).replace('.0', '')}%` : `${(c * 100).toFixed(2).replace(/0+$/, '')}%`)

// Sorteia um drop do boss e grava no arsenal. garantir: vira Lendário se sair menos que isso (proteção contra azar)
function soltarItem(usuario, id, garantir, rnd) {
    let raridade = sortearRaridade(BOSSES[id].drops, rnd)
    let garantido = false
    if (garantir && ordemRaridade(raridade) < ordemRaridade('lendario')) { raridade = 'lendario'; garantido = true }
    const pecas = pecasDoBoss(id)
    const base = pecas[Math.floor(rnd() * pecas.length)]
    return { ...darEquipamento(usuario, base, raridade, { origem: `boss:${id}`, rnd }), garantido }
}

// Vitória: XP, moedas, poeira e 1 item (25% de chance de um segundo). Grava tudo. Retorna o que saiu.
export function premiarVitoria(h, id, { rnd = Math.random } = {}) {
    const b = BOSSES[id]
    const m = montarBoss(id)
    const pity = pityDe(h.usuario, id)
    // a proteção conta vitórias: na 40ª seguida sem Lendário (ou melhor), o primeiro drop é Lendário
    const itens = [soltarItem(h.usuario, id, pity.sem_lendario >= PITY - 1, rnd)]
    if (rnd() < CHANCE_SEGUNDO_DROP) itens.push(soltarItem(h.usuario, id, false, rnd))
    pity.sem_lendario = itens.some((f) => ordemRaridade(f.raridade) >= ordemRaridade('lendario')) ? 0 : pity.sem_lendario + 1
    pity.vitorias++
    salvarPity(pity)
    const poeira = sortear(...b.poeira)
    darItem(h.usuario, POEIRA, poeira)
    h.vitorias++
    const g = recompensar(h, { xp: m.xp, moedas: m.moedas, xpClan: 25 })
    guardar(h)
    // o primeiro Secreto do bot inteiro vira notícia
    const primeiroSecreto = itens.some((f) => f.raridade === 'secreto') && registrarDescoberta('secreto', h.usuario)
    return { itens, poeira, xp: g.xp, moedas: g.moedas, subiu: g.subiu, pity: { faltam: PITY - pity.sem_lendario, vitorias: pity.vitorias }, primeiroSecreto }
}

export const faltamProGarantido = (usuario, id) => PITY - pityDe(usuario, id).sem_lendario
export const setsDoBoss = (id) => BOSSES[id].sets.map((s) => ({ id: s, ...SETS[s], pecas: pecasDoBoss(id).filter((p) => BASES[p].set === s) }))
export const avulsasDoBoss = (id) => pecasDoBoss(id).filter((p) => !BASES[p].set)
