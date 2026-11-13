import { BAUS } from './baus.js'
import { ACESSORIOS, descreverAcessorio } from './rpg.js'

const HORA = 60 * 60 * 1000

export const itens = {
    picareta: { emoji: '⛏️', nome: 'Picareta', preco: 600, descricao: 'Libera o comando !minerar' },
    vara: { emoji: '🎣', nome: 'Vara de pesca', preco: 450, descricao: 'Libera o comando !pescar' },
    escudo: { emoji: '🛡️', nome: 'Escudo', preco: 900, descricao: 'Protege você de !roubar por 24h (ativa na hora)', duracaoMs: 24 * HORA },
    pocao: { emoji: '🧪', nome: 'Poção', preco: 150, descricao: 'Cura 35% da vida numa luta (até 3 por luta, 2 no PvP)' },
    energetico: { emoji: '⚡', nome: 'Energético', preco: 400, descricao: 'Recupera 5 de energia do herói (!usar energetico)' }
}

// Nome bonito de qualquer coisa que pode estar na mochila (itens da loja, baús e acessórios)
export function nomeDoItem(id) {
    if (itens[id]) return `${itens[id].emoji} ${itens[id].nome}`
    if (BAUS[id]) return `${BAUS[id].emoji} ${BAUS[id].nome}`
    if (ACESSORIOS[id]) return descreverAcessorio(id)
    return `📦 ${id}`
}

export function acharItem(texto) {
    const t = String(texto ?? '').toLowerCase()
    return Object.entries(itens).find(([id, i]) => id === t || i.nome.toLowerCase() === t)?.[0]
}
