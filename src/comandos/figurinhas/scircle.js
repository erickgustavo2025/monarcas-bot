import sharp from 'sharp'
import { comMetadados } from '../../figurinha.js'
import { LIMITE_MIDIA } from '../../midia.js'

const MASCARA = Buffer.from('<svg width="512" height="512"><circle cx="256" cy="256" r="256" fill="#fff"/></svg>')

export default {
    nome: 'scircle',
    apelidos: ['redonda', 'circulo', 'sredonda'],
    descricao: 'Transforma uma foto em figurinha REDONDA. Manda com a legenda !scircle ou responde uma foto',
    cooldown: 5,
    async executar(ctx) {
        const alvo = ctx.localizarMidia(['imageMessage'])
        if (!alvo) return ctx.responder(`⭕ Manda uma foto com a legenda *${ctx.config.prefixo}scircle* ou responde uma foto.`)
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA) return ctx.responder('📦 Foto grande demais (máx. 10 MB).')
        const webp = await sharp(await ctx.baixar(alvo))
            .resize(512, 512, { fit: 'cover' })
            .composite([{ input: MASCARA, blend: 'dest-in' }])
            .webp({ quality: 80 }).toBuffer()
        await ctx.responder({ sticker: comMetadados(webp, ctx.config.pacoteFigurinha, ctx.config.autorFigurinha) })
    }
}
