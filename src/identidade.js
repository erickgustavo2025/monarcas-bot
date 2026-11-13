import { jidNormalizedUser } from '@whiskeysockets/baileys'

// ID estável do usuário. No Baileys v7 a mesma pessoa pode chegar como @lid ou como
// número (@s.whatsapp.net). Preferimos sempre o LID, pra não criar duas contas pra mesma pessoa.
// Todo comando que precisa saber "quem é" usa ctx.usuarioId, vindo daqui.
export function idDoRemetente(m) {
    const candidatos = [m.key.participant || m.key.remoteJid, m.key.participantAlt || m.key.remoteJidAlt]
        .filter(Boolean)
        .map((jid) => jidNormalizedUser(jid))
    return candidatos.find((jid) => jid.endsWith('@lid')) ?? candidatos[0]
}
