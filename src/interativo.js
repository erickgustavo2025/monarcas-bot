// Botões no WhatsApp (Baileys 7.2+). O que os testes no celular mostraram (dez/2026, conta comercial):
// - respostas rápidas e botões de link/copiar APARECEM, desde que a mensagem vá com o nó <biz> "native_flow"
//   de nome "mixed" (v 9). Com o nó que o Baileys põe sozinho (nome "quick_reply"), as respostas rápidas somem;
// - listas (listMessage ou single_select) NÃO aparecem em nenhum formato testado. Por isso uma "lista" aqui vira
//   respostas rápidas, em páginas de até 9 opções + o botão "Mais" (que é o comando !mais).
// Regras:
// - o texto da mensagem sempre explica também o jeito digitado (o comando continua funcionando);
// - o id de cada botão é o próprio texto que a pessoa digitaria ("!pedir", "!menu 3", "A"...). Quando alguém toca,
//   o tratador lê esse id como se a pessoa tivesse digitado (ver textoDaResposta);
// - se o WhatsApp recusar a mensagem, ou se os botões estiverem desligados no grupo (!botoes off), vai só o texto.
import { randomBytes } from 'node:crypto'
import { getInteractiveResponse, generateWAMessage } from '@whiskeysockets/baileys'
import pino from 'pino'
import { lerConfigGrupo } from './banco.js'
import { config } from './config.js'

const MAX_BOTOES = 10 // respostas rápidas por mensagem (limite do WhatsApp)
const POR_PAGINA = 9 // numa lista longa: 9 opções + "Mais"
const MAX_LINKS = 3 // botões de link/copiar por mensagem
const MAX_CARTOES = 10 // cartões num carrossel
const PAGINAS_VALEM = 30 * 60_000
const BIZ = { tag: 'biz', attrs: {}, content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }] }
const silencioso = pino({ level: 'silent' })

const corta = (t, n) => {
    const s = String(t ?? '').replace(/\s+/g, ' ').trim()
    return s.length > n ? `${s.slice(0, n - 1)}…` : s
}

// Botões ligados neste chat? (no privado, sempre)
export const botoesLigados = (jid) => !jid?.endsWith('@g.us') || lerConfigGrupo(jid, 'botoes_off') !== '1'

// O texto que a pessoa "digitou" ao tocar num botão (ou '' se não for resposta interativa)
export function textoDaResposta(message) {
    try {
        return getInteractiveResponse(message)?.id?.trim() || ''
    } catch {
        return ''
    }
}

// ---- montagem do conteúdo ----

// botoes: [{ id, texto }] (respostas rápidas, até 10)
// imagem (opcional): buffer ou { url } que vai em cima dos botões
export function conteudoComBotoes(texto, botoes, { rodape, mencoes, imagem, titulo } = {}) {
    if (!botoes?.length) return null
    return {
        interactive: {
            ...(imagem ? { header: { image: imagem, ...(titulo ? { title: corta(titulo, 60) } : {}) } } : {}),
            body: texto,
            ...(rodape ? { footer: rodape } : {}),
            nativeFlow: {
                buttons: botoes.slice(0, MAX_BOTOES).map((b) => ({ type: 'quick_reply', id: b.id, text: corta(b.texto, 24) }))
            }
        },
        ...(mencoes?.length ? { mentions: mencoes } : {})
    }
}

// links: [{ texto, url } | { texto, copiar }] (até 3; não mandam resposta, só abrem o link ou copiam o texto)
export function conteudoComLinks(texto, links, { rodape, mencoes } = {}) {
    if (!links?.length) return null
    return {
        interactive: {
            body: texto,
            ...(rodape ? { footer: rodape } : {}),
            nativeFlow: {
                buttons: links.slice(0, MAX_LINKS).map((l) => l.copiar !== undefined
                    ? { type: 'cta_copy', text: corta(l.texto, 24), code: String(l.copiar) }
                    : { type: 'cta_url', text: corta(l.texto, 24), url: l.url })
            }
        },
        ...(mencoes?.length ? { mentions: mencoes } : {})
    }
}

// ---- listas viram botões em páginas ----

// páginas guardadas pro botão "Mais": token -> { opcoes, titulo, criada }
const paginas = new Map()

function guardarPaginas(opcoes, titulo) {
    if (paginas.size > 300) paginas.delete(paginas.keys().next().value)
    const token = randomBytes(3).toString('hex')
    paginas.set(token, { opcoes, titulo, criada: Date.now() })
    return token
}

// As opções da página `pagina` (começa em 0), com o botão "Mais" se ainda tiver mais
function botoesDaPagina(opcoes, pagina, token) {
    const total = Math.ceil(opcoes.length / POR_PAGINA)
    const daqui = opcoes.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)
    if (pagina + 1 < total) daqui.push({ id: `${config.prefixo}mais ${token} ${pagina + 2}`, texto: `➡️ Mais (${pagina + 2}/${total})` })
    return daqui
}

// secoes: [{ titulo, linhas: [{ id, titulo, descricao? }] }] -> botões (com páginas se passar de 10)
export function conteudoComLista(texto, { titulo, secoes, rodape, mencoes } = {}) {
    const opcoes = secoes.flatMap((s) => s.linhas).map((l) => ({ id: l.id, texto: l.titulo }))
    if (!opcoes.length) return null
    if (opcoes.length <= MAX_BOTOES) return conteudoComBotoes(texto, opcoes, { rodape, mencoes })
    const token = guardarPaginas(opcoes, titulo ?? corta(texto.split('\n').find((l) => l.trim()) ?? 'Opções', 60))
    return conteudoComBotoes(texto, botoesDaPagina(opcoes, 0, token), { rodape, mencoes })
}

// Usado pelo !mais: a página pedida de uma lista longa (ou null se ela expirou)
export function conteudoDaPagina(token, numero) {
    const p = paginas.get(token)
    if (!p || Date.now() - p.criada > PAGINAS_VALEM) { paginas.delete(token); return null }
    const total = Math.ceil(p.opcoes.length / POR_PAGINA)
    const pagina = Math.min(Math.max(1, Number(numero) || 2), total) - 1
    const texto = `${p.titulo}\n_Página ${pagina + 1} de ${total}_`
    return { texto, conteudo: conteudoComBotoes(texto, botoesDaPagina(p.opcoes, pagina, token)) }
}

// ---- carrossel ----

// Um botão de cartão: { id, texto } (resposta rápida), { url, texto } (link) ou { copiar, texto }
const botaoDeCartao = (b) => b.url ? { type: 'cta_url', text: corta(b.texto, 24), url: b.url }
    : b.copiar !== undefined ? { type: 'cta_copy', text: corta(b.texto, 24), code: String(b.copiar) }
        : { type: 'quick_reply', id: b.id, text: corta(b.texto, 24) }

// cartoes: [{ imagem, titulo, texto, rodape, botoes }] (até 10; cada cartão precisa de imagem)
export function conteudoCarrossel(texto, cartoes, { mencoes } = {}) {
    const validos = (cartoes ?? []).filter((c) => c.imagem && c.botoes?.length).slice(0, MAX_CARTOES)
    if (!validos.length) return null
    return {
        interactive: {
            body: texto,
            carousel: {
                cards: validos.map((c) => ({
                    header: { image: c.imagem, ...(c.titulo ? { title: corta(c.titulo, 60) } : {}) },
                    ...(c.texto ? { body: c.texto } : {}),
                    ...(c.rodape ? { footer: c.rodape } : {}),
                    buttons: c.botoes.slice(0, 3).map(botaoDeCartao)
                }))
            }
        },
        ...(mencoes?.length ? { mentions: mencoes } : {})
    }
}

// Texto de reserva do carrossel: os cartões numerados, cada um com o comando do 1º botão
export function textoDoCarrossel(texto, cartoes) {
    const linhas = (cartoes ?? []).map((c, i) => {
        const cmd = c.botoes?.find((b) => b.id)?.id
        return `*${i + 1}.* ${c.titulo ?? ''}${c.texto ? ` — ${c.texto.replace(/\n+/g, ' · ')}` : ''}${cmd ? `\n   ↳ *${cmd}*` : ''}`
    })
    return [texto, '', ...linhas].join('\n')
}

// ---- envio (com o texto puro de reserva) ----

const textoPuro = (texto, mencoes) => ({ text: texto, ...(mencoes?.length ? { mentions: mencoes } : {}) })

// Monta a mensagem como o sendMessage faria, mas manda com o nó <biz> "mixed" (o que faz os botões aparecerem)
// Edição: `editar` = chave da mensagem original. A edição também precisa do nó, senão o celular pede pra atualizar.
async function enviarComBiz(sock, jid, conteudo, opcoes, editar) {
    const msg = await generateWAMessage(jid, editar ? { ...conteudo, edit: editar } : conteudo, { userJid: sock.user.id, upload: sock.waUploadToServer, logger: silencioso, quoted: opcoes?.quoted })
    await sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: [BIZ], ...(editar ? { additionalAttributes: { edit: '1' } } : {}) })
    sock.lembrarEnviada?.(msg.key.id)
    return msg
}

export async function enviarInterativo(sock, jid, conteudo, { texto, mencoes, opcoes } = {}) {
    if (!conteudo || !botoesLigados(jid)) return sock.sendMessage(jid, textoPuro(texto, mencoes), opcoes)
    try {
        return await enviarComBiz(sock, jid, conteudo, opcoes)
    } catch (erro) {
        console.warn('[botões] o WhatsApp recusou a mensagem com botões; mandando só o texto:', erro.message)
        return sock.sendMessage(jid, textoPuro(texto, mencoes), opcoes)
    }
}

// Edita uma mensagem com botões que o bot mandou. Devolve a chave que vale dali pra frente (a mesma, ou a de uma
// mensagem nova se a edição falhar ou os botões estiverem desligados).
export async function editarInterativo(sock, jid, chave, conteudo, { texto, mencoes } = {}) {
    if (chave && conteudo && botoesLigados(jid)) {
        try {
            await enviarComBiz(sock, jid, conteudo, undefined, chave)
            return chave
        } catch (erro) {
            console.warn('[botões] não consegui editar a mensagem; mandando uma nova:', erro.message)
        }
    } else if (chave && texto) {
        // botões desligados: edita só o texto
        try { await sock.sendMessage(jid, { text: texto, edit: chave, ...(mencoes?.length ? { mentions: mencoes } : {}) }); return chave } catch { /* manda nova abaixo */ }
    }
    const nova = await enviarInterativo(sock, jid, conteudo, { texto, mencoes })
    return nova?.key ?? chave
}

// Funções que o tratador põe no ctx. `quoted` = responder citando a mensagem de quem pediu.
export function criarEnvios(sock, jid, m) {
    const envia = (conteudo, texto, extra, quoted) =>
        enviarInterativo(sock, jid, conteudo, { texto, mencoes: extra?.mencoes, opcoes: quoted ? { quoted: m } : undefined })
    return {
        responderComBotoes: (texto, botoes, extra) => envia(conteudoComBotoes(texto, botoes, extra), texto, extra, true),
        enviarComBotoes: (texto, botoes, extra) => envia(conteudoComBotoes(texto, botoes, extra), texto, extra, false),
        responderComLista: (texto, lista) => envia(conteudoComLista(texto, lista), texto, lista, true),
        enviarComLista: (texto, lista) => envia(conteudoComLista(texto, lista), texto, lista, false),
        responderComLinks: (texto, links, extra) => envia(conteudoComLinks(texto, links, extra), texto, extra, true),
        // página seguinte de uma lista longa (comando !mais)
        // extra.reserva: texto próprio pra quando o carrossel não puder ir (senão, os cartões numerados)
        responderComCarrossel: (texto, cartoes, extra) => envia(conteudoCarrossel(texto, cartoes, extra), extra?.reserva ?? textoDoCarrossel(texto, cartoes), extra, true),
        enviarComCarrossel: (texto, cartoes, extra) => envia(conteudoCarrossel(texto, cartoes, extra), extra?.reserva ?? textoDoCarrossel(texto, cartoes), extra, false),
        // troca o conteúdo de uma mensagem que o bot mandou (chave = o .key que o envio devolveu)
        editarComBotoes: (chave, texto, botoes, extra) => editarInterativo(sock, jid, chave, conteudoComBotoes(texto, botoes, extra), { texto, mencoes: extra?.mencoes }),
        responderPagina: async (token, numero) => {
            const p = conteudoDaPagina(token, numero)
            if (!p) return sock.sendMessage(jid, { text: '⌛ Essa lista expirou. Peça de novo.' }, { quoted: m })
            return enviarInterativo(sock, jid, p.conteudo, { texto: p.texto, opcoes: { quoted: m } })
        }
    }
}
