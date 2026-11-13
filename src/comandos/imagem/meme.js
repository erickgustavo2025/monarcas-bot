import sharp from 'sharp'
import { LIMITE_MIDIA } from '../../midia.js'
import { quebrar } from '../../util.js'

const escapar = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Maior fonte em que o texto cabe em até 2 linhas na largura da imagem
function ajustar(textos, largura) {
    for (let tam = Math.round(largura / 9); tam >= Math.round(largura / 24); tam -= 2) {
        const maxCaracteres = Math.floor((0.92 * largura) / (0.74 * tam))
        const linhas = textos.map((t) => (t ? quebrar(t.toUpperCase(), maxCaracteres) : []))
        if (linhas.every((l) => l.length <= 2)) return { tam, linhas }
    }
    const tam = Math.round(largura / 24)
    return { tam, linhas: textos.map((t) => (t ? quebrar(t.toUpperCase(), Math.floor((0.92 * largura) / (0.74 * tam))).slice(0, 3) : [])) }
}

function textoSvg(linha, largura, tam, y) {
    return `<text x="${largura / 2}" y="${y}" font-family="DejaVu Sans, sans-serif" font-weight="bold" font-size="${tam}" text-anchor="middle" fill="#fff" stroke="#000" stroke-width="${tam / 8}" paint-order="stroke">${escapar(linha)}</text>`
}

export default {
    nome: 'meme',
    apelidos: ['memegen', 'legenda'],
    descricao: 'Cria um meme: texto em cima e embaixo da foto. Manda a foto com a legenda !meme topo | baixo',
    uso: 'meme texto de cima | texto de baixo',
    cooldown: 6,
    async executar(ctx) {
        const alvo = ctx.localizarMidia(['imageMessage', 'stickerMessage'])
        const [topo, baixo] = ctx.texto.replace(/^\S+\s*/, '').split('|').map((t) => t.trim())
        if (!alvo || !topo) return ctx.responder(`😂 Manda uma foto com a legenda *${ctx.config.prefixo}meme texto de cima | texto de baixo* (ou responde uma foto).`)
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA) return ctx.responder('📦 Foto grande demais (máx. 10 MB).')
        if (topo.length > 80 || (baixo ?? '').length > 80) return ctx.responder('😂 Cada texto aceita até 80 caracteres.')

        const base = await sharp(await ctx.baixar(alvo)).resize({ width: 800, withoutEnlargement: false }).toBuffer()
        const { width, height } = await sharp(base).metadata()
        const { tam, linhas: [cima, embaixo] } = ajustar([topo, baixo ?? ''], width)
        const passo = tam * 1.12
        const partes = [
            ...cima.map((l, i) => textoSvg(l, width, tam, tam * 1.05 + i * passo)),
            ...embaixo.map((l, i) => textoSvg(l, width, tam, height - tam * 0.35 - (embaixo.length - 1 - i) * passo))
        ]
        const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${partes.join('')}</svg>`
        const saida = await sharp(base).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 88 }).toBuffer()
        await ctx.responder({ image: saida })
    }
}
