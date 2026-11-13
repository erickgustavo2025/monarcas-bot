import { imagemParaFigurinha } from '../../figurinha.js'
import { LIMITE_MIDIA } from '../../midia.js'

export default {
    nome: 's',
    apelidos: ['sticker', 'figurinha', 'fig'],
    descricao: 'Transforma foto em figurinha. Manda a foto com a legenda !s ou responde uma foto com !s. Use "cortar" pra preencher o quadrado',
    uso: 's [cortar]',
    cooldown: 5,

    async executar(ctx) {
        const alvo = ctx.localizarMidia(['imageMessage', 'videoMessage'])
        if (!alvo) {
            return ctx.responder(`🖼️ Manda uma foto com a legenda *${ctx.config.prefixo}s*, ou responde uma foto com *${ctx.config.prefixo}s*.`)
        }
        if (alvo.tipo === 'videoMessage') {
            return ctx.responder('🎬 Figurinha de vídeo/GIF ainda não tá disponível. Por enquanto só foto!')
        }
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA) {
            return ctx.responder('📦 Essa foto é grande demais (máx. 10 MB).')
        }

        const cortar = ctx.args[0]?.toLowerCase() === 'cortar'
        const imagem = await ctx.baixar(alvo)
        const figurinha = await imagemParaFigurinha(imagem, { cortar })
        await ctx.responder({ sticker: figurinha })
    }
}
