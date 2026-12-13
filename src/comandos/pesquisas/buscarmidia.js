// Buscas com escolha: mostra os resultados num carrossel (capa + botões Áudio/Vídeo/Abrir); também dá pra escolher respondendo o número.
import { buscarNoYoutube, buscarNoSoundcloud, buscarMusica, mensagemDeErro } from '../../baixar.js'
import { baixarEEnviar } from '../../envioMidia.js'
import { contextInfoDe } from '../../mensagem.js'
import { cartaoItem } from '../../cartoes.js'

const NUMEROS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣']
const limpar = (t) => String(t ?? '').replace(/[\n\r*_`~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 75)
const VALIDADE = 10 * 60_000 // a lista vale 10 min (respondendo a ela)
const ATALHO = 2 * 60_000 // e nos 2 primeiros minutos basta mandar o número

const selecoes = new Map() // "chat:pessoa" -> { itens, padrao, ids:Set, criada }
const chaveDe = (ctx) => `${ctx.jid}:${ctx.usuarioId}`

function guardar(ctx, itens, padrao, enviada) {
    if (selecoes.size > 500) selecoes.delete(selecoes.keys().next().value)
    selecoes.set(chaveDe(ctx), { itens, padrao, ids: new Set([enviada?.key?.id].filter(Boolean)), criada: Date.now() })
}

// Capa do resultado: a do YouTube pelo id do vídeo; sem isso (SoundCloud), um cartão desenhado com o título
const idDoYoutube = (url) => String(url ?? '').match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/)?.[1]
async function capaDe(r, emoji) {
    const id = idDoYoutube(r.url)
    if (id) return { url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` }
    return cartaoItem({ emoji, nome: limpar(r.titulo).slice(0, 40), descricao: limpar(r.canal) })
}

// Botões de cada cartão: baixar áudio/vídeo (com o link, então funciona a qualquer hora) e abrir o original
function botoesDoResultado(r, p) {
    const yt = Boolean(idDoYoutube(r.url))
    return [
        { id: `${p}${yt ? 'ytmp3' : 'soundcloud'} ${r.url}`, texto: '🎵 Áudio' },
        ...(yt ? [{ id: `${p}ytmp4 ${r.url}`, texto: '🎬 Vídeo' }] : []),
        { url: r.url, texto: '🔗 Abrir' }
    ]
}

// emoji, título, função de busca, ação padrão do número ('video' | 'audio'), nome do comando
function criarBusca({ nome, apelidos, emoji, titulo, funcao, padrao, quantidade, descricao }) {
    return {
        nome, apelidos, descricao, uso: `${nome} o que procurar`,
        async executar(ctx) {
            const termo = ctx.args.join(' ').trim()
            if (!termo) return ctx.responder(`${emoji} O que procurar? *${ctx.config.prefixo}${nome} nome ${padrao === 'audio' ? 'da música' : 'do vídeo'}*`)
            if (termo.length > 150) return ctx.responder('🔎 Busca grande demais (máx. 150 caracteres).')
            ctx.reagir('🔎').catch(() => {})
            let lista
            try { lista = await funcao(termo, quantidade) } catch (erro) { console.error(`Erro no ${nome}:`, erro.message); return ctx.responder(mensagemDeErro(erro)) }
            if (!lista.length) return ctx.responder(`${emoji} Não achei nada pra "${limpar(termo)}".`)

            ctx.pararDeEsperarMenu()
            const dica = padrao === 'audio'
                ? `👉 *Responda com o número* pra baixar o *áudio* (ex: *2*)\n   ou *v2* pra baixar o *vídeo*`
                : `👉 *Responda com o número* pra baixar o *vídeo* (ex: *2*)\n   ou *a2* pra baixar só o *áudio*`
            const texto = [`${emoji} *${titulo}: ${limpar(termo)}*`, '', ...lista.map((r, i) => `${NUMEROS[i]} *${limpar(r.titulo)}*\n      ⏱️ ${r.duracao ?? '?'} · ${limpar(r.canal)}`), '', dica, '_(a lista vale por 10 min; só quem pesquisou escolhe)_'].join('\n')
            // carrossel: um cartão por resultado, com a capa e os botões; o texto com os números fica de reserva
            const cartoes = await Promise.all(lista.map(async (r, i) => ({
                imagem: await capaDe(r, emoji),
                titulo: `${i + 1}. ${limpar(r.titulo)}`.slice(0, 60),
                texto: `⏱️ ${r.duracao ?? '?'} · ${limpar(r.canal)}`,
                botoes: botoesDoResultado(r, ctx.config.prefixo)
            })))
            const cabecalho = `${emoji} *${titulo}: ${limpar(termo)}*\n\nArraste pro lado e toque em *Áudio* ou *Vídeo*.\n_Também dá pra responder com o número (ex: *2*, *a2*, *v2*)._`
            const enviada = await ctx.responderComCarrossel(cabecalho, cartoes, { reserva: texto })
            guardar(ctx, lista, padrao, enviada)
        }
    }
}

const yts = criarBusca({ nome: 'yts', apelidos: ['ytsearch', 'buscaryt', 'procurar'], emoji: '▶️', titulo: 'YouTube', funcao: buscarNoYoutube, padrao: 'video', quantidade: 8, descricao: 'Pesquisa vídeos no YouTube e você escolhe pelo número: "2" baixa o vídeo, "a2" só o áudio' })

// A escolha: o número (ou a/v + número) respondendo à lista, ou logo depois dela. Serve pras três buscas.
yts.escutar = async (ctx) => {
    const sel = selecoes.get(chaveDe(ctx))
    if (!sel || Date.now() - sel.criada > VALIDADE) return false
    const m = ctx.texto.trim().toLowerCase().match(/^([av])?\s*(\d{1,2})$/)
    if (!m) return false
    const respondeuALista = sel.ids.has(contextInfoDe(ctx.m.message)?.stanzaId)
    if (!respondeuALista && Date.now() - sel.criada > ATALHO) return false
    const indice = Number(m[2]) - 1
    if (indice >= sel.itens.length) { await ctx.responder(`🔢 Escolha um número de 1 a ${sel.itens.length}.`); return true }
    const tipo = m[1] === 'v' ? 'video' : m[1] === 'a' ? 'audio' : sel.padrao
    await baixarEEnviar(ctx, sel.itens[indice].url, tipo, 'busca')
    return true
}

export default yts
export const extras = [
    criarBusca({ nome: 'ytm', apelidos: ['buscarmusica', 'procurarmusica', 'musicas'], emoji: '🎵', titulo: 'Músicas', funcao: buscarMusica, padrao: 'audio', quantidade: 8, descricao: 'Pesquisa MÚSICAS (prioriza a faixa oficial, sem ao vivo/cover) e você escolhe pelo número: "2" baixa o áudio, "v2" o clipe' }),
    criarBusca({ nome: 'scs', apelidos: ['soundcloudsearch', 'buscarsc'], emoji: '🎧', titulo: 'SoundCloud', funcao: buscarNoSoundcloud, padrao: 'audio', quantidade: 6, descricao: 'Pesquisa no SoundCloud e você escolhe pelo número pra baixar o áudio' })
]
