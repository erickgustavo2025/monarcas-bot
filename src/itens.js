const HORA = 60 * 60 * 1000

export const itens = {
    picareta: { emoji: '⛏️', nome: 'Picareta', preco: 600, descricao: 'Libera o comando !minerar' },
    vara: { emoji: '🎣', nome: 'Vara de pesca', preco: 450, descricao: 'Libera o comando !pescar' },
    escudo: { emoji: '🛡️', nome: 'Escudo', preco: 900, descricao: 'Protege você de !roubar por 24h (ativa na hora)', duracaoMs: 24 * HORA }
}

export function acharItem(texto) {
    const t = String(texto ?? '').toLowerCase()
    return Object.entries(itens).find(([id, i]) => id === t || i.nome.toLowerCase() === t)?.[0]
}
