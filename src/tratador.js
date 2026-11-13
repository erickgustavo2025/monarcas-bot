import { config, categorias } from './config.js'
import { idDoRemetente, idsDoRemetente } from './identidade.js'
import { formatarTempo, sortear } from './util.js'
import { localizarMidia, baixarMidia } from './midia.js'
import { desembrulhar } from './mensagem.js'
import { metadados, ehAdmin, botEhAdmin, idsDoBot, acharParticipante, jidsMencionados, resolverAlvos, textoMencao, esquecerGrupo } from './grupo.js'
import { obterUsuario, ganharXp, lerConfigGrupo, adicionarAviso, limparAvisos } from './banco.js'

const LIMITE_AVISOS = 3
const LINK_CONVITE = /chat\.whatsapp\.com\/[A-Za-z0-9]{10,}/i
const LINK_QUALQUER = /(https?:\/\/|www\.)\S+|chat\.whatsapp\.com\/\S+/i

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

    function criarCtx(m, texto) {
        const jid = m.key.remoteJid
        const remetente = m.key.participant || jid
        const chave = `${jid}:${remetente}`
        const ehGrupo = jid.endsWith('@g.us')
        const enviar = (conteudo, opcoes) => sock.sendMessage(jid, typeof conteudo === 'string' ? { text: conteudo } : conteudo, opcoes)

        const ctx = {
            sock, m, jid, remetente, ehGrupo, texto, registro, categorias, config, baixar,
            usuarioId: idDoRemetente(m),
            idsDoUsuario: idsDoRemetente(m),
            nome: m.pushName || 'Visitante',
            args: [],
            enviar,
            responder: (conteudo) => enviar(conteudo, { quoted: m }),
            reagir: (emoji) => sock.sendMessage(jid, { react: { text: emoji, key: m.key } }),
            localizarMidia: (tipos) => localizarMidia(m, tipos),
            esperarNumeroDoMenu: () => esperandoMenu.set(chave, Date.now() + config.tempoRespostaMenu),
            pararDeEsperarMenu: () => esperandoMenu.delete(chave),
            textoMencao,
            // ---- grupo ----
            grupo: () => (ehGrupo ? metadados(sock, jid) : undefined),
            esquecerGrupo: () => esquecerGrupo(jid),
            souAdmin: async () => ehGrupo && ehAdmin(await metadados(sock, jid), ctx.idsDoUsuario),
            // membros do grupo, sem contar o próprio bot (pra sorteios e brincadeiras)
            membros: async () => {
                const meta = await metadados(sock, jid)
                const eu = acharParticipante(meta, idsDoBot(sock))
                return meta.participants.filter((p) => p !== eu)
            },
            alvos: async () => resolverAlvos(ehGrupo ? await metadados(sock, jid) : undefined, jidsMencionados(m))
        }
        return ctx
    }

    // Anti-link: apaga convite de outro grupo (ou qualquer link, no modo "tudo") e dá aviso.
    async function moderarLinks(ctx) {
        if (!ctx.ehGrupo) return false
        const modo = lerConfigGrupo(ctx.jid, 'antilink')
        if (!modo) return false
        const regex = modo === 'tudo' ? LINK_QUALQUER : LINK_CONVITE
        if (!regex.test(ctx.texto)) return false

        const meta = await ctx.grupo()
        if (ehAdmin(meta, ctx.idsDoUsuario) || !botEhAdmin(sock, meta)) return false

        await sock.sendMessage(ctx.jid, { delete: ctx.m.key })
        const total = adicionarAviso(ctx.jid, ctx.usuarioId)
        const quem = ctx.m.key.participant || ctx.remetente
        if (total >= LIMITE_AVISOS) {
            limparAvisos(ctx.jid, ctx.usuarioId)
            await sock.groupParticipantsUpdate(ctx.jid, [quem], 'remove')
            esquecerGrupo(ctx.jid)
            await ctx.enviar({ text: `🚫 ${textoMencao(quem)} levou ${LIMITE_AVISOS} avisos por link e foi removido.`, mentions: [quem] })
        } else {
            await ctx.enviar({ text: `⚠️ ${textoMencao(quem)}, links não são permitidos aqui. Aviso *${total}/${LIMITE_AVISOS}*.`, mentions: [quem] })
        }
        return true
    }

    // Confere as exigências do comando. Retorna a mensagem de recusa, ou undefined se pode seguir.
    async function checarPermissoes(cmd, ctx) {
        if ((cmd.soGrupo || cmd.soAdmin || cmd.botAdmin) && !ctx.ehGrupo) return 'Esse comando só funciona em grupo.'
        if (!cmd.soAdmin && !cmd.botAdmin) return
        const meta = await ctx.grupo()
        if (cmd.soAdmin && !ehAdmin(meta, ctx.idsDoUsuario)) return '🚫 Esse comando é só pra *admins* do grupo.'
        if (cmd.botAdmin && !botEhAdmin(sock, meta)) return '🤖 Preciso ser *admin* do grupo pra fazer isso. Me promove aí!'
    }

    async function tratar(m) {
        if (m.key.fromMe || !m.message) return
        m.message = desembrulhar(m.message)

        let texto = extrairTexto(m.message).trim()
        if (!texto) return

        const ctx = criarCtx(m, texto)
        const chave = `${ctx.jid}:${ctx.remetente}`

        if (await moderarLinks(ctx)) return

        // Resposta por número ("2") logo depois de abrir o menu
        if (/^\d{1,2}$/.test(texto) && (esperandoMenu.get(chave) ?? 0) > Date.now()) {
            texto = `${config.prefixo}menu ${texto}`
        }

        // Mensagem sem prefixo: jogos em andamento podem querer ler (forca, quiz, jogo da velha...)
        const prefixo = config.prefixos.find((p) => texto.startsWith(p))
        if (!prefixo) {
            for (const cmd of registro.lista) {
                if (cmd.escutar && await cmd.escutar(ctx)) return
            }
            return
        }

        const [nomeComando, ...args] = texto.slice(prefixo.length).split(/\s+/)
        const cmd = registro.comandos.get(nomeComando.toLowerCase())
        if (!cmd) return
        ctx.args = args

        const recusa = await checarPermissoes(cmd, ctx)
        if (recusa) return ctx.responder(recusa)

        const chaveCooldown = `${cmd.nome}:${ctx.usuarioId}`
        const liberaEm = cooldowns.get(chaveCooldown) ?? 0
        if (liberaEm > Date.now()) {
            const falta = Math.ceil((liberaEm - Date.now()) / 1000)
            return ctx.responder(`⏳ Calma! Espera mais ${formatarTempo(falta)} pra usar *${config.prefixo}${cmd.nome}* de novo.`)
        }
        if (cmd.cooldown) cooldowns.set(chaveCooldown, Date.now() + cmd.cooldown * 1000)

        try {
            await cmd.executar(ctx)
        } catch (erro) {
            console.error(`Erro no comando ${cmd.nome}:`, erro)
            await ctx.responder('❌ Deu ruim aqui. Tenta de novo daqui a pouco.')
            return
        }

        // Usar o bot dá XP
        obterUsuario(ctx.usuarioId, ctx.nome)
        const { subiu, nivel } = ganharXp(ctx.usuarioId, sortear(3, 8))
        if (subiu) await ctx.enviar(`🆙 *${ctx.nome}* subiu pro *nível ${nivel}*! 🎉`)
    }

    // usado nos testes automáticos
    tratar.limparCooldowns = () => cooldowns.clear()
    return tratar
}
