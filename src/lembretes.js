import { lembretesVencidos, apagarLembrete, reivindicarLembrete, adiarLembrete } from './banco.js'
import { textoMencao } from './grupo.js'
import { entregarPaginas, relogio } from './fila.js'

let sockAtual
let timer

export const entregarLembretes = (sock, { timeoutMs } = {}) => entregarPaginas(lembretesVencidos, {
    timeoutMs,
    reivindicar: (l, agora, ate) => reivindicarLembrete(l.id, agora, ate),
    adiar: (l, quando) => adiarLembrete(l.id, quando),
    nome: 'lembrete',
    venceuEm: (l) => l.quando,
    concluir: (l) => apagarLembrete(l.id),
    entregar(l) {
        const ehGrupo = l.jid.endsWith('@g.us')
        return sock.sendMessage(l.jid, {
            text: `⏰ *LEMBRETE* ${ehGrupo ? textoMencao(l.mencao) : ''}\n\n${l.texto}`.replace('  ', ' '),
            mentions: ehGrupo ? [l.mencao] : []
        }, { messageId: l.envio_id })
    }
})

// Como o bot reconecta criando um socket novo, guardamos só o mais recente e mantemos um único relógio.
export function iniciarLembretes(sock) {
    sockAtual = sock
    timer ??= relogio(() => entregarLembretes(sockAtual))
}
