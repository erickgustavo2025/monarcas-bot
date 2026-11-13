// Baús: dão moedas, poções e às vezes um acessório. Quanto mais raro, melhor.
import { tirarItem, darItem, mudarMoedas } from './banco.js'
import { ACESSORIOS, descreverAcessorio } from './rpg.js'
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
    const b = BAUS[tipo]
    if (!b || !tirarItem(usuario, tipo, 1)) return null
    const moedas = sortear(...b.moedas)
    mudarMoedas(usuario, moedas)
    darItem(usuario, 'pocao', b.pocoes)
    const linhas = [`💰 ${moedas.toLocaleString('pt-BR')} moedas`, `🧪 ${b.pocoes} ${b.pocoes === 1 ? 'poção' : 'poções'}`]
    if (Math.random() < b.chance) {
        const raridade = sortearRaridade(b.raridades)
        const id = escolher(Object.keys(ACESSORIOS).filter((a) => ACESSORIOS[a].raridade === raridade))
        darItem(usuario, id, 1)
        linhas.push(`✨ ${descreverAcessorio(id)}  _(equipe com !equipar ${id})_`)
    }
    return linhas
}
