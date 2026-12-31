import { config, categorias } from './config.js'
import { idDoRemetente, idsDoRemetente } from './identidade.js'
import { formatarTempo, sortear } from './util.js'
import { localizarMidia, baixarMidia } from './midia.js'
import { desembrulhar } from './mensagem.js'
import { metadados, ehAdmin, botEhAdmin, idsDoBot, acharParticipante, jidsMencionados, resolverAlvos, textoMencao, recarregarGrupo } from './grupo.js'
import { obterUsuario, ganharXp, lerConfigGrupo, adicionarAviso, limparAvisos, registrarAtividade, esperaDe, salvarEspera } from './banco.js'
import { lerLista, semAcento } from './listas.js'
import { progredir } from './missoes.js'
import { registrarMensagem } from './conversa.js'
import { talvezSeIntrometer } from './ia.js'
import { podeUsarIa, sairDaIa, capturarEstadoConsentimento, grupoPermiteAutorIa, observarIdentidadeIa } from './privacidade-ia.js'
import { checarConquistas } from './conquistas.js'
import { textoDaResposta, criarEnvios } from './interativo.js'
import { sugerirComandos, podeSugerir } from './sugestoes.js'
import { criarLimiteComandos } from './limite-comandos.js'
import { criarFilaEnvios } from './fila-envios.js'
import { turnoParaToque } from './turnos.js'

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
export function criarTratador(sock, registro, { baixar = (alvo) => baixarMidia(sock, alvo), limiteComandos = criarLimiteComandos(), filaEnvios = criarFilaEnvios({prazoTransporteMs: 15_000}) } = {}) {
    // ids das mensagens que o próprio bot mandou: nunca viram comando (evita o bot responder a si mesmo em loop)
    const enviadasPeloBot = new Set()
    // mensagens mandadas por fora do sendMessage (botões: interativo.js) também entram aqui
    sock.lembrarEnviada = (id) => {
        enviadasPeloBot.add(id)
        if (enviadasPeloBot.size > 500) enviadasPeloBot.delete(enviadasPeloBot.values().next().value)
    }
    const transporte = new AbortController()
    sock.ev?.on('connection.update', ({connection}) => {
        if (connection === 'close') transporte.abort(new Error('Connection Closed'))
    })
    for (const metodo of ['sendMessage', 'relayMessage']) {
        if (typeof sock[metodo] !== 'function') continue
        const enviarOriginal = sock[metodo].bind(sock)
        sock[metodo] = async (jid, conteudo, opcoes) => {
            const { prioritario = false, permitido, ...resto } = opcoes ?? {}
            const resultado = await filaEnvios(jid, () => {
                // Consentimento pode mudar enquanto uma resposta aguarda na
                // fila. Revogue antes de tocar o transporte, não só ao enfileirar.
                if (typeof permitido === 'function' && !permitido()) return undefined
                return enviarOriginal(jid, conteudo, opcoes ? resto : undefined)
            }, { prioritario, signal:transporte.signal })
            const id = resultado?.key?.id
            if (id) sock.lembrarEnviada(id)
            return resultado
        }
    }
    const cooldowns = new Map() // "comando:usuario" -> timestamp de liberação
    const emExecucao = new Set() // protege a tentativa antes da confirmação do efeito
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
            responder: (conteudo, permitido) => enviar(conteudo, { quoted: m, permitido }),
            // responde que não deu (faltou item, alvo, moeda...) e não gasta a espera do comando
            recusar: (conteudo) => { ctx.semEspera = true; return enviar(conteudo, { quoted: m }) },
            // Comandos com espera confirmam o efeito antes de um envio que pode falhar.
            confirmarEfeito: () => { ctx.efeitoCumprido = true },
            // botões e listas (ver interativo.js): responderComBotoes, enviarComBotoes, responderComLista...
            ...criarEnvios(sock, jid, m),
            recusarComBotoes: (texto, botoes) => { ctx.semEspera = true; return ctx.responderComBotoes(texto, botoes) },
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

    // A chegada (antes da fila de entrada) consome o crédito. O tratador
    // também chama esta função, para rodar isoladamente e validar menu numérico.
    const admissoes = new WeakMap()
    const estadosIa = new WeakMap()
    const avisosSaida = criarLimiteComandos({capacidade:1})
    const ultimoToque = new WeakMap()
    function admitir(m, textoFinal) {
        const anterior = admissoes.get(m)
        if (anterior) return anterior
        if (!m.message || !m.key?.remoteJid) return { permitido:false }
        if (m.key.fromMe && (enviadasPeloBot.has(m.key.id) || Date.now() / 1000 - Number(m.messageTimestamp ?? 0) > 60)) {
            return { permitido:false }
        }
        const mensagem = desembrulhar(m.message)
        const texto = textoFinal ?? extrairTexto(mensagem).trim()
        const prefixo = config.prefixos.find(p => texto.startsWith(p))
        const ids = m.key.fromMe ? idsDoBot(sock) : idsDoRemetente(m)
        const usuario = ids.find(id => id.endsWith('@lid')) ?? ids[0]
        if (!usuario) return { permitido:false }

        observarIdentidadeIa(ids)
        const palavra = prefixo ? texto.slice(prefixo.length).trim().toLowerCase() : ''
        const chat = m.key.remoteJid
        const comando = registro.comandos.get(palavra.split(/\s+/)[0])
        // Somente o envelope autenticado do remetente identifica o titular. Não
        // processar a retirada na fila de entrada nem depois de rate-limit/moderação.
        if (comando?.nome==='ia' && /^(sair|optout)$/.test(palavra.split(/\s+/)[1]??'')) {
            sairDaIa({idsDoUsuario:ids})
            const adm={permitido:false}
            admissoes.set(m,adm)
            if(grupoPermiteAutorIa(chat,ids)&&avisosSaida.tentar(usuario).permitido) {
                adm.aviso=sock.sendMessage(chat,{text:'✅ Consentimento retirado. Memórias e contexto individuais apagados da base ativa. A retirada não apaga cópias de recuperação anteriores.'},{prioritario:true,permitido:()=>grupoPermiteAutorIa(chat,ids)}).catch(()=>{})
            }
            return adm
        }
        // Inclusive texto sem prefixo e pedidos de consentimento: não reutilizar
        // uma mensagem antiga quando a pessoa retirar ou renovar o aceite na espera.
        if(!estadosIa.has(m))estadosIa.set(m,capturarEstadoConsentimento(ids))
        const silenciado = !m.key.fromMe && chat.endsWith('@g.us') && lerLista(chat, 'silenciados').includes(usuario)
        const desligado = chat.endsWith('@g.us') && lerConfigGrupo(chat, 'bot_off') === '1' && comando?.nome !== 'bot'
        if (silenciado || desligado) {
            // Sem crédito, aviso ou execução. Ainda entra na fila para manter
            // atividade e moderação (inclusive apagar mensagem silenciada).
            // A decisão de ignorar vale também se o estado mudar na fila.
            const adm = { permitido:true, ignorarComando:true }
            admissoes.set(m, adm)
            return adm
        }
        if (!prefixo) return { permitido:true }
        // Somente o botão da vez que o jogador recebeu (não um comando digitado).
        const toque = textoDaResposta(mensagem) === texto
            ? turnoParaToque(usuario, m.key.remoteJid, palavra) : null
        if (toque) {
            const repetido = ultimoToque.get(toque.sessao) === toque.turno
            ultimoToque.set(toque.sessao, toque.turno)
            const adm = { permitido: !repetido, toque, usuario, palavra }
            admissoes.set(m, adm)
            return adm
        }

        const adm = limiteComandos.tentar(usuario)
        if (adm.avisar) {
            adm.aviso = sock.sendMessage(m.key.remoteJid, { text:'⏳ Aguarde 3 segundos entre comandos. Outros excessos serão ignorados.' }).catch(() => {})
        }
        admissoes.set(m, adm)
        return adm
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
        const chegada = admitir(m)
        if (!chegada.permitido) { await chegada.aviso; return }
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
        ctx.estadoIaAtual=estadosIa.get(m)
        const chave = `${ctx.jid}:${ctx.remetente}`

        if (!proprio && await moderar(ctx)) return
        if (chegada.ignorarComando) return
        if (ctx.ehGrupo) {
            const prefixoAtual = config.prefixos.find(p => texto.startsWith(p))
            const nomeAtual = prefixoAtual ? texto.slice(prefixoAtual.length).trim().split(/\s+/)[0].toLowerCase() : ''
            if ((!proprio && lerLista(ctx.jid, 'silenciados').includes(ctx.usuarioId)) ||
                (lerConfigGrupo(ctx.jid, 'bot_off') === '1' && registro.comandos.get(nomeAtual)?.nome !== 'bot')) return
        }

        // guarda as mensagens normais (sem comandos) pra IA conseguir ler a conversa
        if (!config.prefixos.some((p) => texto.startsWith(p)) && podeUsarIa(ctx)) {
            registrarMensagem(ctx.jid,ctx.nome,texto,'',ctx.idsDoUsuario)
        }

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

        const adm = admitir(m, texto)
        if (!adm.permitido || adm.ignorarComando) { await adm.aviso; return }
        if (adm.toque) {
            const atual = turnoParaToque(adm.usuario, ctx.jid, adm.palavra)
            // O turno pode ter acabado enquanto o toque estava na fila.
            if (!atual || atual.sessao !== adm.toque.sessao || atual.turno !== adm.toque.turno) return
        }
        const corpo = texto.slice(prefixo.length).trimStart()
        if (!corpo) return
        const [nomeComando, ...args] = corpo.split(/\s+/)
        const cmd = registro.comandos.get(nomeComando.toLowerCase())
        if (!cmd) {
            if (ctx.ehGrupo && lerConfigGrupo(ctx.jid, 'bot_off') === '1') return
            if (!podeSugerir(ctx.usuarioId)) return
            const sugestoes = sugerirComandos(registro, nomeComando)
            const p = config.prefixo
            return ctx.responder(sugestoes.length
                ? `🤔 Você quis dizer ${sugestoes.map(n => '*' + p + n + '*').join(', ')}? Veja como usar com *${p}ajuda*.`
                : `🤔 Comando não encontrado. Veja as opções com *${p}menu*.`)
        }
        ctx.texto = prefixo + corpo // comandos que leem o texto bruto também aceitam ! comando
        ctx.args = args

        if (ctx.ehGrupo && cmd.nome !== 'bot' && lerConfigGrupo(ctx.jid, 'bot_off') === '1') return

        const recusa = await checarPermissoes(cmd, ctx)
        if (recusa) return ctx.responder(recusa)

        const chaveCooldown = `${cmd.nome}:${ctx.usuarioId}`
        // Esperas longas (>= 1 minuto) sobrevivem à reconexão e ao reinício.
        const persistente = cmd.cooldown >= 60
        const liberaEm = Math.max(cooldowns.get(chaveCooldown) ?? 0,
            persistente ? esperaDe(ctx.usuarioId, cmd.nome) : 0)
        if (liberaEm > Date.now()) {
            const falta = Math.ceil((liberaEm - Date.now()) / 1000)
            return ctx.responder(`⏳ Calma! Espera mais ${formatarTempo(falta)} pra usar *${config.prefixo}${cmd.nome}* de novo.`)
        }
        if (cmd.cooldown && emExecucao.has(chaveCooldown)) {
            return ctx.responder(`⏳ Calma! Espera mais um pouco para *${config.prefixo}${cmd.nome}* terminar.`)
        }
        // Confirma imediatamente após o efeito, antes de qualquer envio que possa falhar.
        ctx.confirmarEfeito = () => {
            if (ctx.efeitoCumprido) return
            ctx.efeitoCumprido = true
            if (cmd.cooldown) {
                const ate = Date.now() + cmd.cooldown * 1000
                cooldowns.set(chaveCooldown, ate)
                if (persistente) salvarEspera(ctx.usuarioId, cmd.nome, ate)
            }
        }
        if (cmd.cooldown) emExecucao.add(chaveCooldown)

        const inicio = Date.now()
        try {
            if (['ia','imagine'].includes(cmd.nome) && !ctx.estadoIaAtual()) return
            await cmd.executar(ctx)
            if (cmd.cooldown && !ctx.semEspera && !ctx.efeitoCumprido) ctx.confirmarEfeito()
            const gasto = Date.now() - inicio
            if (gasto > 3000) console.warn(`[lento] comando ${cmd.nome} levou ${(gasto / 1000).toFixed(1)}s`)
        } catch (erro) {
            // Erro antes do efeito: libera a tentativa. Se já pagou/cobrou, não permite repetir.
            if (!ctx.efeitoCumprido) ctx.semEspera = true
            console.error(`Erro no comando ${cmd.nome}:`, erro)
            await ctx.responder('❌ Deu ruim aqui. Tenta de novo daqui a pouco.')
            return
        } finally {
            emExecucao.delete(chaveCooldown)
            if (ctx.semEspera && !ctx.efeitoCumprido) cooldowns.delete(chaveCooldown)
        }

        // Uma recusa sem efeito não gera XP nem recompensa, mesmo se repetida.
        if (ctx.semEspera && !ctx.efeitoCumprido) return

        // Usar o bot dá XP
        obterUsuario(ctx.usuarioId, ctx.nome)
        const { subiu, nivel } = ganharXp(ctx.usuarioId, sortear(3, 8))
        if (subiu) await ctx.enviar(`🆙 *${ctx.nome}* subiu pro *nível ${nivel}*! 🎉`)
        try {
            for (const msg of checarConquistas(ctx.usuarioId)) await ctx.enviar(msg)
        } catch (erro) { console.error('Erro nas conquistas:', erro) }
    }

    // usado nos testes automáticos
    tratar.limparCooldowns = () => cooldowns.clear()
    tratar.limparLimites = () => limiteComandos.limpar()
    tratar.admitir = admitir
    return tratar
}
