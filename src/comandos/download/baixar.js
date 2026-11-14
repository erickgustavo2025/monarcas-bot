// Comandos de download. Todos passam pelo mesmo caminho: validar link -> reservar vaga -> info -> baixar -> enviar.
import { validarLink, acharLink, buscarInfo, baixarMidia, buscarNoYoutube, mensagemDeErro, reservarVaga, liberarVaga, formatarDuracao, LIMITES } from '../../baixar.js'
import { ehDono } from '../../dono.js'
import { contextInfoDe } from '../../mensagem.js'

const limparTitulo = (t) => String(t).replace(/[\n\r*_`~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)
const mb = (b) => `${(b / 1024 / 1024).toFixed(1)} MB`

// [nome, apelidos, tipo, plataformas aceitas (null = qualquer uma da lista), busca?, descrição]
const DEFINICOES = [
    ['play', ['tocar', 'musica'], 'audio', ['youtube'], true, 'Procura a música no YouTube e manda o áudio. Aceita nome ou link'],
    ['playvid', ['pvid', 'videoyt'], 'video', ['youtube'], true, 'Procura no YouTube e manda o vídeo (480p). Aceita nome ou link'],
    ['ytmp3', ['mp3yt'], 'audio', ['youtube'], false, 'Baixa o áudio (MP3) de um link do YouTube'],
    ['ytmp4', ['mp4yt'], 'video', ['youtube'], false, 'Baixa um vídeo do YouTube (480p)'],
    ['tiktok', ['tt'], 'video', ['tiktok'], false, 'Baixa um vídeo do TikTok'],
    ['instagram', ['insta', 'ig'], 'video', ['instagram'], false, 'Baixa um reel ou vídeo público do Instagram'],
    ['twitter', ['tw', 'xvideo'], 'video', ['twitter'], false, 'Baixa o vídeo de um post do X/Twitter'],
    ['facebook', ['fb'], 'video', ['facebook'], false, 'Baixa um vídeo público do Facebook'],
    ['pinterest', ['pin'], 'video', ['pinterest'], false, 'Baixa o vídeo de um pin do Pinterest'],
    ['soundcloud', ['sc', 'mp3sc'], 'audio', ['soundcloud'], false, 'Baixa o áudio (MP3) de um link do SoundCloud'],
    ['baixar', ['dl', 'download'], 'video', null, false, 'Baixa de qualquer plataforma aceita (YouTube, TikTok, Instagram, X, Facebook, Pinterest, SoundCloud, Reddit, Vimeo...). Use "baixar audio LINK" pra só o áudio']
]

function linkDaMensagem(ctx, argumentos) {
    const direto = acharLink(argumentos.join(' '))
    if (direto) return direto
    const q = contextInfoDe(ctx.m.message)?.quotedMessage
    return acharLink(q?.conversation || q?.extendedTextMessage?.text || q?.imageMessage?.caption || q?.videoMessage?.caption || '')
}

const comandos = DEFINICOES.map(([nome, apelidos, tipoPadrao, plataformas, busca, descricao]) => ({
    nome, apelidos,
    descricao: `${descricao}. Até ${Math.round(LIMITES.duracaoVideoS / 60)} min; ${LIMITES.porDiaPorPessoa} por dia por pessoa`,
    uso: busca ? `${nome} nome da música ou link` : `${nome} link`,
    cooldown: 5,
    async executar(ctx) {
        let args = ctx.args
        let tipo = tipoPadrao
        if (nome === 'baixar' && args[0]?.toLowerCase() === 'audio') { tipo = 'audio'; args = args.slice(1) }

        let url = linkDaMensagem(ctx, args)
        if (!url && busca) {
            const termo = args.join(' ').trim()
            if (!termo) return ctx.responder(`🔎 Diga o que procurar: *${ctx.config.prefixo}${nome} nome da música* (ou mande um link).`)
            if (termo.length > 150) return ctx.responder('🔎 Busca grande demais (máx. 150 caracteres).')
        }
        if (!url && !busca) return ctx.responder(`🔗 Mande o link: *${ctx.config.prefixo}${nome} https://...* (ou responda uma mensagem que tenha o link).`)

        let resultadoBusca
        if (url) {
            const v = validarLink(url)
            if (!v) return ctx.responder('🚫 Esse link não é de uma plataforma que eu aceito (YouTube, TikTok, Instagram, X, Facebook, Pinterest, SoundCloud, Reddit, Vimeo...).')
            if (plataformas && !plataformas.includes(v.plataforma)) return ctx.responder(`🔗 Esse link é do *${v.plataforma}*. Aqui só vale ${plataformas.join('/')}. Use *${ctx.config.prefixo}baixar* pra qualquer plataforma.`)
            url = v.url
        }

        const bloqueio = reservarVaga(ctx.usuarioId, ehDono(ctx))
        if (bloqueio) return ctx.responder(bloqueio)
        ctx.reagir('⏳').catch(() => {})
        try {
            if (!url) {
                resultadoBusca = (await buscarNoYoutube(args.join(' ').trim(), 1))[0]
                if (!resultadoBusca) return ctx.responder('🔎 Não achei nada com esse nome.')
                url = resultadoBusca.url
            }
            const info = await buscarInfo(url)
            const midia = await baixarMidia(url, tipo, info)
            const legenda = `${tipo === 'audio' ? '🎵' : '🎬'} *${limparTitulo(info.titulo)}*\n⏱️ ${formatarDuracao(info.duracao)}${info.canal ? ` · ${limparTitulo(info.canal)}` : ''} · ${mb(midia.bytes)}`
            if (tipo === 'audio') {
                await ctx.responder({ audio: midia.buffer, mimetype: 'audio/mpeg', fileName: `${limparTitulo(info.titulo)}.mp3` })
                await ctx.responder(legenda)
            } else if (midia.bytes <= 16 * 1024 * 1024) {
                await ctx.responder({ video: midia.buffer, mimetype: 'video/mp4', caption: legenda })
            } else {
                // vídeo grande: o WhatsApp aceita melhor como documento
                await ctx.responder({ document: midia.buffer, mimetype: 'video/mp4', fileName: `${limparTitulo(info.titulo)}.mp4`, caption: legenda })
            }
        } catch (erro) {
            console.error(`Erro no ${nome}:`, erro.tipo ?? '', erro.message)
            await ctx.responder(mensagemDeErro(erro))
        } finally {
            liberarVaga(ctx.usuarioId)
        }
    }
}))

export default comandos[0]
export const extras = comandos.slice(1)
