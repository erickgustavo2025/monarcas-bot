// A fila de entrada não tem prazo (comandos permanecem seriais). No transporte,
// liberar a vaga não confirma uma entrega nem dispara uma tentativa duplicada.
const chatsIncertos = new Map()

export function criarFilaEnvios({
    somenteGrupos = true, limite = 256, limitePrioridade = 16,
    prazoTransporteMs = 0, recuperacaoMs = 60_000
} = {}) {
    const filas = new Map()
    // O bloqueio acompanha o chat mesmo após a troca de socket.
    const incertos = chatsIncertos
    const congestionado = () => Object.assign(new Error('Transporte do chat ocupado'), {code:'TRANSPORTE_OCUPADO'})
    function rodar(jid, fila) {
        if (fila.ativo) return
        const item = fila.prioridade.shift() ?? fila.normal.shift()
        if (!item) {
            if (!fila.incerta && filas.get(jid) === fila) filas.delete(jid)
            return
        }
        fila.ativo = true
        let transporteConcluido = false, chamadorConcluido = false, marcadoIncerto = false, timer
        const terminar = (ok, valor) => {
            if (transporteConcluido) return
            transporteConcluido = true
            clearTimeout(timer)
            item.signal?.removeEventListener('abort', fechar)
            fila.ativo = false
            fila.incerta = false
            if (marcadoIncerto) {
                const ativos = incertos.get(jid)
                ativos?.delete(item)
                if (!ativos?.size) incertos.delete(jid)
            }
            if (!chamadorConcluido) {
                chamadorConcluido = true
                if (ok) item.resolver(valor)
                else item.rejeitar(valor)
            }
            rodar(jid, fila)
        }
        const falharChamador = (erro, erroFila = congestionado()) => {
            if (transporteConcluido || chamadorConcluido) return
            chamadorConcluido = true
            // Se o transporte nunca responder, permita novos envios após a espera.
            // O resultado original segue incerto e a fila nunca o reenvia.
            clearTimeout(timer)
            timer = setTimeout(() => terminar(false, erro), recuperacaoMs)
            timer.unref()
            fila.incerta = true
            marcadoIncerto = true
            const ativos = incertos.get(jid) ?? new Set()
            ativos.add(item)
            incertos.set(jid, ativos)
            item.rejeitar(erro)
            for (const pendente of [...fila.prioridade.splice(0), ...fila.normal.splice(0)]) pendente.rejeitar(erroFila)
        }
        const fechar = () => falharChamador(item.signal.reason, item.signal.reason)
        if (item.signal?.aborted) { terminar(false, item.signal.reason); return }
        item.signal?.addEventListener('abort', fechar, {once:true})
        if (prazoTransporteMs > 0) timer = setTimeout(() => {
            // O transporte ainda pode entregar depois do prazo.
            if (!transporteConcluido && !chamadorConcluido) {
                falharChamador(Object.assign(new Error('Prazo do transporte excedido'), {code:'TRANSPORTE_TIMEOUT'}))
            }
        }, prazoTransporteMs)
        Promise.resolve().then(() => { item.signal?.throwIfAborted(); return item.enviar() })
            .then(resultado => terminar(true,resultado), erro => terminar(false,erro))
    }
    return function enfileirar(jid, enviar, {prioritario = false, signal} = {}) {
        if (signal?.aborted) return Promise.reject(signal.reason)
        if (somenteGrupos && !jid?.endsWith('@g.us')) return Promise.resolve().then(enviar)
        if (incertos.has(jid)) return Promise.reject(congestionado())
        let fila = filas.get(jid)
        if (!fila) { fila = {prioridade:[], normal:[], ativo:false, incerta:false}; filas.set(jid, fila) }
        if (fila.incerta) return Promise.reject(congestionado())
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
