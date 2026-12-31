// Um balde por usuário (inclusive entre chats): rajada de 5, depois 1 a cada 3 s.
export function criarLimiteComandos({ capacidade = 5, intervalo = 3000, agora = Date.now } = {}) {
    const baldes = new Map()
    let verificacoes = 0
    function tentar(usuario) {
        const t = agora()
        // Descarta baldes ociosos já completamente recarregados.
        if (++verificacoes % 1000 === 0) {
            for (const [id, b] of baldes) if (t - b.marca >= intervalo * capacidade) baldes.delete(id)
        }
        let b = baldes.get(usuario)
        if (!b) {
            b = { creditos: capacidade, marca: t, avisado: false }
            baldes.set(usuario, b)
        }
        const novos = Math.max(0, Math.floor((t - b.marca) / intervalo))
        if (novos) {
            b.creditos = Math.min(capacidade, b.creditos + novos)
            b.marca = b.creditos === capacidade ? t : b.marca + novos * intervalo
            // Novo aviso só depois de uma pausa suficiente para recarregar a rajada inteira.
            if (b.creditos === capacidade) b.avisado = false
        }
        if (b.creditos > 0) {
            b.creditos--
            return { permitido: true, avisar: false }
        }
        const avisar = !b.avisado
        b.avisado = true
        return { permitido: false, avisar }
    }
    return { tentar, limpar: () => baldes.clear() }
}
