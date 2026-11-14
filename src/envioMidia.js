// O caminho completo de um download pedido no chat: reservar vaga -> info -> baixar -> enviar.
// Usado pelos comandos de download (!ytmp4, !play...) e pela escolha de resultados de busca (!yts, !ytm, !scs).
import { buscarInfo, baixarMidia, mensagemDeErro, reservarVaga, liberarVaga, formatarDuracao } from './baixar.js'
import { ehDono } from './dono.js'

const limparTitulo = (t) => String(t).replace(/[\n\r*_`~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)
const mb = (b) => `${(b / 1024 / 1024).toFixed(1)} MB`

// url já validada por quem chama. tipo: 'audio' | 'video'. Retorna true se enviou.
export async function baixarEEnviar(ctx, url, tipo, rotulo = 'download') {
    const bloqueio = reservarVaga(ctx.usuarioId, ehDono(ctx))
    if (bloqueio) { await ctx.responder(bloqueio); return false }
    ctx.reagir('⏳').catch(() => {})
    try {
        const info = await buscarInfo(url)
        const midia = await baixarMidia(url, tipo, info)
        const legenda = `${tipo === 'audio' ? '🎵' : '🎬'} *${limparTitulo(info.titulo)}*\n⏱️ ${formatarDuracao(info.duracao)}${info.canal ? ` · ${limparTitulo(info.canal)}` : ''} · ${mb(midia.bytes)}`
        if (tipo === 'audio') {
            await ctx.responder({ audio: midia.buffer, mimetype: 'audio/mpeg', fileName: `${limparTitulo(info.titulo)}.mp3` })
            await ctx.responder(legenda)
        } else if (midia.bytes <= 16 * 1024 * 1024) {
            await ctx.responder({ video: midia.buffer, mimetype: 'video/mp4', caption: legenda })
        } else {
            // vídeo grande: o WhatsApp aceita melhor como documento
            await ctx.responder({ document: midia.buffer, mimetype: 'video/mp4', fileName: `${limparTitulo(info.titulo)}.mp4`, caption: legenda })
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
