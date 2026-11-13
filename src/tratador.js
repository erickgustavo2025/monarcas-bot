import { config, categorias } from './config.js'
import { idDoRemetente } from './identidade.js'
import { formatarTempo } from './util.js'
import { localizarMidia, baixarMidia } from './midia.js'

function extrairTexto(message) {
    return message?.conversation
        || message?.extendedTextMessage?.text
        || message?.imageMessage?.caption
        || message?.videoMessage?.caption
        || ''
}

// `baixar` só é trocado nos testes (pra não depender do WhatsApp)
export function criarTratador(sock, registro, { baixar = (alvo) => baixarMidia(sock, alvo) } = {}) {
    const cooldowns = new Map() // "comando:usuario" -> timestamp de liberação
    const esperandoMenu = new Map() // "chat:usuario" -> timestamp de expiração

    return async function tratar(m) {
        if (m.key.fromMe || !m.message) return

        const jid = m.key.remoteJid
        const remetente = m.key.participant || jid
        const ehGrupo = jid.endsWith('@g.us')
        let texto = extrairTexto(m.message).trim()
        if (!texto) return

        const chave = `${jid}:${remetente}`

        // Resposta por número ("2") logo depois de abrir o menu
        if (/^\d{1,2}$/.test(texto) && (esperandoMenu.get(chave) ?? 0) > Date.now()) {
            texto = `${config.prefixo}menu ${texto}`
        }

        if (!texto.startsWith(config.prefixo)) return

        const [nomeComando, ...args] = texto.slice(config.prefixo.length).split(/\s+/)
        const cmd = registro.comandos.get(nomeComando.toLowerCase())
        if (!cmd) return

        if (cmd.soGrupo && !ehGrupo) {
            return sock.sendMessage(jid, { text: 'Esse comando só funciona em grupo.' }, { quoted: m })
        }

        const chaveCooldown = `${cmd.nome}:${remetente}`
        const liberaEm = cooldowns.get(chaveCooldown) ?? 0
        if (liberaEm > Date.now()) {
            const falta = Math.ceil((liberaEm - Date.now()) / 1000)
            return sock.sendMessage(jid, { text: `⏳ Calma! Espera mais ${formatarTempo(falta)} pra usar *${config.prefixo}${cmd.nome}* de novo.` }, { quoted: m })
        }
        if (cmd.cooldown) cooldowns.set(chaveCooldown, Date.now() + cmd.cooldown * 1000)

        const ctx = {
            sock,
            m,
            jid,
            remetente,
            usuarioId: idDoRemetente(m),
            ehGrupo,
            nome: m.pushName || 'Visitante',
            args,
            registro,
            categorias,
            config,
            localizarMidia: (tipos) => localizarMidia(m, tipos),
            baixar,
            responder: (conteudo) => sock.sendMessage(jid, typeof conteudo === 'string' ? { text: conteudo } : conteudo, { quoted: m }),
            esperarNumeroDoMenu: () => esperandoMenu.set(chave, Date.now() + config.tempoRespostaMenu),
            pararDeEsperarMenu: () => esperandoMenu.delete(chave)
        }

        try {
            await cmd.executar(ctx)
        } catch (erro) {
            console.error(`Erro no comando ${cmd.nome}:`, erro)
            await ctx.responder('❌ Deu ruim aqui. Tenta de novo daqui a pouco.')
        }
    }
}
