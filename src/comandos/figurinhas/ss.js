import { comMetadados } from '../../figurinha.js'
import { figurinhaAnimadaQueCabe, audioParaFigurinha, depurarFigurinha } from '../../ffmpeg.js'
import { enviarFigurinhaComSom } from '../../somfigurinha.js'
import { LIMITE_MIDIA } from '../../midia.js'

const DURACAO = 6 // segundos de figurinha e de som (o WhatsApp repete o som 3 vezes)
export default {
    nome: 'ss',
    apelidos: ['somfig', 'figsom', 'figurinhacomsom'],
    descricao: 'Vídeo vira figurinha COM SOM (toca o áudio do vídeo quando alguém toca nela). Manda o vídeo com a legenda !ss ou responde um vídeo com !ss. Dá pra escolher o começo: !ss 0:05',
    uso: 'ss [início, ex: 0:05]',
    cooldown: 10,

    async executar(ctx) {
        const p = ctx.config.prefixo
        const alvo = ctx.localizarMidia(['videoMessage'])
        if (!alvo) return ctx.responder(`🔊 Manda um vídeo com a legenda *${p}ss*, ou responde um vídeo com *${p}ss*.\n_Pega até ${DURACAO}s do vídeo, com o som. Pra escolher o começo: *${p}ss 0:05*._`)
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA) return ctx.responder('📦 Esse arquivo é grande demais (máx. 10 MB).')
        const inicio = ctx.args[0] ? lerInicio(ctx.args[0]) : 0
        if (inicio === null) return ctx.responder(`🔊 Não entendi o começo "${ctx.args[0]}". Use algo como *${p}ss 5* ou *${p}ss 0:05*.`)

        ctx.reagir('⏳').catch(() => {})
        const video = await ctx.baixar(alvo)
        const animada = await figurinhaAnimadaQueCabe(video, { duracao: DURACAO, inicio })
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
