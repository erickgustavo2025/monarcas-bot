import { webpAnimadoParaMp4 } from '../../ffmpeg.js'

export default {
    nome: 'tovideo',
    apelidos: ['togif', 'tomp4', 'paravideo'],
    descricao: 'Transforma uma figurinha animada em vídeo (GIF). Responde a figurinha com !tovideo',
    cooldown: 8,

    async executar(ctx) {
        const alvo = ctx.localizarMidia(['stickerMessage'])
        if (!alvo) return ctx.responder(`🎬 Responde uma figurinha animada com *${ctx.config.prefixo}tovideo*.`)
        if (!alvo.conteudo.isAnimated) return ctx.responder(`🖼️ Essa figurinha não é animada. Pra foto use *${ctx.config.prefixo}toimg*.`)

        await ctx.reagir('⏳')
        const mp4 = await webpAnimadoParaMp4(await ctx.baixar(alvo))
        await ctx.responder({ video: mp4, mimetype: 'video/mp4', gifPlayback: true, caption: '🎬 Aqui está!' })
    }
}
