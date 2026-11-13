import { paraAudioDeVoz } from '../../ffmpeg.js'
import { LIMITE_MIDIA } from '../../midia.js'

export default {
    nome: 'tovoz',
    apelidos: ['toptt', 'paravoz'],
    descricao: 'Transforma um áudio/vídeo em áudio de voz (aquele de gravar, com ondinha). Responde com !tovoz',
    cooldown: 8,

    async executar(ctx) {
        const alvo = ctx.localizarMidia(['audioMessage', 'videoMessage'])
        if (!alvo) return ctx.responder(`🎙️ Responde um áudio ou vídeo com *${ctx.config.prefixo}tovoz*.`)
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA) return ctx.responder('📦 Arquivo grande demais (máx. 10 MB).')

        await ctx.reagir('⏳')
        try {
            const ogg = await paraAudioDeVoz(await ctx.baixar(alvo))
            await ctx.responder({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true })
        } catch (erro) {
            if (/does not contain any stream/.test(erro.message)) return ctx.responder('🔇 Esse vídeo não tem áudio.')
            throw erro
        }
    }
}
