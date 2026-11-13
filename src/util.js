export const formatarMoedas = (n) => `${n.toLocaleString('pt-BR')} 🪙`

// 3725 -> "1h 2min", 90 -> "1min 30s", 12 -> "12s"
export function formatarTempo(segundos) {
    const h = Math.floor(segundos / 3600)
    const min = Math.floor((segundos % 3600) / 60)
    const s = segundos % 60
    if (h) return min ? `${h}h ${min}min` : `${h}h`
    if (min) return s ? `${min}min ${s}s` : `${min}min`
    return `${s}s`
}

export const sortear = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min

export const escolher = (lista) => lista[Math.floor(Math.random() * lista.length)]

// Embaralha sem alterar a lista original
export function embaralhar(lista) {
    const copia = [...lista]
    for (let i = copia.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copia[i], copia[j]] = [copia[j], copia[i]]
    }
    return copia
}

// "1500" -> 1500, "1k" -> 1000, "2.5k" -> 2500, "tudo" -> maximo. NaN se inválido.
export function lerQuantia(texto, maximo = 0) {
    const t = String(texto ?? '').toLowerCase().replace(',', '.')
    if (t === 'tudo' || t === 'all') return maximo
    const m = t.match(/^(\d+(?:\.\d+)?)(k|m)?$/)
    if (!m) return NaN
    const n = Number(m[1]) * (m[2] === 'k' ? 1000 : m[2] === 'm' ? 1_000_000 : 1)
    return Number.isInteger(n) ? n : NaN
}

// quebra o texto em linhas de no máximo `max` caracteres
export function quebrar(texto, max) {
    const linhas = []; let atual = ''
    for (const palavra of texto.split(/\s+/)) {
        if (palavra.length > max) { if (atual) linhas.push(atual); atual = ''; for (let i = 0; i < palavra.length; i += max) linhas.push(palavra.slice(i, i + max)); continue }
        if ((atual + ' ' + palavra).trim().length > max) { linhas.push(atual); atual = palavra } else atual = (atual + ' ' + palavra).trim()
    }
    if (atual) linhas.push(atual)
    return linhas
}

