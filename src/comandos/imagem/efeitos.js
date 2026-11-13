// Efeitos em fotos. Responde (ou manda com a legenda) uma foto/figurinha: !pb, !sepia, !blur, !pixelar...
import sharp from 'sharp'
import { LIMITE_MIDIA } from '../../midia.js'

// nome: [emoji, apelidos, descrição, função(buffer) => buffer]
const EFEITOS = {
    pb: ['⚫', ['pretoebranco', 'cinza'], 'Preto e branco', (b) => sharp(b).grayscale()],
    sepia: ['🟤', ['antigo'], 'Foto antiga (sépia)', (b) => sharp(b).grayscale().tint('#a67c52')],
    blur: ['🌫️', ['desfocar'], 'Desfoca a imagem', (b) => sharp(b).blur(14)],
    inverter: ['🔁', ['negativo'], 'Inverte as cores (negativo)', (b) => sharp(b).negate({ alpha: false })],
    espelhar: ['🪞', ['flop'], 'Espelha na horizontal', (b) => sharp(b).flop()],
    virar: ['🙃', ['flip'], 'Vira de cabeça pra baixo', (b) => sharp(b).flip()],
    girar: ['🔄', ['rotacionar'], 'Gira 90 graus', (b) => sharp(b).rotate(90)],
    contraste: ['🌗', ['contrast'], 'Aumenta o contraste', (b) => sharp(b).linear(1.5, -(128 * 0.5))],
    brilho: ['☀️', ['clarear'], 'Deixa mais claro', (b) => sharp(b).modulate({ brightness: 1.45 })],
    escurecer: ['🌑', ['dark'], 'Deixa mais escuro', (b) => sharp(b).modulate({ brightness: 0.55 })],
    saturar: ['🌈', ['cores'], 'Cores bem vivas', (b) => sharp(b).modulate({ saturation: 2.2 })],
    nitidez: ['🔍', ['sharp'], 'Aumenta a nitidez', (b) => sharp(b).sharpen({ sigma: 2.5 })],
    borda: ['🖼️', ['moldura'], 'Adiciona moldura branca', (b) => sharp(b).extend({ top: 28, bottom: 28, left: 28, right: 28, background: '#fff' })],
    pixelar: ['🟦', ['pixel'], 'Pixeliza a imagem', async (b) => {
        const { width, height } = await sharp(b).metadata()
        const pequeno = await sharp(b).resize(Math.max(8, Math.round(width / 18))).toBuffer()
        return sharp(pequeno).resize(width, height, { kernel: 'nearest' })
    }]
}

const comandos = Object.entries(EFEITOS).map(([nome, [emoji, apelidos, descricao, funcao]]) => ({
    nome, apelidos,
    descricao: `${emoji} ${descricao}. Manda a foto com a legenda !${nome} ou responde uma foto/figurinha`,
    cooldown: 5,
    async executar(ctx) {
        const alvo = ctx.localizarMidia(['imageMessage', 'stickerMessage'])
        if (!alvo) return ctx.responder(`${emoji} Manda uma foto com a legenda *${ctx.config.prefixo}${nome}* ou responde uma foto.`)
        if (Number(alvo.conteudo.fileLength) > LIMITE_MIDIA) return ctx.responder('📦 Foto grande demais (máx. 10 MB).')
        const pipeline = await funcao(await ctx.baixar(alvo))
        const saida = await pipeline.jpeg({ quality: 88 }).toBuffer()
        await ctx.responder({ image: saida, caption: `${emoji} ${descricao}` })
    }
}))

export default comandos[0]
export const extras = comandos.slice(1)
