import { comprimirVideo } from '../../ffmpeg.js'
import { LIMITE_MIDIA } from '../../midia.js'

export default {
    nome: 'comprimir',
    apelidos: ['compress', 'diminuir'],
    descricao: 'Diminui o tamanho de um vídeo (480p). Responde o vídeo com !comprimir',
    cooldown: 15,

    async executar(ctx) {
        const alvo = ctx.localizarMidia(['videoMessage'])
        if (!alvo) return ctx.responder(`📉 Responde um vídeo com *${ctx.config.prefixo}comprimir*.`)
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA * 2) return ctx.responder('📦 Vídeo grande demais (máx. 20 MB).')

        await ctx.reagir('⏳')
        const original = await ctx.baixar(alvo)
        const menor = await comprimirVideo(original)
        const pct = Math.max(0, Math.round((1 - menor.length / original.length) * 100))
        await ctx.responder({ video: menor, mimetype: 'video/mp4', caption: `📉 ${(original.length / 1048576).toFixed(1)} MB → ${(menor.length / 1048576).toFixed(1)} MB (${pct}% menor)` })
    }
}
