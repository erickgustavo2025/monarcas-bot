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
        { message: m.message, key: m.key },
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
    return downloadMediaMessage(alvo.mensagem, 'buffer', {}, { logger, reuploadRequest: sock.updateMediaMessage })
}
