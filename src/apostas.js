// Recuperação apenas após reinício. Avisos gravados com o estorno têm entrega independente.
import { devolverApostas, avisosEstornoPendentes, reivindicarAvisoEstorno, adiarAvisoEstorno, apagarAvisoEstorno, lerConfigGrupo } from './banco.js'
import { textoMencao } from './grupo.js'
import { formatarMoedas } from './util.js'
import { entregarPaginas, relogio } from './fila.js'

let devolvidas = false, socketAtual, timer
export function iniciarAvisosEstorno(sock) {
    socketAtual = sock
    timer ??= relogio(() => entregarAvisosEstorno(socketAtual))
}

function entregarAvisosEstorno(sock) {
    return entregarPaginas(avisosEstornoPendentes, {
        nome: 'estorno',
        venceuEm: a => a.criado,
        reivindicar: (a,agora,ate) => reivindicarAvisoEstorno(a.id,agora,ate),
        adiar: (a,quando) => adiarAvisoEstorno(a.id,quando),
        concluir: a => apagarAvisoEstorno(a.id),
        entregar(a) {
            const permitido = () => Date.now() < a.criado + 24*3600*1000 && lerConfigGrupo(a.chat,'bot_off')!=='1'
            if (!permitido()) return
            const itens = JSON.parse(a.itens)
            const linhas = itens.map(v => `• ${textoMencao(v.mencao)}: ${formatarMoedas(v.valor)} (${v.jogo})`)
            return sock.sendMessage(a.chat, {
                text: `🔄 Reiniciei no meio de uma partida, então ela foi cancelada. Apostas devolvidas:\n\n${linhas.join('\n')}`,
                mentions: [...new Set(itens.map(v=>v.mencao))]
            }, { messageId:a.id, permitido })
        }
    })
}

export async function devolverPendentes(sock) {
    // Não estornar partidas iniciadas neste processo numa simples reconexão.
    let n = 0
    if (!devolvidas) { n=devolverApostas().length; devolvidas=true }
    // Reconectar tenta apenas o aviso pendente; jamais credita o valor outra vez.
    await entregarAvisosEstorno(sock)
    return n
}
