// Partidas de blackjack, rinha e PvP ficam só na memória. Se o bot desligou no meio de alguma, a aposta continua
// guardada no banco: ao ligar de novo, ele devolve as moedas e avisa no chat.
import { devolverApostas } from './banco.js'
import { textoMencao } from './grupo.js'
import { formatarMoedas } from './util.js'

let devolvidas = false

// Chamado sempre que conecta. Só a primeira vez depois de ligar vale: nas reconexões as partidas continuam vivas.
export async function devolverPendentes(sock) {
    if (devolvidas) return 0
    // Só aquele que concluiu a transação pode marcar a recuperação; se falhar, a próxima conexão tenta novamente.
    const abertas = devolverApostas()
    devolvidas = true
    const porChat = Map.groupBy(abertas, (a) => a.chat)
    for (const [chat, lista] of porChat) {
        const linhas = lista.map((a) => `• ${textoMencao(a.mencao)}: ${formatarMoedas(a.valor)} (${a.jogo})`)
        try {
            await sock.sendMessage(chat, { text: `🔄 Reiniciei no meio de uma partida, então ela foi cancelada. Apostas devolvidas:\n\n${linhas.join('\n')}`, mentions: [...new Set(lista.map((a) => a.mencao))] })
        } catch (erro) { console.warn('Aposta devolvida, mas não consegui avisar no chat:', erro.message) }
    }
    return abertas.length
}
