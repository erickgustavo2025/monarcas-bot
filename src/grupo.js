import { normalizar, idsDoRemetente } from './identidade.js'
import { contextInfoDe } from './mensagem.js'

const VALIDADE_CACHE = 60_000 // pro nosso uso (admin, menções)
const VALIDADE_BAILEYS = 10 * 60_000 // pro Baileys montar o envio de mensagens em grupo
const cache = new Map() // jid do grupo -> { meta, em }

export function guardarMetadados(jid, meta) {
    cache.set(jid, { meta, em: Date.now() })
}

// Metadados do grupo (participantes, admins, configurações). Fica 60s em cache pra não
// perguntar ao WhatsApp a cada mensagem.
export async function metadados(sock, jid) {
    const guardado = cache.get(jid)
    if (guardado && Date.now() - guardado.em < VALIDADE_CACHE) return guardado.meta
    const meta = await sock.groupMetadata(jid)
    guardarMetadados(jid, meta)
    return meta
}

// Entregue ao Baileys (cachedGroupMetadata): sem isso, CADA mensagem enviada num grupo faz uma
// consulta ao vivo ao WhatsApp pra listar os participantes, e isso leva muitos segundos.
export async function metadadosParaBaileys(jid) {
    const guardado = cache.get(jid)
    return guardado && Date.now() - guardado.em < VALIDADE_BAILEYS ? guardado.meta : undefined
}

// Chamar depois de mudar algo no grupo (promover, banir, mudar nome...) pra recarregar.
export const esquecerGrupo = (jid) => cache.delete(jid)

// Esquece e já busca de novo em segundo plano, pro próximo envio não pegar o cache frio
export function recarregarGrupo(sock, jid) {
    cache.delete(jid)
    metadados(sock, jid).catch(() => {})
}

// Aquece o cache de todos os grupos de uma vez (na conexão)
export async function aquecerGrupos(sock) {
    const todos = await sock.groupFetchAllParticipating()
    for (const [jid, meta] of Object.entries(todos)) guardarMetadados(jid, meta)
    return Object.keys(todos).length
}

// Um participante pode ter id em LID e/ou número. Junta todos.
const idsDoParticipante = (p) => [p.id, p.lid, p.phoneNumber].filter(Boolean).map(normalizar)

export function acharParticipante(meta, ids) {
    const procurados = new Set(ids.filter(Boolean).map(normalizar))
    return meta.participants.find((p) => idsDoParticipante(p).some((id) => procurados.has(id)))
}

export const participanteEhAdmin = (p) =>
    Boolean(p) && (p.admin === 'admin' || p.admin === 'superadmin' || p.isAdmin === true || p.isSuperAdmin === true)

export const ehAdmin = (meta, ids) => participanteEhAdmin(acharParticipante(meta, ids))

export const idsDoBot = (sock) => [sock.user?.id, sock.user?.lid].filter(Boolean).map(normalizar)
export const botEhAdmin = (sock, meta) => ehAdmin(meta, idsDoBot(sock))

// Os participantes do grupo tirando o próprio bot (pra !marcar e !admins não mencionarem o bot)
export function semOBot(sock, meta) {
    const bot = acharParticipante(meta, idsDoBot(sock))
    return meta.participants.filter((p) => p !== bot)
}

// Quem foi mencionado na mensagem (@fulano). Se ninguém, usa quem foi respondido.
export function jidsMencionados(m) {
    const info = contextInfoDe(m.message)
    const mencionados = info?.mentionedJid ?? []
    if (mencionados.length) return mencionados
    return info?.participant ? [info.participant] : []
}

// Transforma os alvos crus em { jid, usuarioId }:
//  jid       -> o id do participante no grupo (serve pra banir, promover, mencionar)
//  usuarioId -> o id usado no banco de dados (LID quando existir)
export function resolverAlvos(meta, jidsCrus) {
    const vistos = new Set()
    const alvos = []
    for (const crua of jidsCrus) {
        const p = meta && acharParticipante(meta, [crua])
        const jid = p ? p.id : crua
        if (vistos.has(jid)) continue
        vistos.add(jid)
        const ids = p ? idsDoParticipante(p) : [normalizar(crua)]
        alvos.push({ jid, usuarioId: ids.find((i) => i.endsWith('@lid')) ?? ids[0], admin: participanteEhAdmin(p) })
    }
    return alvos
}

export const textoMencao = (jid) => `@${jid.split('@')[0].split(':')[0]}`

export { idsDoRemetente }
