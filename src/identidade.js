import { jidNormalizedUser } from '@whiskeysockets/baileys'

export const normalizar = (jid) => (jid ? jidNormalizedUser(jid) : undefined)

// Todos os ids conhecidos de quem mandou a mensagem (LID e/ou número), já sem sufixo de aparelho.
export function idsDoRemetente(m) {
    const grupo=m.key.remoteJid?.endsWith('@g.us')
    // Em grupo, o JID alternativo do chat não identifica o remetente.
    const ids=grupo ? [m.key.participant,m.key.participantAlt] :
        [m.key.participant || m.key.remoteJid,m.key.participantAlt || m.key.remoteJidAlt]
    return ids
        .filter(Boolean)
        .map(normalizar)
}

// ID estável do usuário. No Baileys v7 a mesma pessoa pode chegar como @lid ou como
// número (@s.whatsapp.net). Preferimos sempre o LID, pra não criar duas contas pra mesma pessoa.
// Todo comando que precisa saber "quem é" usa ctx.usuarioId, vindo daqui.
export function idDoRemetente(m) {
    const ids = idsDoRemetente(m)
    return ids.find((jid) => jid.endsWith('@lid')) ?? ids[0]
}
