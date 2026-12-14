// Arsenal: os equipamentos únicos de cada herói (tabela equipamentos). Arma, armadura e os 5 acessórios
// equipados ficam com slot preenchido; o resto fica guardado. Cada item tem a sua rolagem de nascença.
import {
    criarEquipamento, buscarEquipamento, equipamentosDe, equipadosDe, equiparNoSlot, desequiparSlot, apagarEquipamento,
    salvarEquipamento, salvarHeroi, quantidadeDoItem, tirarItem, darItem, fazerTransacao, runasNaArma, criarRuna, buscarRuna, runasDe, encaixarRuna, travarRuna, apagarRuna
} from './banco.js'
import { RUNAS, TIPOS_RUNA, FORJA_MINIMO, ESCOLHER_TIPO, sortearDaForja, fichaDaRuna, idDaRuna, encaixesDaArma } from './runas.js'
import {
    BASES, ACESSORIOS, SETS, NOME_RARIDADE, EMOJI_RARIDADE, NOME_SLOT, EMOJI_SLOT, ATRIBUTOS, rolar, atributosDoItem, faixasDoItem,
    qualidadeDoItem, codigoDoItem, idDoCodigo, ordemRaridade, textoCurto, RARIDADES
} from './loot.js'

export const POEIRA = 'poeira'
// Poeira Rúnica que cada raridade vira ao desmontar
export const POEIRA_DO_DESMONTE = { comum: 4, raro: 10, epico: 25, lendario: 60, mitico: 150, secreto: 400 }
export const ACESSORIOS_SLOTS = ['cabeca', 'capa', 'anel', 'bracelete', 'amuleto']
export const MAX_ARSENAL = 120 // guardados por herói (pra mochila não virar um lixão)

// Ficha completa de um item (pros textos e cartões)
export function fichaDoItem(e) {
    if (!e) return null
    const b = BASES[e.base] ?? { nome: e.base, slot: e.slot ?? 'anel', atr: {} }
    const atributos = atributosDoItem(e)
    return {
        ...e, codigo: codigoDoItem(e.id), nome: b.nome, slotDoItem: b.slot, nomeSlot: NOME_SLOT[b.slot], emojiSlot: EMOJI_SLOT[b.slot],
        equipado: Boolean(e.slot), atributos, faixas: faixasDoItem(e), qualidade: qualidadeDoItem(e), set: b.set, nomeSet: b.set ? SETS[b.set].nome : null,
        boss: b.boss, loja: Boolean(b.loja), renascer: b.renascer ?? 0, sprite: `itens/${b.sprite ?? e.base}`,
        nomeRaridade: NOME_RARIDADE[e.raridade], emojiRaridade: EMOJI_RARIDADE[e.raridade]
    }
}
// "🟣 Anel de Espinhos +2 #A3F"
export const nomeCompleto = (f) => `${f.emojiRaridade} ${f.nome}${f.refino ? ` +${f.refino}` : ''} ${f.codigo}`
// Sem emoji (pros cartões): "+25 Atq · +5.5% Crít"
const ABREV = { atk: 'Atq', def: 'Def', hp: 'Vida', atkPct: 'Atq', defPct: 'Def', hpPct: 'Vida', crit: 'Crít', critDano: 'D.Crít', perfuracao: 'Perf', roubo: 'Roubo', esquiva: 'Esq', habilidade: 'Hab' }
export const resumoCurto = (f) => Object.entries(f.atributos).map(([k, v]) => `${textoCurto(k, v)} ${ABREV[k]}`).join(' · ')
// "+8% 🎯, +12% 💥"
export const resumoDoItem = (f) => Object.entries(f.atributos).map(([k, v]) => `${textoCurto(k, v)} ${ATRIBUTOS[k].emoji}`).join(', ')

// Deixa o herói no sistema novo (uma vez): arma, armadura e acessório viram itens do arsenal, já equipados, com o
// refino de antes. Toda vez: acessórios antigos que estejam na mochila (baú velho, feira) viram itens do arsenal.
// Põe h.equip com o que está equipado.
export function prepararArsenal(h) {
    if (!h) return h
    fazerTransacao(() => {
        if (!h.migrou_loot) {
            for (const [campo, slot, refino] of [['arma', 'arma', 'refino_arma'], ['armadura', 'armadura', 'refino_armadura']]) {
                const b = BASES[h[campo]]
                if (b) criarEquipamento(h.usuario, { base: h[campo], raridade: b.raridade, rolagens: meio(h[campo], b.raridade), refino: h[refino] ?? 0, slot, origem: 'ferreira' })
            }
            const ac = ACESSORIOS[h.acessorio]
            if (ac) criarEquipamento(h.usuario, { base: h.acessorio, raridade: ac.raridade, rolagens: meio(h.acessorio, ac.raridade), slot: ac.slot, origem: 'bau' })
            h.migrou_loot = 1
            h.acessorio = ''
            h.hp_ts ||= Date.now()
            salvarHeroi(h)
        }
        sincronizar(h)
        for (const [id, a] of Object.entries(ACESSORIOS)) {
            const n = quantidadeDoItem(h.usuario, id)
            if (n > 0 && tirarItem(h.usuario, id, n)) for (let i = 0; i < n; i++) criarEquipamento(h.usuario, { base: id, raridade: a.raridade, rolagens: meio(id, a.raridade), origem: 'bau' })
        }
    })
    definirEquip(h, equipadosDe(h.usuario))
    return h
}
// Os campos antigos do herói (arma, armadura, refino_*, acessorio) são o espelho do que está equipado. Se algum código
// mexeu neles direto (a Ferreira antiga, testes), o arsenal acompanha: o campo manda.
function sincronizar(h) {
    const eq = Object.fromEntries(equipadosDe(h.usuario).map((e) => [e.slot, e]))
    let mudou = false
    for (const [campo, slot, refino] of [['arma', 'arma', 'refino_arma'], ['armadura', 'armadura', 'refino_armadura']]) {
        const b = BASES[h[campo]]
        const atual = eq[slot]
        if (b && atual?.base !== h[campo]) {
            if (atual && BASES[atual.base]?.loja) apagarEquipamento(atual.id) // item da loja trocado: a Ferreira ficou com ele
            const id = criarEquipamento(h.usuario, { base: h[campo], raridade: b.raridade ?? 'comum', rolagens: meio(h[campo], b.raridade ?? 'comum'), refino: h[refino] ?? 0, origem: 'ferreira' })
            equiparNoSlot(h.usuario, id, slot)
        } else if (atual && (atual.refino ?? 0) !== (h[refino] ?? 0)) salvarEquipamento({ ...atual, refino: h[refino] ?? 0 })
    }
    const ac = ACESSORIOS[h.acessorio]
    if (ac) {
        const id = criarEquipamento(h.usuario, { base: h.acessorio, raridade: ac.raridade, rolagens: meio(h.acessorio, ac.raridade), origem: 'bau' })
        equiparNoSlot(h.usuario, id, ac.slot)
        h.acessorio = ''
        mudou = true
    }
    if (mudou) { h.hp_ts ||= Date.now(); salvarHeroi(h) }
}
// Grava o herói com os espelhos da arma/armadura em dia
function espelhar(h) {
    const eq = Object.fromEntries(equipadosDe(h.usuario).map((e) => [e.slot, e]))
    h.arma = eq.arma?.base ?? h.arma
    h.armadura = eq.armadura?.base ?? h.armadura
    h.refino_arma = eq.arma?.refino ?? 0
    h.refino_armadura = eq.armadura?.refino ?? 0
    h.hp_ts ||= Date.now()
    salvarHeroi(h)
    definirEquip(h, Object.values(eq))
}

// Rolagem média (50% em tudo): os itens que já existiam ficam com os mesmos números de antes
const meio = (base, raridade) => Object.fromEntries(Object.keys(rolar(base, raridade, () => 0.5)).map((k) => [k, 0.5]))

// h.equip: o que está equipado; h.runas: as runas encaixadas na arma equipada
function definirEquip(h, lista) {
    h.equip = lista
    const arma = lista.find((e) => e.slot === 'arma')
    h.runas = arma ? runasNaArma(arma.id) : []
}
const recarregar = (h) => definirEquip(h, equipadosDe(h.usuario))

// Cria um item novo pro herói (drop, baú, loja). rolagens: null = sorteia; 'meio' = 50% em tudo.
export function darEquipamento(usuario, base, raridade, { rolagens = null, origem = '', rnd = Math.random } = {}) {
    const b = BASES[base]
    const r = raridade ?? b.raridade ?? 'comum'
    const q = rolagens === 'meio' ? meio(base, r) : rolagens ?? rolar(base, r, rnd)
    const id = criarEquipamento(usuario, { base, raridade: r, rolagens: q, origem })
    return fichaDoItem(buscarEquipamento(id))
}

// Item do herói pelo código (#A3F) ou número. null se não é dele.
export function itemDoHeroi(h, texto) {
    const id = idDoCodigo(texto)
    const e = id && buscarEquipamento(id)
    return e && e.usuario === h.usuario ? fichaDoItem(e) : null
}
export const arsenalDe = (h) => equipamentosDe(h.usuario).map(fichaDoItem)
export const equipadosFicha = (h) => Object.fromEntries((h.equip ?? equipadosDe(h.usuario)).map((e) => [e.slot, fichaDoItem(e)]))

// Equipa um item no slot dele. Retorna { erro } ou { item, antes (o que saiu do slot) }.
export function equipar(h, f) {
    if (!f) return { erro: 'nao_achou' }
    if (f.equipado) return { erro: 'ja_equipado' }
    if (f.renascer > (h.renascimentos ?? 0)) return { erro: 'renascer', precisa: f.renascer }
    const slot = f.slotDoItem
    const antes = equipadosFicha(h)[slot] ?? null
    equiparNoSlot(h.usuario, f.id, slot)
    espelhar(h)
    return { item: fichaDoItem(buscarEquipamento(f.id)), antes }
}
// Tira um acessório (arma e armadura só trocam, nunca ficam vazias)
export function desequipar(h, slot) {
    if (!ACESSORIOS_SLOTS.includes(slot)) return { erro: 'slot' }
    const f = equipadosFicha(h)[slot]
    if (!f) return { erro: 'vazio' }
    desequiparSlot(h.usuario, slot)
    recarregar(h)
    return { item: f }
}
export function travar(f, travado = !f.travado) {
    salvarEquipamento({ ...f, travado })
    return travado
}
// Compra na Ferreira: item novo (rolagem média), equipado. O antigo do slot: se era da Ferreira ela fica com ele
// (quem chama já descontou a troca); se veio de boss/baú, volta pro arsenal.
export function comprarDaFerreira(h, base) {
    const b = BASES[base]
    const antes = equipadosFicha(h)[b.slot] ?? null
    const id = criarEquipamento(h.usuario, { base, raridade: b.raridade ?? 'comum', rolagens: meio(base, b.raridade ?? 'comum'), origem: 'ferreira' })
    equiparNoSlot(h.usuario, id, b.slot)
    if (antes?.loja) apagarEquipamento(antes.id)
    espelhar(h)
    return { item: fichaDoItem(buscarEquipamento(id)), antes }
}
// O herói como ficaria com outro item num slot (pra comparar sem equipar). item: { base, raridade?, rolagens?, refino? }
export function comItem(h, item) {
    const slot = BASES[item.base].slot
    const equip = (h.equip ?? []).filter((e) => e.slot !== slot)
    return { ...h, equip: [...equip, { raridade: BASES[item.base].raridade ?? 'comum', rolagens: null, refino: 0, ...item, slot }] }
}

// Desmonta (vira Poeira Rúnica). Equipado e travado não desmontam.
export function desmontar(h, f) {
    if (!f) return { erro: 'nao_achou' }
    if (f.equipado) return { erro: 'equipado' }
    if (f.travado) return { erro: 'travado' }
    const poeira = POEIRA_DO_DESMONTE[f.raridade] ?? 4
    if (!apagarEquipamento(f.id)) return { erro: 'nao_achou' }
    darItem(h.usuario, POEIRA, poeira)
    return { poeira, item: f }
}
// Desmonta tudo que não está equipado nem travado, até a raridade dada
export function desmontarAte(h, raridade) {
    const limite = ordemRaridade(raridade)
    const alvos = arsenalDe(h).filter((f) => !f.equipado && !f.travado && ordemRaridade(f.raridade) <= limite)
    let poeira = 0
    fazerTransacao(() => { for (const f of alvos) if (apagarEquipamento(f.id)) poeira += POEIRA_DO_DESMONTE[f.raridade] ?? 4 })
    if (poeira) darItem(h.usuario, POEIRA, poeira)
    return { qtd: alvos.length, poeira }
}
// Refina (arma/armadura) e grava
export function gravarRefino(h, f, refino) {
    salvarEquipamento({ ...f, refino })
    if (f.equipado) espelhar(h)
}

// Arsenal cheio? (os drops avisam e não somem: ficam, mas o jogo pede pra desmontar)
export const arsenalCheio = (h) => arsenalDe(h).filter((f) => !f.equipado).length >= MAX_ARSENAL
export { RARIDADES, NOME_RARIDADE, EMOJI_RARIDADE, NOME_SLOT, EMOJI_SLOT }

// ---- runas ----
// Forja: gasta poeira e cria uma runa (tipo sorteado, ou escolhido pagando +50%). Retorna a ficha ou { erro }
export function forjar(h, poeira, tipo = null, rnd = Math.random) {
    if (poeira < FORJA_MINIMO) return { erro: 'pouca', minimo: FORJA_MINIMO }
    const custo = tipo ? Math.ceil(poeira * ESCOLHER_TIPO) : poeira
    if (tipo && !RUNAS[tipo]) return { erro: 'tipo' }
    if (quantidadeDoItem(h.usuario, POEIRA) < custo) return { erro: 'sem_poeira', custo, tem: quantidadeDoItem(h.usuario, POEIRA) }
    let id
    fazerTransacao(() => {
        if (!tirarItem(h.usuario, POEIRA, custo)) throw new Error('poeira sumiu')
        const raridade = sortearDaForja(poeira, rnd)
        id = criarRuna(h.usuario, { tipo: tipo ?? TIPOS_RUNA[Math.floor(rnd() * TIPOS_RUNA.length)], raridade, q: Math.round(rnd() * 1000) / 1000 })
    })
    return { ...fichaDaRuna(buscarRuna(id)), custo }
}
export const runasDoHeroi = (h) => runasDe(h.usuario).map(fichaDaRuna)
export function runaDoHeroi(h, texto) {
    const id = idDaRuna(texto)
    const r = id && buscarRuna(id)
    return r && r.usuario === h.usuario ? fichaDaRuna(r) : null
}
const armaEquipada = (h) => (h.equip ?? []).find((e) => e.slot === 'arma')
// Encaixa na arma equipada. Retorna { ok, arma } ou { erro: 'sem_arma' | 'cheia' | 'ja' }
export function encaixar(h, f) {
    const arma = armaEquipada(h)
    if (!arma) return { erro: 'sem_arma' }
    if (f.arma === arma.id) return { erro: 'ja' }
    const ocupados = runasNaArma(arma.id).length
    if (ocupados >= encaixesDaArma(arma)) return { erro: 'cheia', encaixes: encaixesDaArma(arma) }
    encaixarRuna(f.id, arma.id)
    recarregar(h)
    return { ok: true, arma: fichaDoItem(arma) }
}
export function tirarRuna(h, f) {
    if (!f.arma) return { erro: 'solta' }
    encaixarRuna(f.id, null)
    recarregar(h)
    return { ok: true }
}
export const POEIRA_DA_RUNA = { comum: 30, raro: 70, epico: 150, lendario: 350, mitico: 800, secreto: 2000 }
export function desmontarRuna(h, f) {
    if (f.arma) return { erro: 'encaixada' }
    if (f.travado) return { erro: 'travado' }
    const poeira = POEIRA_DA_RUNA[f.raridade]
    fazerTransacao(() => { apagarRuna(f.id); darItem(h.usuario, POEIRA, poeira) })
    return { poeira }
}
export const alternarTravaRuna = (f) => { travarRuna(f.id, !f.travado); return !f.travado }
// As runas da arma equipada (fichas) e quantos encaixes ela tem
export function runasEquipadas(h) {
    const arma = armaEquipada(h)
    return { arma: arma && fichaDoItem(arma), encaixes: encaixesDaArma(arma), runas: arma ? runasNaArma(arma.id).map(fichaDaRuna) : [] }
}
