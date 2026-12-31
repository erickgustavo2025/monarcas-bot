import { imagemParaFigurinha, comMetadados, MODOS } from '../../figurinha.js'
import { figurinhaAnimadaQueCabe, depurarFigurinha } from '../../ffmpeg.js'
import { LIMITE_MIDIA } from '../../midia.js'

async function animada(midia, modo) {
    const r = await figurinhaAnimadaQueCabe(midia, { modo })
    await depurarFigurinha('s', midia, r)
    return r.webp
}

export default {
    nome: 's',
    apelidos: ['sticker', 'figurinha', 'fig'],
    descricao: 'Foto, vídeo ou GIF vira figurinha ACHATADA (esticada pra preencher o quadrado). Manda com a legenda !s ou responde a mídia com !s',
    uso: 's [cortar|inteira]',

    async executar(ctx) {
        const alvo = ctx.localizarMidia(['imageMessage', 'videoMessage'])
        if (!alvo) {
            return ctx.responder(`🖼️ Manda uma foto/vídeo com a legenda *${ctx.config.prefixo}s*, ou responde uma foto/vídeo com *${ctx.config.prefixo}s*.\n\n_Padrão: achatada. Também aceita *cortar* ou *inteira*._`)
        }
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA) {
            return ctx.responder('📦 Esse arquivo é grande demais (máx. 10 MB).')
        }
        if (alvo.tipo === 'videoMessage' && Number(alvo.conteudo.seconds) > 20) {
            return ctx.responder('🎬 Vídeo muito longo pra figurinha (máx. 20s, só os 8 primeiros viram figurinha).')
        }

        const pedido = ctx.args[0]?.toLowerCase()
        const modo = Object.hasOwn(MODOS, pedido ?? '') ? pedido : 'achatar'

        if (alvo.tipo === 'videoMessage') await ctx.reagir('⏳').catch(() => {})
        const midia = await ctx.baixar(alvo)
        const figurinha = alvo.tipo === 'videoMessage'
            ? await animada(midia, modo)
            : await imagemParaFigurinha(midia, { modo })
        await ctx.responder({ sticker: comMetadados(figurinha, ctx.config.pacoteFigurinha, ctx.config.autorFigurinha) })
    }
}
