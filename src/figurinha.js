import sharp from 'sharp'

const LIMITE_BYTES = 100 * 1024 // figurinha estática pesada demora a carregar no WhatsApp
const QUALIDADES = [80, 60, 40, 25]

// Imagem (jpg/png/webp) -> figurinha WebP 512x512 com fundo transparente.
// cortar=false mantém a imagem inteira (sobram bordas transparentes); cortar=true preenche o quadrado.
export async function imagemParaFigurinha(buffer, { cortar = false } = {}) {
    const base = sharp(buffer).resize(512, 512, {
        fit: cortar ? 'cover' : 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
    })

    let webp
    for (const quality of QUALIDADES) {
        webp = await base.clone().webp({ quality }).toBuffer()
        if (webp.length <= LIMITE_BYTES) break
    }
    return webp
}

// Figurinha -> PNG. Se for animada, sai só o primeiro quadro.
export function figurinhaParaPng(buffer) {
    return sharp(buffer).png().toBuffer()
}
