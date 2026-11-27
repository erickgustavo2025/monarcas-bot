// Figurinha com som (o WhatsApp lançou em nov/2026). O Baileys rc14 não conhece esse formato, então a mensagem
// é montada à mão. Estrutura (observada por quem já recebeu/enviou essas figurinhas):
//   Message.134 (wrapper) > 1 Message > 26 StickerMessage > 24 (varint, sempre 0) e 26 AudioMessage (Ogg/Opus)
// O campo 134 e o 26 da figurinha não existem no protobuf instalado, então trocamos o proto.Message.encode por uma
// versão que acrescenta esses bytes SÓ nas mensagens que a gente marcou (as demais saem idênticas).
import { proto, prepareWAMessageMedia, generateWAMessageFromContent } from '@whiskeysockets/baileys'

const pendentes = new Map() // hex(fileEncSha256 da figurinha) -> bytes do AudioMessage
let instalado = false

const hex = (b) => Buffer.from(b).toString('hex')

function varint(n) {
    const bytes = []
    while (n > 127) { bytes.push((n & 127) | 128); n >>>= 7 }
    bytes.push(n)
    return Buffer.from(bytes)
}
const campo = (numero, conteudo) => Buffer.concat([varint((numero << 3) | 2), varint(conteudo.length), conteudo]) // campo com tamanho (bytes/mensagem)

// Bytes que faltam: a figurinha completa (com o áudio dentro) embrulhada no campo 134
export function montarBytesDoSom(stickerMessage, audioBytes) {
    const figurinha = Buffer.concat([
        proto.Message.StickerMessage.encode(stickerMessage).finish(),
        varint((24 << 3) | 0), varint(0),
        campo(26, audioBytes)
    ])
    return campo(1, campo(26, figurinha)) // 134 { 1 { 26 { figurinha } } } (o 134 é gravado por quem chama)
}

export function instalarPatch() {
    if (instalado) return
    instalado = true
    const original = proto.Message.encode
    proto.Message.encode = function (message, writer) {
        const figurinha = message?.stickerMessage
        const audio = figurinha?.fileEncSha256 ? pendentes.get(hex(figurinha.fileEncSha256)) : undefined
        if (!audio) return original.call(this, message, writer)
        const w = original.call(this, { ...message, stickerMessage: null }, writer)
        return w.uint32((134 << 3) | 2).bytes(montarBytesDoSom(figurinha, audio))
    }
}

// Sobe a figurinha e o áudio e manda como figurinha com som.
export async function enviarFigurinhaComSom(sock, jid, { webp, ogg, quoted }) {
    instalarPatch()
    const opcoes = { upload: sock.waUploadToServer }
    const audio = (await prepareWAMessageMedia({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: false }, opcoes)).audioMessage
    const figurinha = (await prepareWAMessageMedia({ sticker: webp }, opcoes)).stickerMessage
    const chave = hex(figurinha.fileEncSha256)
    pendentes.set(chave, Buffer.from(proto.Message.AudioMessage.encode(audio).finish()))
    try {
        const msg = generateWAMessageFromContent(jid, { stickerMessage: figurinha }, { userJid: sock.user.id, quoted })
        await sock.relayMessage(jid, msg.message, { messageId: msg.key.id })
        return msg
    } finally {
        pendentes.delete(chave)
    }
}
