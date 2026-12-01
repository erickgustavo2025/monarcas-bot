import sharp from 'sharp'
import { comMetadados } from '../../figurinha.js'
import { converter, extrairCapa, musicaParaFigurinha, DURACAO_MAX_MUSICA } from '../../ffmpeg.js'
import { enviarFigurinhaComSom } from '../../somfigurinha.js'
import { LIMITE_MIDIA } from '../../midia.js'
import { acharLink, validarLink, buscarInfo, baixarMidia, buscarMusica, buscarNoYoutube, mensagemDeErro, reservarVaga, liberarVaga, formatarDuracao } from '../../baixar.js'
import { ehDono } from '../../dono.js'

const escaparXml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c])

// Quebra o título em até 3 linhas de ~18 letras
function linhas(titulo) {
    const saida = []
    let atual = ''
    for (const palavra of String(titulo).split(/\s+/)) {
        if ((atual + ' ' + palavra).trim().length > 18 && atual) { saida.push(atual); atual = palavra } else atual = (atual + ' ' + palavra).trim()
    }
    if (atual) saida.push(atual)
    return saida.length > 3 ? [...saida.slice(0, 2), saida.slice(2).join(' ').slice(0, 17) + '…'] : saida
}

// Capa genérica: degradê com a cor tirada do título, uma nota musical e o nome da música
export function capaGenerica(titulo) {
    let h = 0
    for (const c of String(titulo)) h = (h * 31 + c.codePointAt(0)) % 360
    const ls = linhas(titulo)
    const y0 = 330 - (ls.length - 1) * 22
    const texto = ls.map((l, i) => `<text x="256" y="${y0 + i * 46}" font-size="40" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="bold">${escaparXml(l)}</text>`).join('')
    return sharp(Buffer.from(`<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},70%,45%)"/><stop offset="1" stop-color="hsl(${(h + 60) % 360},70%,25%)"/></linearGradient></defs>
        <rect width="512" height="512" rx="56" fill="url(#g)"/>
        <g fill="#fff" opacity="0.95"><rect x="270" y="70" width="16" height="130" rx="4"/><path d="M286 70 q60 20 50 80 q-10 -40 -50 -40 z"/><ellipse cx="248" cy="200" rx="40" ry="30"/></g>
        ${texto}
    </svg>`)).png().toBuffer()
}

// Figurinha "animada" com a capa parada (o formato com som precisa ser animado). Feita pelo ffmpeg/libwebp, igual
// à do !ss: a versão feita pelo sharp (WebPAnimEncoder) não tocava no iPhone.
async function figurinhaDaCapa(png, { cortar = false } = {}) {
    const capa = await sharp(png).rotate().resize(512, 512, { fit: cortar ? 'cover' : 'fill' }).png().toBuffer()
    return converter(capa, 'webp', (i, o) => ['-loop', '1', '-i', i, '-t', '2', '-vf', 'fps=2', '-c:v', 'libwebp', '-lossless', '0', '-q:v', '90', '-loop', '0', '-an', '-vsync', '0', o])
}

const ehAudioOuVideo = (alvo) => alvo && (alvo.tipo !== 'documentMessage' || /^(audio|video)\//.test(alvo.conteudo.mimetype ?? ''))

export default {
    nome: 'sm',
    apelidos: ['musicafig', 'figmusica', 'stickermusica'],
    descricao: 'Música vira figurinha COM SOM (a música inteira, até 20 min). Responda um áudio/vídeo com !sm, ou escreva o nome ou link da música. Mande !sm na legenda de uma foto pra usar ela de capa; sem foto ele usa a capa do MP3, a miniatura do vídeo ou uma capa genérica',
    uso: 'sm [nome ou link da música]',
    cooldown: 15,

    async executar(ctx) {
        const p = ctx.config.prefixo
        const pedido = ctx.args.join(' ').trim()
        const foto = ctx.localizarMidia(['imageMessage'])
        const alvo = [ctx.localizarMidia(['audioMessage', 'videoMessage', 'documentMessage'])].find(ehAudioOuVideo)
        if (!alvo && !pedido) {
            return ctx.responder(`🎵 *Música em figurinha com som*\n\n• Responda um áudio ou vídeo com *${p}sm*\n• Ou: *${p}sm nome da música* / *${p}sm link*\n• Pra escolher a capa, mande *${p}sm* na legenda de uma foto (respondendo o áudio)\n\n_Sem foto, uso a capa do MP3, a miniatura do vídeo ou uma capa genérica._`)
        }

        ctx.reagir('⏳').catch(() => {})
        let audio, titulo = 'Áudio', miniatura = null
        if (alvo) {
            if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA * 3) return ctx.responder('📦 Esse arquivo é grande demais (máx. 30 MB).')
            audio = await ctx.baixar(alvo)
            titulo = (alvo.conteudo.fileName ?? '').replace(/\.[a-z0-9]{2,4}$/i, '') || (alvo.tipo === 'videoMessage' ? 'Vídeo' : 'Áudio')
        } else {
            const bloqueio = reservarVaga(ctx.usuarioId, ehDono(ctx))
            if (bloqueio) return ctx.responder(bloqueio)
            try {
                const link = acharLink(pedido)
                let url = link && validarLink(link)?.url
                if (link && !url) return ctx.responder('🔗 Não baixo desse site. Use YouTube, SoundCloud, TikTok etc., ou escreva o nome da música.')
                if (!url) {
                    const achado = (await buscarMusica(pedido, 1))[0] ?? (await buscarNoYoutube(pedido, 1))[0]
                    if (!achado) return ctx.responder(`🔎 Não achei nada pra "${pedido}".`)
                    url = achado.url
                }
                const info = await buscarInfo(url)
                titulo = info.titulo
                miniatura = info.miniatura
                audio = (await baixarMidia(url, 'audio', info)).buffer
            } catch (erro) {
                console.error('Erro no !sm (download):', erro.message)
                return ctx.responder(mensagemDeErro(erro))
            } finally {
                liberarVaga(ctx.usuarioId)
            }
        }

        // capa: foto mandada > capa do MP3 > miniatura do vídeo > genérica
        let webp
        try {
            if (foto) webp = await figurinhaDaCapa(await ctx.baixar(foto))
            else {
                const embutida = await extrairCapa(audio)
                if (embutida) webp = await figurinhaDaCapa(embutida)
                else if (miniatura) {
                    const r = await fetch(miniatura, { signal: AbortSignal.timeout(15_000) })
                    if (r.ok) webp = await figurinhaDaCapa(Buffer.from(await r.arrayBuffer()), { cortar: true })
                }
            }
        } catch (erro) {
            console.error('Erro na capa do !sm:', erro.message)
        }
        webp = comMetadados(webp ?? await figurinhaDaCapa(await capaGenerica(titulo)), ctx.config.pacoteFigurinha, ctx.config.autorFigurinha)

        let musica
        try {
            musica = await musicaParaFigurinha(audio)
        } catch {
            return ctx.responder('🔇 Não consegui ler o áudio desse arquivo.')
        }
        try {
            await enviarFigurinhaComSom(ctx.sock, ctx.jid, { webp, ogg: musica.ogg, quoted: ctx.m })
            ctx.reagir('🔊').catch(() => {})
            if (musica.cortado) await ctx.responder(`✂️ A música passava de ${DURACAO_MAX_MUSICA / 60} min, então usei só o começo (${formatarDuracao(musica.duracao)}).`)
        } catch (erro) {
            console.error('Erro ao enviar !sm:', erro.message)
            await ctx.responder('⚠️ O WhatsApp não aceitou a figurinha com som agora. Tenta de novo daqui a pouco.')
        }
    }
}
