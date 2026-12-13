// "Você quis dizer...?" pra quem digita um comando errado (!mneu, !dayli, !rpgg).
// Só sugere pra nomes de 4+ letras, a 1 letra (até 5 letras) ou 2 letras (6+) de um comando nosso, e quando o mais
// parecido é um só: assim comandos de outros bots no mesmo grupo não fazem o Monarcas responder.

// Quantas letras mudar, tirar, pôr ou trocar de lugar pra ir de a até b
export function distancia(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
    for (let j = 1; j <= b.length; j++) d[0][j] = j
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const custo = a[i - 1] === b[j - 1] ? 0 : 1
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + custo)
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
        }
    }
    return d[a.length][b.length]
}

// comandos: Map(nome ou apelido -> comando). Devolve o comando sugerido ou null.
export function comandoParecido(nome, comandos) {
    nome = nome.toLowerCase()
    if (nome.length < 4 || !/^[a-zà-ú0-9]+$/.test(nome)) return null
    const limite = nome.length <= 5 ? 1 : 2
    let melhor = null
    let menor = Infinity
    let empate = false
    for (const [chave, cmd] of comandos) {
        if (cmd.oculto || chave.length < 3) continue
        const dist = distancia(nome, chave)
        if (dist > limite) continue
        if (dist < menor) { melhor = cmd; menor = dist; empate = false }
        else if (dist === menor && cmd !== melhor) empate = true
    }
    return melhor && !empate ? melhor : null
}
