// O caminho completo de um download pedido no chat: reservar vaga -> info -> baixar -> enviar.
// Usado pelos comandos de download (!ytmp4, !play...) e pela escolha de resultados de busca (!yts, !ytm, !scs).
import { buscarInfo, baixarMidia, mensagemDeErro, reservarVaga, liberarVaga, formatarDuracao } from './baixar.js'
import { ehDono } from './dono.js'

const limparTitulo = (t) => String(t).replace(/[\n\r*_`~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)
const mb = (b) => `${(b / 1024 / 1024).toFixed(1)} MB`

// Botão pra baixar o mesmo link no outro formato (áudio <-> vídeo). SoundCloud só tem áudio.
function botaoOutroFormato(ctx, url, tipo) {
    if (/soundcloud\.com/i.test(url)) return []
    const p = ctx.config.prefixo
    return tipo === 'audio' ? [{ id: `${p}baixar ${url}`, texto: '🎬 Baixar o vídeo' }] : [{ id: `${p}baixar audio ${url}`, texto: '🎵 Baixar o áudio' }]
}

// url já validada por quem chama. tipo: 'audio' | 'video'. Retorna true se enviou.
export async function baixarEEnviar(ctx, url, tipo, rotulo = 'download') {
    if (/tiktok\.com\/@[^/]+\/photo\//i.test(url)) { await ctx.responder('🖼️ Esse link é de uma publicação de *fotos* do TikTok, não de um vídeo. Eu só baixo vídeos (por enquanto).'); return false }
    const bloqueio = reservarVaga(ctx.usuarioId, ehDono(ctx))
    if (bloqueio) { await ctx.responder(bloqueio); return false }
    ctx.reagir('⏳').catch(() => {})
    // uma mensagem de andamento que vai sendo editada: procurando -> baixando -> enviando -> pronto (ou erro)
    const original = { url, texto: '🔗 Abrir original' }
    const icone = tipo === 'audio' ? '🎵' : '🎬'
    let andamento = (await ctx.responderComBotoes(`🔎 Procurando ${tipo === 'audio' ? 'o áudio' : 'o vídeo'}…`, [original]).catch(() => null))?.key
    const mostrar = async (texto, botoes = [original]) => {
        if (andamento) andamento = await ctx.editarComBotoes(andamento, texto, botoes).catch(() => andamento)
    }
    try {
        const info = await buscarInfo(url)
        const titulo = limparTitulo(info.titulo)
        await mostrar(`⬇️ Baixando ${icone} *${titulo}*\n⏱️ ${formatarDuracao(info.duracao)}${info.canal ? ` · ${limparTitulo(info.canal)}` : ''}`)
        const midia = await baixarMidia(url, tipo, info)
        const legenda = `${icone} *${titulo}*\n⏱️ ${formatarDuracao(info.duracao)}${info.canal ? ` · ${limparTitulo(info.canal)}` : ''} · ${mb(midia.bytes)}`
        await mostrar(`📤 Enviando ${icone} *${titulo}* (${mb(midia.bytes)})…`)
        if (tipo === 'audio') {
            await ctx.responder({ audio: midia.buffer, mimetype: 'audio/mpeg', fileName: `${titulo}.mp3` })
        } else {
            // sempre como vídeo normal (o baixarMidia já garante que cabe em 16 MB)
            await ctx.responder({ video: midia.buffer, mimetype: 'video/mp4', caption: legenda })
        }
        await mostrar(`✅ ${legenda}`, [original, ...botaoOutroFormato(ctx, url, tipo)])
        return true
    } catch (erro) {
        console.error(`Erro no ${rotulo}:`, erro.tipo ?? '', erro.message)
        if (andamento) await mostrar(mensagemDeErro(erro))
        else await ctx.responder(mensagemDeErro(erro))
        return false
    } finally {
        liberarVaga(ctx.usuarioId)
    }
}
