// Pedidos que esperam resposta de alguém (pedido de casamento, duelo...). Quem recebeu usa !aceitar ou !recusar.
// Ficam só na memória por 2 minutos.
const TEMPO = 2 * 60 * 1000
const pendentes = new Map() // usuarioId de quem recebeu -> pedido

// pedido: { jid (grupo), deJid, texto, aoAceitar(ctx), aoRecusar?(ctx) }
export function criarPedido(paraId, pedido) {
    pendentes.set(paraId, { ...pedido, expira: Date.now() + TEMPO })
}
export function pegarPedido(paraId) {
    const p = pendentes.get(paraId)
    if (p && p.expira < Date.now()) { pendentes.delete(paraId); return undefined }
    return p
}
export const removerPedido = (paraId) => pendentes.delete(paraId)
export const temPedido = (paraId) => Boolean(pegarPedido(paraId))

// Botões que vão junto do pedido: tocar é o mesmo que mandar !aceitar / !recusar (só vale pra quem recebeu o pedido)
export const botoesDoPedido = (prefixo) => [{ id: `${prefixo}aceitar`, texto: '✅ Aceitar' }, { id: `${prefixo}recusar`, texto: '❌ Recusar' }]
