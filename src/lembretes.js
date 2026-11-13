import { lembretesVencidos, apagarLembrete } from './banco.js'
import { textoMencao } from './grupo.js'

let sockAtual
let timer

// Checa a cada 15s se algum lembrete venceu. Como o bot reconecta criando um socket novo,
// guardamos só o socket mais recente e mantemos um único relógio.
export function iniciarLembretes(sock) {
    sockAtual = sock
    if (timer) return
    timer = setInterval(async () => {
        if (!sockAtual) return
        for (const l of lembretesVencidos()) {
            try {
                const ehGrupo = l.jid.endsWith('@g.us')
                await sockAtual.sendMessage(l.jid, {
                    text: `⏰ *LEMBRETE* ${ehGrupo ? textoMencao(l.mencao) : ''}\n\n${l.texto}`.replace('  ', ' '),
                    mentions: ehGrupo ? [l.mencao] : []
                })
                apagarLembrete(l.id)
            } catch (erro) {
                // sem conexão agora: mantém no banco e tenta de novo no próximo ciclo
                if (Date.now() - l.quando > 24 * 3600 * 1000) apagarLembrete(l.id)
                break
            }
        }
    }, 15_000)
    timer.unref?.()
}
