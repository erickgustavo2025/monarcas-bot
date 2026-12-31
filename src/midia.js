import { downloadMediaMessage } from '@whiskeysockets/baileys'
import pino from 'pino'
import { desembrulhar, contextInfoDe } from './mensagem.js'

const logger = pino({ level: 'silent' })

export const LIMITE_MIDIA = 10 * 1024 * 1024 // 10 MB

// Procura uma mídia dos tipos pedidos na própria mensagem (ex: foto com legenda "!s")
// ou na mensagem que a pessoa respondeu. Retorna { tipo, conteudo, mensagem } ou undefined.
export function localizarMidia(m, tipos) {
    const info = contextInfoDe(m.message)
    const fontes = [
        { message: desembrulhar(m.message), key: m.key },
        info?.quotedMessage && {
            message: desembrulhar(info.quotedMessage),
            key: { remoteJid: m.key.remoteJid, id: info.stanzaId, participant: info.participant }
        }
    ]
    for (const fonte of fontes) {
        for (const tipo of tipos) {
            const conteudo = fonte?.message?.[tipo]
            if (conteudo) return { tipo, conteudo, mensagem: { key: fonte.key, message: fonte.message } }
        }
    }
}

export function baixarMidia(sock, alvo) {
    const message=desembrulhar(alvo?.mensagem?.message)
    const tipo=alvo?.tipo
    if (!['imageMessage','videoMessage','audioMessage','stickerMessage','documentMessage'].includes(tipo) || !message[tipo] || message[tipo]?.viewOnce) throw new Error('Mídia indisponível')
    // O Baileys recebe exclusivamente o tipo normal selecionado; nenhum outro
    // envelope da mensagem é encaminhado para um normalizador externo.
    return downloadMediaMessage({...alvo.mensagem,message:{[tipo]:message[tipo]}}, 'buffer', {}, { logger, reuploadRequest: sock.updateMediaMessage })
}
