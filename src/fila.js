// Entrega itens agendados sem bloquear os demais por um erro ou envio pendente.
const DIA = 24 * 3600 * 1000
const RETENTATIVA = 60_000
const TEMPO_ENVIO = 5000
const SEM_CONEXAO = new Set([428, 440, 503, 515])
const SEM_VOLTA = new Set([401, 403, 404, 406, 410])
// Um envio que excedeu o prazo pode terminar mais tarde. Não fazemos outro
// envio para esse mesmo item enquanto o original ainda estiver em voo.
const emVoo = new Set()

export function oQueFazer(erro) {
    if (erro?.code === 'TRANSPORTE_OCUPADO') return 'adiarChat'
    const texto = String(erro?.message ?? erro)
    const status = Number(erro?.output?.statusCode ?? erro?.statusCode)
    if (SEM_VOLTA.has(Number(erro?.data)) || /^(forbidden|not-authorized|item-not-found|not-acceptable|gone)$/i.test(texto)) return 'descartar'
    // 401 no socket (logout) pode ser uma indisponibilidade global, não um chat removido.
    if (SEM_CONEXAO.has(status) || status === 401 || /connection (closed|lost|terminated|failure)|ECONN|ENOTFOUND|EAI_AGAIN/i.test(texto)) return 'esperar'
    if (SEM_VOLTA.has(status)) return 'descartar'
    return 'pular'
}

async function comPrazo(promessa, ms) {
    let timer
    try {
        return await Promise.race([promessa, new Promise(resolve => { timer = setTimeout(() => resolve('prazo'), ms) })])
    } finally { clearTimeout(timer) }
}

export async function entregarVencidos(itens, { entregar, reivindicar, adiar, concluir, venceuEm, nome, timeoutMs = TEMPO_ENVIO }) {
    const resultados = []
    for (const item of itens) {
        const chave = `${nome}:${item.id}`
        const agora = Date.now()
        try {
            if (emVoo.has(chave)) {
                adiar(item, agora + RETENTATIVA)
                resultados.push('pendente')
                continue
            }
            const atual = reivindicar(item, agora, agora + Math.max(RETENTATIVA, timeoutMs * 2))
            if (!atual) { resultados.push('pendente'); continue }
            emVoo.add(chave)
            const trabalho = (async () => {
                let resultado = 'enviado'
                try {
                    await entregar(atual)
                } catch (erro) {
                    const acao = oQueFazer(erro)
                    if (acao === 'adiarChat') {
                        adiar(atual, Date.now() + RETENTATIVA)
                        return 'pendente' // não foi ao transporte; outros chats continuam
                    }
                    if (acao === 'esperar') {
                        adiar(atual, 0)
                        return 'esperar'
                    }
                    if (acao === 'pular' && Date.now() - venceuEm(atual) <= DIA) {
                        adiar(atual, Date.now() + RETENTATIVA)
                        console.warn(`[${nome}] envio falhou, nova tentativa agendada.`)
                        return 'pendente'
                    }
                    resultado = 'descartado'
                    console.warn(`[${nome}] envio não pôde ser entregue.`)
                }
                concluir(atual)
                return resultado
            })().catch(() => {
                // A operação persistente falhou. A reivindicação expira e uma
                // tentativa posterior usa o mesmo ID de mensagem.
                console.warn(`[${nome}] não foi possível concluir a entrega.`)
                return 'pendente'
            }).finally(() => emVoo.delete(chave))
            const resultado = await comPrazo(trabalho, timeoutMs)
            resultados.push(resultado)
            if (resultado === 'esperar') break
            // 'prazo': trabalho continua monitorado, mas outros itens podem ir.
        } catch {
            console.warn(`[${nome}] não foi possível preparar uma entrega.`)
            resultados.push('pendente')
        }
    }
    return resultados
}

// Várias páginas por passagem, com teto: um primeiro lote cheio de falhas
// temporárias é adiado no banco e não fica novamente na frente do próximo.
export async function entregarPaginas(buscar, opcoes, paginas = 4) {
    for (let i = 0; i < paginas; i++) {
        const itens = buscar()
        if (!itens.length) return
        const resultados = await entregarVencidos(itens, opcoes)
        if (resultados.includes('esperar')) return
    }
}

// Um relógio por fila. As entregas atrasadas são limitadas individualmente.
export function relogio(passar) {
    let ocupado = false
    const timer = setInterval(async () => {
        if (ocupado) return
        ocupado = true
        try { await passar() } catch (erro) { console.error('Erro na fila:', erro) } finally { ocupado = false }
    }, 15_000)
    timer.unref?.()
    return timer
}
