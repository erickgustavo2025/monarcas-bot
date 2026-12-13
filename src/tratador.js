import { config, categorias } from './config.js'
import { idDoRemetente, idsDoRemetente } from './identidade.js'
import { formatarTempo, sortear } from './util.js'
import { localizarMidia, baixarMidia } from './midia.js'
import { desembrulhar } from './mensagem.js'
import { metadados, ehAdmin, botEhAdmin, idsDoBot, acharParticipante, jidsMencionados, resolverAlvos, textoMencao, recarregarGrupo } from './grupo.js'
import { obterUsuario, ganharXp, lerConfigGrupo, adicionarAviso, limparAvisos, registrarAtividade } from './banco.js'
import { lerLista, semAcento } from './listas.js'
import { progredir } from './missoes.js'
import { registrarMensagem, lembrarNome } from './conversa.js'
import { talvezSeIntrometer, observarGirias, descreverResposta } from './ia.js'
import { checarConquistas } from './conquistas.js'
import { textoDaResposta, criarEnvios } from './interativo.js'
import { comandoParecido } from './sugestao.js'

const LIMITE_AVISOS = 3
const LINK_CONVITE = /chat\.whatsapp\.com\/[A-Za-z0-9]{10,}/i
const LINK_QUALQUER = /(https?:\/\/|www\.)\S+|chat\.whatsapp\.com\/\S+/i

export function extrairTexto(message) {
    return message?.conversation
        || message?.extendedTextMessage?.text
        || message?.imageMessage?.caption
        || message?.videoMessage?.caption
        // toque num botão ou numa linha de lista: vale o id, que é o texto que a pessoa digitaria ("!pedir", "A"...)
        || textoDaResposta(message)
        || ''
}

// `baixar` só é trocado nos testes (pra não depender do WhatsApp)
const XP_A_CADA = 30_000

export function criarTratador(sock, registro, { baixar = (alvo) => baixarMidia(sock, alvo) } = {}) {
    // ids das mensagens que o próprio bot mandou: nunca viram comando (evita o bot responder a si mesmo em loop)
    const enviadasPeloBot = new Set()
    // mensagens mandadas por fora do sendMessage (botões: interativo.js) também entram aqui
    sock.lembrarEnviada = (id) => {
        enviadasPeloBot.add(id)
        if (enviadasPeloBot.size > 500) enviadasPeloBot.delete(enviadasPeloBot.values().next().value)
    }
    if (typeof sock.sendMessage === 'function') {
        const enviarOriginal = sock.sendMessage.bind(sock)
        sock.sendMessage = async (...args) => {
            const resultado = await enviarOriginal(...args)
            const id = resultado?.key?.id
            if (id) {
                enviadasPeloBot.add(id)
                if (enviadasPeloBot.size > 500) enviadasPeloBot.delete(enviadasPeloBot.values().next().value)
            }
            return resultado
        }
    }
    const cooldowns = new Map() // "comando:usuario" -> timestamp de liberação
    const ultimoXp = new Map() // usuario -> quando ganhou XP por usar o bot pela última vez
    const ultimaSugestao = new Map() // usuario -> quando recebeu o último "você quis dizer"

    // Comando que não existe: se for quase igual a um nosso, pergunta "você quis dizer?" (no máximo 1x por minuto por pessoa)
    async function sugerir(ctx, nome, args) {
        if (ctx.ehGrupo && lerConfigGrupo(ctx.jid, 'bot_off') === '1') return
        const parecido = comandoParecido(nome, registro.comandos)
        if (!parecido || Date.now() - (ultimaSugestao.get(ctx.usuarioId) ?? 0) < 60_000) return
        ultimaSugestao.set(ctx.usuarioId, Date.now())
        const certo = `${config.prefixo}${parecido.nome}${args.length ? ' ' + args.join(' ') : ''}`
        await ctx.responderComBotoes(`🤔 Não conheço *${config.prefixo}${nome}*. Você quis dizer *${certo}*?`, [{ id: certo, texto: `✅ ${config.prefixo}${parecido.nome}` }])
    }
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
            // botões e listas (ver interativo.js): responderComBotoes, enviarComBotoes, responderComLista...
            ...criarEnvios(sock, jid, m),
            reagir: (emoji) => sock.sendMessage(jid, { react: { text: emoji, key: m.key } }),
            localizarMidia: (tipos) => localizarMidia(m, tipos),
            esperarNumeroDoMenu: () => esperandoMenu.set(chave, Date.now() + config.tempoRespostaMenu),
            pararDeEsperarMenu: () => esperandoMenu.delete(chave),
            textoMencao,
            // ---- grupo ----
            grupo: () => (ehGrupo ? metadados(sock, jid) : undefined),
            esquecerGrupo: () => recarregarGrupo(sock, jid),
            // missões diárias: os comandos chamam quando o jogador cumpre algo de verdade
            progredir: async (tipo, qtd = 1) => { for (const msg of progredir(ctx.usuarioId, tipo, qtd)) await enviar(msg) },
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

    // ---- moderação automática (só age se o bot for admin e quem falou não for admin) ----
    const mensagensRecentes = new Map() // "chat:usuario" -> timestamps (anti-flood)
    const ultimoAvisoFlood = new Map()

    async function punir(ctx, motivo, { aviso = true } = {}) {
        await sock.sendMessage(ctx.jid, { delete: ctx.m.key })
        if (!aviso) return
        const total = adicionarAviso(ctx.jid, ctx.usuarioId)
        const quem = ctx.m.key.participant || ctx.remetente
        if (total >= LIMITE_AVISOS) {
            limparAvisos(ctx.jid, ctx.usuarioId)
            await sock.groupParticipantsUpdate(ctx.jid, [quem], 'remove')
            recarregarGrupo(sock, ctx.jid)
            await ctx.enviar({ text: `🚫 ${textoMencao(quem)} levou ${LIMITE_AVISOS} avisos (${motivo}) e foi removido.`, mentions: [quem] })
        } else {
            await ctx.enviar({ text: `⚠️ ${textoMencao(quem)}, ${motivo}. Aviso *${total}/${LIMITE_AVISOS}*.`, mentions: [quem] })
        }
    }

    // Retorna true se a mensagem foi tratada (apagada) e não deve ser processada como comando.
    async function moderar(ctx) {
        if (!ctx.ehGrupo) return false
        const modoLink = lerConfigGrupo(ctx.jid, 'antilink')
        const antiflood = lerConfigGrupo(ctx.jid, 'antiflood') === '1'
        const palavras = lerLista(ctx.jid, 'palavras')
        const silenciados = lerLista(ctx.jid, 'silenciados')
        if (!modoLink && !antiflood && !palavras.length && !silenciados.length) return false

        // 1) descobre se tem violação (sem consultar o grupo ainda)
        let violacao
        if (silenciados.includes(ctx.usuarioId)) violacao = { motivo: 'silenciado', aviso: false }
        else if (modoLink && (modoLink === 'tudo' ? LINK_QUALQUER : LINK_CONVITE).test(ctx.texto)) violacao = { motivo: 'links não são permitidos aqui' }
        else if (palavras.length) {
            const texto = semAcento(ctx.texto)
            const achada = palavras.find((p) => new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(texto))
            if (achada) violacao = { motivo: 'essa palavra é proibida no grupo' }
        }
        if (!violacao && antiflood) {
            const chave = `${ctx.jid}:${ctx.usuarioId}`
            const agora = Date.now()
            const marcas = (mensagensRecentes.get(chave) ?? []).filter((t) => agora - t < 8000)
            marcas.push(agora)
            mensagensRecentes.set(chave, marcas)
            if (marcas.length > 6) {
                mensagensRecentes.delete(chave)
                violacao = { motivo: 'calma, sem flood (mensagens demais em pouco tempo)' }
            }
        }
        if (!violacao) return false

        // 2) só pune quem não é admin, e só se o bot conseguir apagar
        const meta = await ctx.grupo()
        if (ehAdmin(meta, ctx.idsDoUsuario) || !botEhAdmin(sock, meta)) return false
        if (violacao.motivo.startsWith('calma')) {
            const chave = `${ctx.jid}:${ctx.usuarioId}`
            if (Date.now() - (ultimoAvisoFlood.get(chave) ?? 0) < 60_000) { await sock.sendMessage(ctx.jid, { delete: ctx.m.key }); return true }
            ultimoAvisoFlood.set(chave, Date.now())
        }
        await punir(ctx, violacao.motivo, { aviso: violacao.aviso !== false })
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
        if (!m.message) return
        // Mensagem do próprio número do bot (digitada no celular dele): só vale se for um comando recente
        const proprio = !!m.key.fromMe
        if (proprio) {
            if (enviadasPeloBot.has(m.key.id)) return
            const idadeS = Date.now() / 1000 - Number(m.messageTimestamp ?? 0)
            if (idadeS > 60) return
        }
        m.message = desembrulhar(m.message)

        // quem falou e quando (inclui mídia sem texto): alimenta !sider e !ativos
        if (!proprio && m.key.remoteJid.endsWith('@g.us')) registrarAtividade(m.key.remoteJid, idDoRemetente(m))

        let texto = extrairTexto(m.message).trim()
        if (!texto) return
        if (proprio && !config.prefixos.some((p) => texto.startsWith(p))) return

        const ctx = criarCtx(m, texto)
        if (proprio) {
            // quem "falou" é o próprio bot, não o dono do chat onde a mensagem caiu
            const ids = idsDoBot(sock)
            ctx.idsDoUsuario = ids
            ctx.usuarioId = ids.find((id) => id.endsWith('@lid')) ?? ids[0]
            ctx.remetente = ids[0]
            ctx.nome = sock.user?.name || 'Monarcas Bot'
        }
        const chave = `${ctx.jid}:${ctx.remetente}`
        if (!proprio) lembrarNome(ctx.idsDoUsuario, ctx.nome)

        if (!proprio && await moderar(ctx)) return

        // guarda as mensagens normais (sem comandos) pra IA conseguir ler a conversa
        if (!config.prefixos.some((p) => texto.startsWith(p))) { registrarMensagem(ctx.jid, ctx.nome, texto, descreverResposta(ctx)); observarGirias(ctx) }

        // Resposta por número ("2") logo depois de abrir o menu
        if (/^\d{1,2}$/.test(texto) && (esperandoMenu.get(chave) ?? 0) > Date.now()) {
            texto = `${config.prefixo}menu ${texto}`
        }

        // Mensagem sem prefixo: jogos em andamento podem querer ler (forca, quiz, jogo da velha...)
        const prefixo = config.prefixos.find((p) => texto.startsWith(p))
        if (!prefixo) {
            if (ctx.ehGrupo && lerConfigGrupo(ctx.jid, 'bot_off') === '1') return
            for (const cmd of registro.lista) {
                if (cmd.escutar && await cmd.escutar(ctx)) return
            }
            // ninguém tratou a mensagem: às vezes a IA dá um pitaco
            await talvezSeIntrometer(ctx)
            return
        }

        const [nomeComando, ...args] = texto.slice(prefixo.length).split(/\s+/)
        const cmd = registro.comandos.get(nomeComando.toLowerCase())
        if (!cmd) return sugerir(ctx, nomeComando, args)
        ctx.args = args

        if (ctx.ehGrupo && cmd.nome !== 'bot' && lerConfigGrupo(ctx.jid, 'bot_off') === '1') return

        const recusa = await checarPermissoes(cmd, ctx)
        if (recusa) return ctx.responder(recusa)

        // espera curta (até 10s, anti-spam): só barra o MESMO comando com as mesmas palavras. Assim, abrir um carrossel
        // (!batalhar) e logo tocar num botão dele (!batalhar facil) passa: o botão só pode ser tocado uma vez.
        const antiSpam = cmd.cooldown && cmd.cooldown <= 10
        const chaveCooldown = antiSpam ? `${cmd.nome} ${args.join(' ').toLowerCase()}:${ctx.usuarioId}` : `${cmd.nome}:${ctx.usuarioId}`
        const liberaEm = cooldowns.get(chaveCooldown) ?? 0
        if (liberaEm > Date.now()) {
            const falta = Math.ceil((liberaEm - Date.now()) / 1000)
            // toque duplo num botão: ignora calado em vez de encher o chat com "espera 1s"
            if (falta <= 3) return
            return ctx.responder(`⏳ Calma! Espera mais ${formatarTempo(falta)} pra usar *${config.prefixo}${cmd.nome}* de novo.`)
        }
        if (cmd.cooldown) cooldowns.set(chaveCooldown, Date.now() + cmd.cooldown * 1000)

        const inicio = Date.now()
        try {
            await cmd.executar(ctx)
            const gasto = Date.now() - inicio
            if (gasto > 3000) console.warn(`[lento] comando ${cmd.nome} levou ${(gasto / 1000).toFixed(1)}s`)
        } catch (erro) {
            console.error(`Erro no comando ${cmd.nome}:`, erro)
            await ctx.responder('❌ Deu ruim aqui. Tenta de novo daqui a pouco.')
            return
        }

        // Usar o bot dá XP, no máximo uma vez a cada 30s por pessoa (senão dá pra subir de nível mandando !ping sem parar,
        // e o "subiu de nível" aparecia até depois de uma mensagem de "Use: ...")
        obterUsuario(ctx.usuarioId, ctx.nome)
        if (Date.now() - (ultimoXp.get(ctx.usuarioId) ?? 0) >= XP_A_CADA) {
            ultimoXp.set(ctx.usuarioId, Date.now())
            const { subiu, nivel } = ganharXp(ctx.usuarioId, sortear(3, 8))
            if (subiu) await ctx.enviar(`🆙 *${ctx.nome}* subiu pro *nível ${nivel}*! 🎉`)
        }
        try {
            for (const msg of checarConquistas(ctx.usuarioId)) await ctx.enviar(msg)
        } catch (erro) { console.error('Erro nas conquistas:', erro) }
    }

    // usado nos testes automáticos
    tratar.limparCooldowns = () => { cooldowns.clear(); ultimoXp.clear(); ultimaSugestao.clear() }
    return tratar
}
