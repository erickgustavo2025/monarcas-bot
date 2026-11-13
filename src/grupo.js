import { normalizar, idsDoRemetente } from './identidade.js'
import { contextInfoDe } from './mensagem.js'

const VALIDADE_CACHE = 60_000
const cache = new Map() // jid do grupo -> { meta, ate }

// Metadados do grupo (participantes, admins, configurações). Fica 60s em cache pra não
// perguntar ao WhatsApp a cada mensagem.
export async function metadados(sock, jid) {
    const guardado = cache.get(jid)
    if (guardado && guardado.ate > Date.now()) return guardado.meta
    const meta = await sock.groupMetadata(jid)
    cache.set(jid, { meta, ate: Date.now() + VALIDADE_CACHE })
    return meta
}

// Chamar depois de mudar algo no grupo (promover, banir, mudar nome...) pra recarregar.
export const esquecerGrupo = (jid) => cache.delete(jid)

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
