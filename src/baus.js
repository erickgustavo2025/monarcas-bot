// Baús: dão moedas, poções e às vezes um acessório. Quanto mais raro, melhor.
import { tirarItem, darItem, mudarMoedas } from './banco.js'
import { ACESSORIOS } from './loot.js'
import { darEquipamento, nomeCompleto, resumoDoItem } from './arsenal.js'
import { ordemRaridade } from './loot.js'
import { sortear, escolher } from './util.js'

export const BAUS = {
    bau_comum: { nome: 'Baú Comum', emoji: '📦', moedas: [150, 300], pocoes: 1, chance: 0.15, raridades: { comum: 1 } },
    bau_raro: { nome: 'Baú Raro', emoji: '🔵', moedas: [400, 800], pocoes: 2, chance: 0.35, raridades: { comum: 0.3, raro: 0.7 } },
    bau_epico: { nome: 'Baú Épico', emoji: '🟣', moedas: [1000, 2000], pocoes: 3, chance: 0.6, raridades: { raro: 0.6, epico: 0.4 } },
    bau_lendario: { nome: 'Baú Lendário', emoji: '🟡', moedas: [2500, 5000], pocoes: 5, chance: 1, raridades: { epico: 0.5, lendario: 0.5 } }
}

function sortearRaridade(tabela) {
    let r = Math.random()
    for (const [raridade, p] of Object.entries(tabela)) { if ((r -= p) < 0) return raridade }
    return Object.keys(tabela).at(-1)
}

// Abre um baú do inventário. Retorna as linhas do que saiu, ou null se a pessoa não tem esse baú.
export function abrirBau(usuario, tipo) {
    return abrirVarios(usuario, tipo, 1)?.linhas ?? null
}

// Abre até `qtd` baús do tipo. Devolve { abertos, moedas, pocoes, acessorios: [ficha do arsenal], linhas } ou null se não tinha nenhum.
// O melhor acessório primeiro (é o que vai no cartão)
// acessorios: fichas do arsenal (o melhor primeiro: raridade, depois qualidade)
export const ordenarPorRaridade = (fichas) => fichas.sort((a, b) => ordemRaridade(b.raridade) - ordemRaridade(a.raridade) || b.qualidade - a.qualidade)
export function abrirVarios(usuario, tipo, qtd = 1) {
    const b = BAUS[tipo]
    if (!b) return null
    const r = { abertos: 0, moedas: 0, pocoes: 0, acessorios: [] }
    for (let i = 0; i < qtd && tirarItem(usuario, tipo, 1); i++) {
        r.abertos++
        r.moedas += sortear(...b.moedas)
        r.pocoes += b.pocoes
        if (Math.random() < b.chance) {
            const raridade = sortearRaridade(b.raridades)
            r.acessorios.push(escolher(Object.keys(ACESSORIOS).filter((a) => ACESSORIOS[a].raridade === raridade)))
        }
    }
    if (!r.abertos) return null
    mudarMoedas(usuario, r.moedas)
    darItem(usuario, 'pocao', r.pocoes)
    // cada acessório nasce com a sua rolagem e vai pro arsenal
    r.acessorios = r.acessorios.map((id) => darEquipamento(usuario, id, ACESSORIOS[id].raridade, { origem: 'bau' }))
    ordenarPorRaridade(r.acessorios)
    r.linhas = [`💰 ${r.moedas.toLocaleString('pt-BR')} moedas`, `🧪 ${r.pocoes} ${r.pocoes === 1 ? 'poção' : 'poções'}`,
        ...r.acessorios.map((f) => `✨ ${nomeCompleto(f)} (${resumoDoItem(f)}) · ${f.qualidade}%  _(equipe com !equipar ${f.codigo})_`)]
    return r
}
