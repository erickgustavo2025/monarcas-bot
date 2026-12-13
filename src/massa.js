// Ações em massa no grupo (promover todos, rebaixar todos, remover todos...).
// - Quem é quem vem pelos helpers de grupo.js (o bot pode aparecer como LID e o sock.user.id tem sufixo de aparelho,
//   então comparar jid com === colocaria o bot na lista).
// - Vai em lotes pequenos com pausa, igual ao !sider: muita remoção de uma vez pode marcar o número no WhatsApp.
// - Antes de cada lote confere de novo se o bot ainda é admin; se perdeu, para e diz quanto fez.
// - Tudo é refeito a partir da lista atual do grupo, então rodar de novo continua de onde parou.
import { randomBytes } from 'node:crypto'
import { metadados, acharParticipante, idsDoBot, participanteEhAdmin, botEhAdmin, esquecerGrupo } from './grupo.js'

export const LOTE = 5
const pausaEntreLotes = () => Number(process.env.MONARCAS_PAUSA_LOTE_MS ?? 3000)
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

// Separa o grupo: o bot, quem pediu, o criador e o resto (admins e membros), sem repetir ninguém
export function quemEhQuem(meta, sock, idsDoUsuario) {
    const bot = acharParticipante(meta, idsDoBot(sock))
    const eu = acharParticipante(meta, idsDoUsuario)
    const criador = meta.participants.find((p) => p.admin === 'superadmin' || p.isSuperAdmin === true)
        ?? (meta.owner ? acharParticipante(meta, [meta.owner]) : undefined)
    const outros = meta.participants.filter((p) => p !== bot && p !== eu && p !== criador)
    return {
        bot, eu, criador,
        admins: outros.filter(participanteEhAdmin),
        membros: outros.filter((p) => !participanteEhAdmin(p))
    }
}

// Faz `acao` ('promote' | 'demote' | 'remove') em `jids`, de LOTE em LOTE.
// aoAvancar(feitos, total) é chamado depois de cada lote (pra mostrar o progresso).
// Devolve { feitos, falhas, parou } — parou = 'sem_admin' se o bot perdeu o admin no meio.
export async function emLotes(sock, jidGrupo, jids, acao, { aoAvancar } = {}) {
    let feitos = 0
    let falhas = 0
    for (let i = 0; i < jids.length; i += LOTE) {
        if (i > 0) await dormir(pausaEntreLotes())
        esquecerGrupo(jidGrupo)
        const meta = await metadados(sock, jidGrupo).catch(() => null)
        if (!meta || !botEhAdmin(sock, meta)) return { feitos, falhas: falhas + jids.length - i, parou: 'sem_admin' }
        const lote = jids.slice(i, i + LOTE)
        try {
            const res = await sock.groupParticipantsUpdate(jidGrupo, lote, acao)
            const ok = Array.isArray(res) ? res.filter((r) => String(r.status) === '200').length : lote.length
            feitos += ok
            falhas += lote.length - ok
        } catch {
            falhas += lote.length
        }
        await aoAvancar?.(feitos, jids.length)
    }
    esquecerGrupo(jidGrupo)
    return { feitos, falhas, parou: null }
}

// ---- confirmação: a ação perigosa só roda com o código que o bot mandou (vale 60s, só pra quem pediu) ----
const VALE = 60_000
const pendentes = new Map() // "grupo:usuario:acao" -> { codigo, expira }

export function pedirCodigo(grupo, usuario, acao) {
    const codigo = randomBytes(2).toString('hex').toUpperCase()
    pendentes.set(`${grupo}:${usuario}:${acao}`, { codigo, expira: Date.now() + VALE })
    return codigo
}

// true se o código bate e não venceu (e já gasta o código)
export function conferirCodigo(grupo, usuario, acao, codigo) {
    const chave = `${grupo}:${usuario}:${acao}`
    const p = pendentes.get(chave)
    if (!p || p.expira < Date.now() || String(codigo ?? '').toUpperCase() !== p.codigo) return false
    pendentes.delete(chave)
    return true
}

export const limparCodigos = () => pendentes.clear()

// Texto curto do resultado de uma ação em lote
export function resumoDoLote({ feitos, falhas, parou }, verbo) {
    const partes = [`✅ ${feitos} ${verbo}`]
    if (falhas) partes.push(`⚠️ ${falhas} não deu`)
    if (parou === 'sem_admin') partes.push('🛑 Parei: perdi o admin do grupo')
    return partes.join(' · ')
}

// Pede confirmação (devolve false e manda a pergunta com o botão) ou, se `codigoDado` bate, devolve true.
// comando: o texto que confirma, sem o código (ex.: "!promover todos")
export async function confirmou(ctx, acao, codigoDado, { pergunta, comando }) {
    if (conferirCodigo(ctx.jid, ctx.usuarioId, acao, codigoDado)) return true
    const codigo = pedirCodigo(ctx.jid, ctx.usuarioId, acao)
    const aviso = codigoDado ? '❌ Código errado ou vencido. Aqui vai outro.\n\n' : ''
    await ctx.responderComBotoes(`${aviso}${pergunta}\n\nPra confirmar, toque no botão ou mande *${comando} ${codigo}* (vale 1 minuto).`,
        [{ id: `${comando} ${codigo}`, texto: '✅ Confirmar' }])
    return false
}

// O número (só dígitos, com DDI) de um participante ou pedido de entrada; null quando só tem LID
export function numeroDe(p) {
    const jid = [p.phoneNumber, p.phone_number, p.id, p.jid].find((j) => typeof j === 'string' && j.endsWith('@s.whatsapp.net'))
    return jid ? jid.split('@')[0].split(':')[0] : null
}

// "+1", "1", "55" -> "1", "55" (ou null se não for um DDI)
export function lerDdi(texto) {
    const d = String(texto ?? '').replace(/^\+/, '')
    return /^\d{1,4}$/.test(d) ? d : null
}
