// O caminho completo de um download pedido no chat: reservar vaga -> info -> baixar -> enviar.
// Usado pelos comandos de download (!ytmp4, !play...) e pela escolha de resultados de busca (!yts, !ytm, !scs).
import { buscarInfo, baixarMidia, mensagemDeErro, reservarVaga, liberarVaga, formatarDuracao } from './baixar.js'
import { ehDono } from './dono.js'

const limparTitulo = (t) => String(t).replace(/[\n\r*_`~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)
const mb = (b) => `${(b / 1024 / 1024).toFixed(1)} MB`

// url já validada por quem chama. tipo: 'audio' | 'video'. Retorna true se enviou.
export async function baixarEEnviar(ctx, url, tipo, rotulo = 'download') {
    if (/tiktok\.com\/@[^/]+\/photo\//i.test(url)) { await ctx.responder('🖼️ Esse link é de uma publicação de *fotos* do TikTok, não de um vídeo. Eu só baixo vídeos (por enquanto).'); return false }
    const bloqueio = reservarVaga(ctx.usuarioId, ehDono(ctx))
    if (bloqueio) { await ctx.responder(bloqueio); return false }
    ctx.reagir('⏳').catch(() => {})
    try {
        const info = await buscarInfo(url)
        const midia = await baixarMidia(url, tipo, info)
        const legenda = `${tipo === 'audio' ? '🎵' : '🎬'} *${limparTitulo(info.titulo)}*\n⏱️ ${formatarDuracao(info.duracao)}${info.canal ? ` · ${limparTitulo(info.canal)}` : ''} · ${mb(midia.bytes)}`
        if (tipo === 'audio') {
            await ctx.responder({ audio: midia.buffer, mimetype: 'audio/mpeg', fileName: `${limparTitulo(info.titulo)}.mp3` })
            await ctx.responderComLinks(legenda, [{ texto: '🔗 Abrir original', url }]) // botão que abre o link (no iPhone pode vir desativado)
        } else {
            // sempre como vídeo normal (o baixarMidia já garante que cabe em 16 MB)
            await ctx.responder({ video: midia.buffer, mimetype: 'video/mp4', caption: legenda })
        }
        return true
    } catch (erro) {
        console.error(`Erro no ${rotulo}:`, erro.tipo ?? '', erro.message)
        await ctx.responder(mensagemDeErro(erro))
        return false
    } finally {
        liberarVaga(ctx.usuarioId)
    }
}
