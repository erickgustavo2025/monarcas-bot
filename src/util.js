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
