// Mensagens temporárias comuns continuam utilizáveis. Mídia de visualização
// única permanece protegida, inclusive dentro de citações e envelopes.
export function desembrulhar(message) {
    for (let profundidade=0; profundidade<=8; profundidade++) {
        if (!message || typeof message !== 'object') return {}
        if (message.viewOnceMessage || message.viewOnceMessageV2 || message.viewOnceMessageV2Extension ||
            message.imageMessage?.viewOnce || message.videoMessage?.viewOnce || message.audioMessage?.viewOnce ||
            message.documentWithCaptionMessage || message.editedMessage || message.associatedChildMessage ||
            message.groupStatusMessage || message.groupStatusMessageV2 || message.groupStatusMentionMessage ||
            message.pollCreationOptionImageMessage || message.audioStickerMessage) return {}
        if (message.ephemeralMessage) {message=message.ephemeralMessage.message;continue}
        return message
    }
    return {}
}

// Preserva menções/identificadores de contexto, mas nunca entrega conteúdo
// protegido de uma mensagem citada a outro módulo.
export function contextInfoDe(message) {
    const normal=desembrulhar(message)
    for (const conteudo of Object.values(normal)) {
        if (!conteudo || typeof conteudo !== 'object' || !conteudo.contextInfo) continue
        const info=conteudo.contextInfo
        if (!info.quotedMessage) return info
        const quoted=desembrulhar(info.quotedMessage)
        if (!Object.keys(quoted).length) {
            const {quotedMessage, ...resto}=info
            return resto
        }
        return {...info,quotedMessage:quoted}
    }
}
