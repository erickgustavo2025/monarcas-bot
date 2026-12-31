// Sugestões só mostram comandos registrados: nunca executam um palpite.
import { semAcento } from './listas.js'

function distancia(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i])
    for (let j = 0; j <= b.length; j++) d[0][j] = j
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]))
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
    return d[a.length][b.length]
}

export function sugerirComandos(registro, nome) {
    const pedido = semAcento(nome)
    if (pedido.length < 3 || pedido.length > 32) return []
    const max = pedido.length < 5 ? 1 : 2
    const melhores = new Map()
    for (const [alias, cmd] of registro.comandos) {
        const d = distancia(pedido, semAcento(alias))
        if (d <= max && d < (melhores.get(cmd.nome) ?? Infinity)) melhores.set(cmd.nome, d)
    }
    return [...melhores].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([nome]) => nome)
}

const ultimas = new Map()
export function podeSugerir(usuario, agora = Date.now()) {
    if (!usuario || (ultimas.has(usuario) && agora - ultimas.get(usuario) < 60_000)) return false
    for (const [id, ts] of ultimas) if (agora - ts >= 60_000) ultimas.delete(id)
    // Não expulsar autores ainda dentro da espera para admitir outro usuário.
    if (ultimas.size >= 4096) return false
    ultimas.set(usuario, agora)
    return true
}
