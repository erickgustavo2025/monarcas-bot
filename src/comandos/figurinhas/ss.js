import { comMetadados } from '../../figurinha.js'
import { videoParaFigurinha, audioParaFigurinha } from '../../ffmpeg.js'
import { enviarFigurinhaComSom } from '../../somfigurinha.js'
import { LIMITE_MIDIA } from '../../midia.js'

const DURACAO = 6 // segundos de figurinha e de som (o WhatsApp repete o som 3 vezes)
const LIMITE_WEBP = 500 * 1024 // acima disso o WhatsApp costuma recusar figurinha animada
const DEGRAUS = [{ qualidade: 45, fps: 15 }, { qualidade: 30, fps: 12 }, { qualidade: 20, fps: 10 }, { qualidade: 12, fps: 8 }]

// "5", "0:05" ou "1:02" -> segundos (ou null)
export function lerInicio(texto) {
    const m = (texto ?? '').match(/^(?:(\d{1,3}):)?(\d{1,2})$/)
    return m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : null
}

// Tenta cada degrau de qualidade até a figurinha caber
export async function figurinhaQueCabe(video, opcoes) {
    let webp
    for (const degrau of DEGRAUS) {
        webp = await videoParaFigurinha(video, { ...opcoes, ...degrau })
        if (webp.length <= LIMITE_WEBP) return webp
    }
    return webp
}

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
        const webp = comMetadados(await figurinhaQueCabe(video, { duracao: DURACAO, inicio }), ctx.config.nomeBot, ctx.config.autorFigurinha)

        let ogg
        try {
            ogg = await audioParaFigurinha(video, { duracao: DURACAO, inicio })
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
