import { lembretesVencidos, apagarLembrete, configsVencidas, apagarConfigGrupo } from './banco.js'
import { esquecerGrupo } from './grupo.js'
import { textoMencao } from './grupo.js'

let sockAtual
let timer

// Checa a cada 15s se algum lembrete venceu (e se algum grupo fechado com "!fechar 30m" já pode reabrir). Como o bot reconecta criando um socket novo,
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
        await reabrirGrupos()
    }, 15_000)
    timer.unref?.()
}

// Grupos fechados por um tempo (!fechar 30m): a hora de reabrir fica no banco, então vale mesmo se o bot reiniciar
export async function reabrirGrupos(sock = sockAtual) {
    for (const { grupo, valor } of configsVencidas('reabrir_em')) {
        try {
            await sock.groupSettingUpdate(grupo, 'not_announcement')
            apagarConfigGrupo(grupo, 'reabrir_em')
            esquecerGrupo(grupo)
            await sock.sendMessage(grupo, { text: '🔓 Acabou o tempo: grupo *aberto* de novo. Todo mundo pode falar.' })
        } catch {
            // sem conexão ou sem admin: tenta no próximo ciclo; depois de 1 dia desiste
            if (Date.now() - Number(valor) > 24 * 3600 * 1000) apagarConfigGrupo(grupo, 'reabrir_em')
        }
    }
}
