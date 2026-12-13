// Figurinha com som (o WhatsApp lançou em nov/2026). Estrutura no protobuf:
//   Message.audioStickerMessage (134, embrulho que clientes antigos ignoram) > message > stickerMessage
//   com premium = 0 (campo 24) e audioMessage (campo 26, Ogg/Opus).
// Desde o Baileys 7.2 (protococktail) esses campos existem, então a mensagem é montada pelos campos oficiais.
import { prepareWAMessageMedia, generateWAMessageFromContent } from '@whiskeysockets/baileys'

// Pega a mensagem com a figurinha (já com contextInfo, citação etc.) e embrulha com o áudio dentro.
// O resto da mensagem (messageContextInfo...) fica do lado de fora, como antes.
export function embrulharComSom(message, audioMessage) {
    const { stickerMessage, ...resto } = message
    return { ...resto, audioStickerMessage: { message: { stickerMessage: { ...stickerMessage, premium: 0, audioMessage } } } }
}

// Sobe a figurinha e o áudio e manda como figurinha com som.
export async function enviarFigurinhaComSom(sock, jid, { webp, ogg, quoted }) {
    const opcoes = { upload: sock.waUploadToServer }
    const audio = (await prepareWAMessageMedia({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: false }, opcoes)).audioMessage
    const figurinha = (await prepareWAMessageMedia({ sticker: webp }, opcoes)).stickerMessage
    const msg = generateWAMessageFromContent(jid, { stickerMessage: figurinha }, { userJid: sock.user.id, quoted })
    msg.message = embrulharComSom(msg.message, audio)
    await sock.relayMessage(jid, msg.message, { messageId: msg.key.id })
    return msg
}
