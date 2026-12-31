// Cada grupo tem um envio por vez; outros chats não precisam esperá-lo.
// A jogada válida/resultado de turno vai à frente dos envios ainda pendentes,
// mas nunca interrompe um envio já iniciado (não duplica nem embaralha o transporte).
export function criarFilaEnvios({ somenteGrupos = true, limite = 256, limitePrioridade = 16 } = {}) {
    const filas = new Map()
    function rodar(jid, fila) {
        if (fila.ativo) return
        const item = fila.prioridade.shift() ?? fila.normal.shift()
        if (!item) { filas.delete(jid); return }
        fila.ativo = true
        Promise.resolve().then(item.enviar).then(item.resolver, item.rejeitar).finally(() => {
            fila.ativo = false
            rodar(jid, fila)
        })
    }
    return function enfileirar(jid, enviar, { prioritario = false } = {}) {
        if (somenteGrupos && !jid?.endsWith('@g.us')) return Promise.resolve().then(enviar)
        let fila = filas.get(jid)
        if (!fila) { fila = { prioridade: [], normal: [], ativo: false }; filas.set(jid, fila) }
        if (prioritario ? fila.prioridade.length >= limitePrioridade : fila.normal.length >= limite) {
            return Promise.reject(new Error('Fila do chat cheia'))
        }
        const p = new Promise((resolver, rejeitar) => {
            fila[prioritario ? 'prioridade' : 'normal'].push({ enviar, resolver, rejeitar })
        })
        rodar(jid, fila)
        return p
    }
}
