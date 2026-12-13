// Botões no WhatsApp (Baileys 7.2+). O que os testes no celular mostraram (dez/2026, conta comercial):
// - respostas rápidas e botões de link/copiar APARECEM, desde que a mensagem vá com o nó <biz> "native_flow"
//   de nome "mixed" (v 9). Com o nó que o Baileys põe sozinho (nome "quick_reply"), as respostas rápidas somem;
// - lista (botão single_select que abre a lista) APARECE sem embrulho e com o mesmo nó "mixed" (sozinha ou junto
//   com respostas rápidas).
//   Embrulhada em viewOnce, ou no formato antigo (listMessage), não aparece. Quem vê a resposta de outra pessoa
//   a uma lista recebe o aviso de "atualize o WhatsApp", mas o bot recebe a escolha normalmente;
// - mensagem com botões NÃO pode ser editada (nenhum formato funcionou): só texto comum se edita.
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
const MAX_LINHAS = 30 // linhas numa lista (30 apareceram no celular, teste 8)
const POR_PAGINA = 29 // numa lista longa: 29 linhas + "Mais"
const MAX_LINKS = 3 // botões de link/copiar por mensagem
const MAX_CARTOES = 10 // cartões num carrossel
const PAGINAS_VALEM = 30 * 60_000
const BIZ = { tag: 'biz', attrs: {}, content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }] }
const silencioso = pino({ level: 'silent' })

const corta = (t, n) => {
    const s = String(t ?? '').replace(/\s+/g, ' ').trim()
    return s.length > n ? `${s.slice(0, n - 1)}…` : s
}

// Resumo pra caber na lista sem cortar no meio da frase: a 1ª frase, sem parênteses nem markdown. Se ainda passar
// de `n` letras, termina no último pedaço inteiro (antes de ":", ";", "," ou "—"); só em último caso corta numa
// palavra com "…" (o WhatsApp mostra só umas 2 linhas da descrição)
export function resumir(t, n) {
    let s = String(t ?? '').replace(/[*_~`]/g, '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim()
    s = s.split(/(?<=[.!?])\s/)[0].replace(/[.:;,]+$/, '').trim()
    if (s.length <= n) return s
    const corte = s.slice(0, n)
    const pedaco = Math.max(corte.lastIndexOf(':'), corte.lastIndexOf(';'), corte.lastIndexOf(','), corte.lastIndexOf(' —'))
    if (pedaco >= 20) return corte.slice(0, pedaco).trim()
    const espaco = corte.lastIndexOf(' ', n - 2)
    return `${(espaco > n / 2 ? corte.slice(0, espaco) : corte.slice(0, n - 1)).replace(/[\s.,;:—-]+$/, '')}…`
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

// botoes: [{ id, texto }] (respostas rápidas, até 10). Também aceita { url, texto } e { copiar, texto } no meio.
// imagem (opcional): buffer ou { url } que vai em cima dos botões
export function conteudoComBotoes(texto, botoes, { rodape, mencoes, imagem, titulo } = {}) {
    if (!botoes?.length) return null
    return {
        interactive: {
            ...(imagem ? { header: { image: imagem, ...(titulo ? { title: corta(titulo, 60) } : {}) } } : {}),
            body: texto,
            ...(rodape ? { footer: rodape } : {}),
            nativeFlow: {
                buttons: botoes.slice(0, MAX_BOTOES).map(botaoDeCartao)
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

// ---- listas (um botão que abre a lista; o WhatsApp aceita até 10 linhas) ----

// páginas guardadas pra linha "Mais": token -> { linhas, titulo, botao, criada }
const paginas = new Map()

function guardarPaginas(linhas, titulo, botao) {
    if (paginas.size > 300) paginas.delete(paginas.keys().next().value)
    const token = randomBytes(3).toString('hex')
    paginas.set(token, { linhas, titulo, botao, criada: Date.now() })
    return token
}

// A página `pagina` (começa em 0) de uma lista longa: 9 linhas + a linha "Mais" se ainda tiver mais
function linhasDaPagina(linhas, pagina, token) {
    const total = Math.ceil(linhas.length / POR_PAGINA)
    const daqui = linhas.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)
    if (pagina + 1 < total) daqui.push({ secao: 'Mais', id: `${config.prefixo}mais ${token} ${pagina + 2}`, titulo: `➡️ Mais (${pagina + 2}/${total})`, descricao: 'Mostra o resto da lista' })
    return daqui
}

// linhas soltas ({ secao, id, titulo, descricao }) -> o botão single_select, com as seções na ordem em que aparecem
function botaoDeLista(botao, linhas) {
    const secoes = []
    for (const l of linhas) {
        const nome = resumir(l.secao ?? 'Opções', 24)
        if (secoes.at(-1)?.title !== nome) secoes.push({ title: nome, rows: [] })
        secoes.at(-1).rows.push({ id: l.id, title: resumir(l.titulo, 24), ...(l.descricao ? { description: resumir(l.descricao, 72) } : {}) })
    }
    return { type: 'single_select', title: corta(botao ?? '📂 Ver opções', 20), sections: secoes }
}

// imagem (opcional): buffer ou { url } que vai em cima da lista
const listaInterativa = (texto, botao, linhas, { rodape, mencoes, imagem } = {}) => ({
    interactive: {
        ...(imagem ? { header: { image: imagem } } : {}),
        body: texto, ...(rodape ? { footer: rodape } : {}), nativeFlow: { buttons: [botaoDeLista(botao, linhas)] }
    },
    ...(mencoes?.length ? { mentions: mencoes } : {})
})

// secoes: [{ titulo, linhas: [{ id, titulo, descricao? }] }] -> uma lista (com páginas se passar de 10 linhas)
export function conteudoComLista(texto, { titulo, secoes, rodape, mencoes, botao, imagem } = {}) {
    const linhas = (secoes ?? []).flatMap((s) => s.linhas.map((l) => ({ ...l, secao: s.titulo })))
    if (!linhas.length) return null
    if (linhas.length <= MAX_LINHAS) return listaInterativa(texto, botao, linhas, { rodape, mencoes, imagem })
    const token = guardarPaginas(linhas, titulo ?? corta(texto.split('\n').find((l) => l.trim()) ?? 'Opções', 60), botao)
    return listaInterativa(texto, botao, linhasDaPagina(linhas, 0, token), { rodape, mencoes, imagem })
}

// Usado pelo !mais: a página pedida de uma lista longa (ou null se ela expirou)
export function conteudoDaPagina(token, numero) {
    const p = paginas.get(token)
    if (!p || Date.now() - p.criada > PAGINAS_VALEM) { paginas.delete(token); return null }
    const total = Math.ceil(p.linhas.length / POR_PAGINA)
    const pagina = Math.min(Math.max(1, Number(numero) || 2), total) - 1
    const texto = `${p.titulo}\n_Página ${pagina + 1} de ${total}_`
    return { texto, conteudo: listaInterativa(texto, p.botao, linhasDaPagina(p.linhas, pagina, token)) }
}

// ---- carrossel ----

// Um botão: { id, texto } (resposta rápida), { url, texto } (link) ou { copiar, texto }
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
async function enviarComBiz(sock, jid, conteudo, opcoes) {
    const msg = await generateWAMessage(jid, conteudo, { userJid: sock.user.id, upload: sock.waUploadToServer, logger: silencioso, quoted: opcoes?.quoted })
    await sock.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: [BIZ] })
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

// Edita uma mensagem de TEXTO que o bot mandou (mensagem com botões não dá pra editar: o celular mostra
// "atualize o WhatsApp" e a original fica igual). Devolve a chave que vale dali pra frente.
export async function editarTexto(sock, jid, chave, texto, { mencoes } = {}) {
    const conteudo = { text: texto, ...(mencoes?.length ? { mentions: mencoes } : {}) }
    if (chave) {
        try { await sock.sendMessage(jid, { ...conteudo, edit: chave }); return chave } catch (erro) { console.warn('[edição] não consegui editar; mandando uma nova:', erro.message) }
    }
    return (await sock.sendMessage(jid, conteudo))?.key ?? chave
}

// Funções que o tratador põe no ctx. `quoted` = responder citando a mensagem de quem pediu.
export function criarEnvios(sock, jid, m) {
    const envia = (conteudo, texto, extra, quoted) =>
        enviarInterativo(sock, jid, conteudo, { texto, mencoes: extra?.mencoes, opcoes: quoted ? { quoted: m } : undefined })
    return {
        responderComBotoes: (texto, botoes, extra) => envia(conteudoComBotoes(texto, botoes, extra), texto, extra, true),
        enviarComBotoes: (texto, botoes, extra) => envia(conteudoComBotoes(texto, botoes, extra), texto, extra, false),
        // lista.reserva: texto próprio pra quando a lista não puder ir (botões desligados ou o WhatsApp recusou)
        responderComLista: (texto, lista) => envia(conteudoComLista(texto, lista), lista?.reserva ?? texto, lista, true),
        enviarComLista: (texto, lista) => envia(conteudoComLista(texto, lista), lista?.reserva ?? texto, lista, false),
        responderComLinks: (texto, links, extra) => envia(conteudoComLinks(texto, links, extra), texto, extra, true),
        // página seguinte de uma lista longa (comando !mais)
        // extra.reserva: texto próprio pra quando o carrossel não puder ir (senão, os cartões numerados)
        responderComCarrossel: (texto, cartoes, extra) => envia(conteudoCarrossel(texto, cartoes, extra), extra?.reserva ?? textoDoCarrossel(texto, cartoes), extra, true),
        enviarComCarrossel: (texto, cartoes, extra) => envia(conteudoCarrossel(texto, cartoes, extra), extra?.reserva ?? textoDoCarrossel(texto, cartoes), extra, false),
        // troca o texto de uma mensagem de texto que o bot mandou (chave = o .key que o envio devolveu)
        editarTexto: (chave, texto, extra) => editarTexto(sock, jid, chave, texto, extra),
        responderPagina: async (token, numero) => {
            const p = conteudoDaPagina(token, numero)
            if (!p) return sock.sendMessage(jid, { text: '⌛ Essa lista expirou. Peça de novo.' }, { quoted: m })
            return enviarInterativo(sock, jid, p.conteudo, { texto: p.texto, opcoes: { quoted: m } })
        }
    }
}
