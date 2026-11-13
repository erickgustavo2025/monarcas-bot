import sharp from 'sharp'

const LIMITE_BYTES = 100 * 1024 // figurinha estática pesada demora a carregar no WhatsApp
const QUALIDADES = [80, 60, 40, 25]

// Como encaixar a imagem no quadrado 512x512:
//  achatar -> estica a imagem pra preencher TUDO, sem borda e sem cortar (padrão)
//  cortar  -> mantém a proporção e corta o que sobra
//  inteira -> mantém a proporção e deixa bordas transparentes
export const MODOS = { achatar: 'fill', cortar: 'cover', inteira: 'contain' }

// Imagem (jpg/png/webp) -> figurinha WebP 512x512.
export async function imagemParaFigurinha(buffer, { modo = 'achatar' } = {}) {
    const base = sharp(buffer).resize(512, 512, {
        fit: MODOS[modo] ?? MODOS.achatar,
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
