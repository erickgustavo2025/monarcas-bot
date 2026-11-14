// Últimas mensagens de cada chat, só na memória (RAM), pra IA "ler a conversa".
// Não vai pro disco: some quando o bot reinicia. Tem limite por chat e de chats, então a RAM fica controlada.
const POR_CHAT = 40
const MAX_CHATS = 300
const MAX_TEXTO = 300
const conversas = new Map() // jid -> [{ nome, texto, ts }]

// resp (opcional): a quem/a que a mensagem respondia, ex: `Hendrique: "ei idiota"`. Mostra quem falou com quem.
export function registrarMensagem(jid, nome, texto, resp = '') {
    const lista = conversas.get(jid) ?? []
    lista.push({ nome, resp, texto: texto.length > MAX_TEXTO ? texto.slice(0, MAX_TEXTO) + '…' : texto, ts: Date.now() })
    if (lista.length > POR_CHAT) lista.splice(0, lista.length - POR_CHAT)
    // reinserir deixa o chat como "mais recente": os mais antigos saem primeiro quando passa do limite
    conversas.delete(jid)
    conversas.set(jid, lista)
    if (conversas.size > MAX_CHATS) conversas.delete(conversas.keys().next().value)
}

// Texto "Nome: mensagem" das mais recentes, das antigas pras novas, dentro do orçamento de caracteres.
export function conversaRecente(jid, { maxChars = 4000, maxIdadeMs = 3 * 3600_000, pular = 0 } = {}) {
    const lista = (conversas.get(jid) ?? []).filter((m) => Date.now() - m.ts < maxIdadeMs)
    const escolhidas = []
    let total = 0
    for (let i = lista.length - 1 - pular; i >= 0; i--) {
        const { nome, resp, texto } = lista[i]
        const linha = resp ? `${nome} (respondendo a ${resp}): ${texto}` : `${nome}: ${texto}`
        if (total + linha.length > maxChars) break
        escolhidas.unshift(linha); total += linha.length + 1
    }
    return escolhidas.join('\n')
}

export const esquecerConversa = (jid) => conversas.delete(jid)

// Nomes de quem falou na conversa recente (sem o bot): a IA precisa saber que cada nome é uma pessoa diferente
export const quemFalou = (jid, maxIdadeMs = 3 * 3600_000) => [...new Set((conversas.get(jid) ?? [])
    .filter((m) => Date.now() - m.ts < maxIdadeMs && m.nome !== 'Monarcas Bot').map((m) => m.nome))]

// Quem é quem: id (já normalizado) -> nome que a pessoa usa no WhatsApp. Serve pra dizer à IA de quem é a mensagem citada.
const nomes = new Map()
export function lembrarNome(ids, nome) {
    if (!nome || nome === 'Visitante') return
    for (const id of ids) {
        nomes.delete(id)
        nomes.set(id, nome)
    }
    while (nomes.size > 2000) nomes.delete(nomes.keys().next().value)
}
export const nomeDe = (ids) => ids.map((id) => nomes.get(id)).find(Boolean)
