import sharp from 'sharp'
import { comMetadados } from '../../figurinha.js'
import { quebrar } from '../../util.js'

const escapar = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export default {
    nome: 'stexto',
    apelidos: ['ttp', 'figtexto', 'attp'],
    descricao: 'Cria uma figurinha só com texto (letras brancas com contorno preto)',
    uso: 'stexto seu texto',
    cooldown: 5,
    async executar(ctx) {
        const texto = ctx.texto.replace(/^\S+\s*/, '').trim()
        if (!texto) return ctx.responder(`🔤 Use: *${ctx.config.prefixo}stexto bom dia, grupo!*`)
        if (texto.length > 120) return ctx.responder('🔤 Texto grande demais (máx. 120 caracteres).')

        const max = texto.length <= 10 ? 10 : texto.length <= 40 ? 14 : 20
        const linhas = quebrar(texto, max)
        const tamanho = Math.max(34, Math.min(130, Math.floor(480 / Math.max(...linhas.map((l) => l.length)) * 1.55), Math.floor(440 / linhas.length / 1.2)))
        const altura = tamanho * 1.15
        const y0 = 256 - ((linhas.length - 1) * altura) / 2 + tamanho * 0.33
        const svg = `<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">${linhas.map((l, i) =>
            `<text x="256" y="${y0 + i * altura}" font-family="DejaVu Sans, sans-serif" font-weight="bold" font-size="${tamanho}" text-anchor="middle" fill="#fff" stroke="#000" stroke-width="${Math.max(3, tamanho / 9)}" paint-order="stroke">${escapar(l)}</text>`).join('')}</svg>`
        const webp = await sharp(Buffer.from(svg)).webp({ quality: 85 }).toBuffer()
        await ctx.responder({ sticker: comMetadados(webp, ctx.config.pacoteFigurinha, ctx.config.autorFigurinha) })
    }
}
