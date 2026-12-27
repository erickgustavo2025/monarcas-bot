// Entrega coisas com hora marcada (lembretes, resultado de enquete) sem deixar uma com erro travar as outras.
const DIA = 24 * 3600 * 1000
const SEM_CONEXAO = new Set([428, 440, 503, 515]) // códigos do Baileys pra conexão caída ou reiniciando
const SEM_VOLTA = new Set([401, 403, 404, 406, 410]) // o WhatsApp recusou: o bot saiu do grupo, o grupo acabou...

// 'esperar' = sem conexão: ninguém recebe agora; 'descartar' = nunca vai dar certo; 'pular' = tenta de novo depois (demorou, erro desconhecido)
export function oQueFazer(erro) {
    const texto = String(erro?.message ?? erro)
    // recusa do WhatsApp: o código vem em `data`; a mensagem é "forbidden", "item-not-found"...
    if (SEM_VOLTA.has(Number(erro?.data)) || /^(forbidden|not-authorized|item-not-found|not-acceptable|gone)$/i.test(texto)) return 'descartar'
    if (SEM_CONEXAO.has(erro?.output?.statusCode) || /connection (closed|lost|terminated|failure)|ECONN|ENOTFOUND|EAI_AGAIN/i.test(texto)) return 'esperar'
    return 'pular'
}

// itens: os que já venceram. entregar(item) manda; concluir(item) tira da fila; venceuEm(item) = quando era pra ter ido
export async function entregarVencidos(itens, { entregar, concluir, venceuEm, nome }) {
    for (const item of itens) {
        try {
            await entregar(item)
        } catch (erro) {
            const acao = oQueFazer(erro)
            if (acao === 'esperar') return
            console.warn(`[${nome}] não consegui entregar (${erro.message}):`, acao === 'descartar' ? 'descartado' : 'tento de novo depois')
            if (acao === 'pular' && Date.now() - venceuEm(item) <= DIA) continue
        }
        concluir(item)
    }
}

// Um relógio só, de 15 em 15 segundos. Se a volta anterior ainda não acabou, pula (senão mandaria repetido)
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
