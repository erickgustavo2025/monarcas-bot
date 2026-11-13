import { paraMp3 } from '../../ffmpeg.js'
import { LIMITE_MIDIA } from '../../midia.js'

export default {
    nome: 'tomp3',
    apelidos: ['mp3', 'extrairaudio'],
    descricao: 'Transforma um vídeo ou áudio em MP3. Responde o vídeo/áudio com !tomp3',
    cooldown: 8,

    async executar(ctx) {
        const alvo = ctx.localizarMidia(['videoMessage', 'audioMessage'])
        if (!alvo) return ctx.responder(`🎵 Responde um vídeo ou áudio com *${ctx.config.prefixo}tomp3* (ou manda o vídeo com essa legenda).`)
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA) return ctx.responder('📦 Arquivo grande demais (máx. 10 MB).')

        await ctx.reagir('⏳')
        try {
            const mp3 = await paraMp3(await ctx.baixar(alvo))
            await ctx.responder({ audio: mp3, mimetype: 'audio/mpeg', ptt: false })
        } catch (erro) {
            if (/does not contain any stream/.test(erro.message)) return ctx.responder('🔇 Esse vídeo não tem áudio.')
            throw erro
        }
    }
}
