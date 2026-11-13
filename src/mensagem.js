import { normalizeMessageContent } from '@whiskeysockets/baileys'

// Mensagens de grupos com "mensagens temporárias" (ephemeral) ou de "ver uma vez" chegam embrulhadas.
// Isso tira o embrulho e devolve o conteúdo de verdade.
export const desembrulhar = (message) => normalizeMessageContent(message) ?? message

// O contextInfo (menções, mensagem respondida) fica dentro do tipo da mensagem:
// extendedTextMessage, imageMessage, videoMessage... Procura em qualquer um.
export function contextInfoDe(message) {
    if (!message) return undefined
    for (const conteudo of Object.values(message)) {
        if (conteudo && typeof conteudo === 'object' && conteudo.contextInfo) return conteudo.contextInfo
    }
}
