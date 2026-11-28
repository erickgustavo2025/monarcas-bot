import { comMetadados } from '../../figurinha.js'
import { figurinhaLongaQueCabe, audioParaFigurinha, depurarFigurinha, sondar } from '../../ffmpeg.js'
import { enviarFigurinhaComSom } from '../../somfigurinha.js'
import { LIMITE_MIDIA } from '../../midia.js'

const DURACAO_MAX = 120 // vídeos acima de 2 min são recusados; até lá a duração vem primeiro (resolução e qualidade cedem, fps fica >= 10)
export default {
    nome: 'ss',
    apelidos: ['somfig', 'figsom', 'figurinhacomsom'],
    descricao: 'Vídeo (até 2 min) vira figurinha COM SOM (toca o áudio do vídeo quando alguém toca nela). Manda o vídeo com a legenda !ss ou responde um vídeo com !ss. Dá pra escolher o começo: !ss 0:05',
    uso: 'ss [início, ex: 0:05]',
    cooldown: 10,

    async executar(ctx) {
        const p = ctx.config.prefixo
        const alvo = ctx.localizarMidia(['videoMessage'])
        if (!alvo) return ctx.responder(`🔊 Manda um vídeo com a legenda *${p}ss*, ou responde um vídeo com *${p}ss*.\n_Pega o vídeo inteiro (até 2 min), com o som. Se for longo, a imagem perde um pouco de nitidez (nunca fica travada); se nem assim couber, usa o começo. Pra escolher o começo: *${p}ss 0:05*._`)
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA * 3) return ctx.responder('📦 Esse arquivo é grande demais (máx. 30 MB).')
        const inicio = ctx.args[0] ? lerInicio(ctx.args[0]) : 0
        if (inicio === null) return ctx.responder(`🔊 Não entendi o começo "${ctx.args[0]}". Use algo como *${p}ss 5* ou *${p}ss 0:05*.`)

        ctx.reagir('⏳').catch(() => {})
        const video = await ctx.baixar(alvo)
        const total = (await sondar(video)).duracao || Number(alvo.conteudo.seconds) || 0
        if (total > DURACAO_MAX) return ctx.responder(`⏱️ Esse vídeo tem ${Math.floor(total / 60)}min${String(Math.round(total % 60)).padStart(2, '0')}s, é grande demais. Mando figurinha com som de vídeo de até 2 minutos.`)
        const duracao = total ? Math.floor(total - inicio) : DURACAO_MAX
        if (duracao < 1) return ctx.responder('🔊 Esse começo passa do fim do vídeo.')
        const animada = await figurinhaLongaQueCabe(video, { duracao, inicio })
        await depurarFigurinha('ss', video, animada)
        const webp = comMetadados(animada.webp, ctx.config.pacoteFigurinha, ctx.config.autorFigurinha)

        let ogg
        try {
            ogg = await audioParaFigurinha(video, { duracao: animada.duracao, inicio }) // o som acompanha a duração que coube
        } catch {
            await ctx.responder({ sticker: webp })
            return ctx.responder('🔇 Esse vídeo não tem áudio nesse trecho, então mandei a figurinha sem som.')
        }

        try {
            await enviarFigurinhaComSom(ctx.sock, ctx.jid, { webp, ogg, quoted: ctx.m })
            ctx.reagir('🔊').catch(() => {})
        } catch (erro) {
            console.error('Erro ao enviar figurinha com som:', erro.message)
            await ctx.responder({ sticker: webp })
            await ctx.responder('⚠️ O WhatsApp não aceitou a versão com som, então mandei a figurinha sem som.')
        }
    }
}
