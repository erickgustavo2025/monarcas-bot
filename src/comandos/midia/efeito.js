import { efeitoDeAudio } from '../../ffmpeg.js'
import { LIMITE_MIDIA } from '../../midia.js'

const SR = 'aresample=44100'
const EFEITOS = {
    rapido: ['⏩ rápido', 'atempo=1.5'],
    lento: ['🐢 lento', 'atempo=0.7'],
    grave: ['🔉 grave (voz grossa)', `${SR},asetrate=44100*0.75,aresample=44100`],
    agudo: ['🔊 agudo (voz de esquilo)', `${SR},asetrate=44100*1.4,aresample=44100`],
    nightcore: ['🌙 nightcore', `${SR},asetrate=44100*1.25,aresample=44100`],
    eco: ['🏔️ eco', 'aecho=0.8:0.9:500|1000:0.3|0.2'],
    reverso: ['⏪ ao contrário', 'areverse'],
    robo: ['🤖 robô', `${SR},asetrate=44100*0.9,aresample=44100,tremolo=f=40:d=0.9`],
    volume: ['📢 mais alto', 'volume=3']
}

export default {
    nome: 'efeito',
    apelidos: ['audio', 'fx'],
    descricao: `Aplica um efeito num áudio: ${Object.keys(EFEITOS).join(', ')}. Responde o áudio com !efeito nome`,
    uso: 'efeito nome',
    cooldown: 8,

    async executar(ctx) {
        const nome = ctx.args[0]?.toLowerCase()
        if (!Object.hasOwn(EFEITOS, nome ?? '')) {
            return ctx.responder(`🎚️ Escolhe o efeito: *${ctx.config.prefixo}efeito grave* (respondendo um áudio)\n\n${Object.entries(EFEITOS).map(([k, [rotulo]]) => `• *${k}* — ${rotulo}`).join('\n')}`)
        }
        const alvo = ctx.localizarMidia(['audioMessage', 'videoMessage'])
        if (!alvo) return ctx.responder(`🎚️ Responde um áudio com *${ctx.config.prefixo}efeito ${nome}*.`)
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA) return ctx.responder('📦 Arquivo grande demais (máx. 10 MB).')

        await ctx.reagir('⏳')
        try {
            const ogg = await efeitoDeAudio(await ctx.baixar(alvo), EFEITOS[nome][1])
            await ctx.responder({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true })
        } catch (erro) {
            if (/does not contain any stream/.test(erro.message)) return ctx.responder('🔇 Esse vídeo não tem áudio.')
            throw erro
        }
    }
}
