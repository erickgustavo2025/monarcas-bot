// A fila de entrada não tem prazo (comandos permanecem seriais). No transporte,
// liberar a vaga não confirma uma entrega nem dispara uma tentativa duplicada.
export function criarFilaEnvios({
    somenteGrupos = true, limite = 256, limitePrioridade = 16,
    prazoTransporteMs = 0, maxEnviosAtrasados = 2
} = {}) {
    const filas = new Map()
    const congestionado = () => Object.assign(new Error('Transporte do chat ocupado'), {code:'TRANSPORTE_OCUPADO'})
    function rodar(jid, fila) {
        if (fila.ativo) return
        if (fila.atrasados >= maxEnviosAtrasados) {
            // Rejeita apenas quem nem começou; lembretes persistidos poderão tentar depois.
            for (const item of [...fila.prioridade.splice(0), ...fila.normal.splice(0)]) item.rejeitar(congestionado())
            return
        }
        const item = fila.prioridade.shift() ?? fila.normal.shift()
        if (!item) {
            if (!fila.atrasados && filas.get(jid) === fila) filas.delete(jid)
            return
        }
        fila.ativo = true
        let atrasado = false, encerrado = false, timer
        const terminar = (ok, valor) => {
            if (encerrado) return // ACK/erro tardio de um socket já fechado
            encerrado = true
            clearTimeout(timer)
            item.signal?.removeEventListener('abort', fechar)
            if (atrasado) fila.atrasados--
            else fila.ativo = false
            if (ok) item.resolver(valor)
            else item.rejeitar(valor)
            rodar(jid, fila)
        }
        const fechar = () => terminar(false, item.signal.reason)
        if (item.signal?.aborted) { fechar(); return }
        item.signal?.addEventListener('abort', fechar, {once:true})
        if (prazoTransporteMs > 0) timer = setTimeout(() => {
            atrasado = true
            fila.atrasados++
            fila.ativo = false
            rodar(jid, fila)
        }, prazoTransporteMs)
        Promise.resolve().then(() => { item.signal?.throwIfAborted(); return item.enviar() })
            .then(resultado => terminar(true,resultado), erro => terminar(false,erro))
    }
    return function enfileirar(jid, enviar, {prioritario = false, signal} = {}) {
        if (signal?.aborted) return Promise.reject(signal.reason)
        if (somenteGrupos && !jid?.endsWith('@g.us')) return Promise.resolve().then(enviar)
        let fila = filas.get(jid)
        if (!fila) { fila = {prioridade:[], normal:[], ativo:false, atrasados:0}; filas.set(jid, fila) }
        if (fila.atrasados >= maxEnviosAtrasados) return Promise.reject(congestionado())
        if (prioritario ? fila.prioridade.length >= limitePrioridade : fila.normal.length >= limite) {
            return Promise.reject(new Error('Fila do chat cheia'))
        }
        const p = new Promise((resolver, rejeitar) => {
            fila[prioritario ? 'prioridade' : 'normal'].push({enviar, resolver, rejeitar, signal})
        })
        rodar(jid, fila)
        return p
    }
}
