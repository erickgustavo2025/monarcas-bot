import sharp from 'sharp'
import { randomUUID } from 'node:crypto'

// Testado no celular (nov/2026): estática sem perda de até 768 KB aparece normal. 512x512 sem perda quase nunca passa disso.
const LIMITE_BYTES = 1_000_000
const QUALIDADES = [100, 90, 80, 60]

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

    // melhor qualidade possível: sem perda; se passar do limite, cai pra com perda
    let webp = await base.clone().webp({ lossless: true }).toBuffer()
    if (webp.length <= LIMITE_BYTES) return webp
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

// ---------- metadados da figurinha (nome do pacote e autor que aparecem no WhatsApp) ----------

function criarExif(pacote, autor) {
    const json = Buffer.from(JSON.stringify({
        'sticker-pack-id': randomUUID(), 'sticker-pack-name': pacote, 'sticker-pack-publisher': autor, emojis: ['👑']
    }), 'utf8')
    const cabecalho = Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00])
    const exif = Buffer.concat([cabecalho, json])
    exif.writeUInt32LE(json.length, 14)
    return exif
}

function lerChunks(webp) {
    if (webp.toString('ascii', 0, 4) !== 'RIFF' || webp.toString('ascii', 8, 12) !== 'WEBP') throw new Error('não é WebP')
    const chunks = []
    for (let off = 12; off + 8 <= webp.length;) {
        const fourcc = webp.toString('ascii', off, off + 4)
        const tamanho = webp.readUInt32LE(off + 4)
        chunks.push({ fourcc, dados: Buffer.from(webp.subarray(off + 8, off + 8 + tamanho)) })
        off += 8 + tamanho + (tamanho & 1)
    }
    return chunks
}

function montar(chunks) {
    const partes = [Buffer.from('WEBP')]
    for (const { fourcc, dados } of chunks) {
        const cab = Buffer.alloc(8)
        cab.write(fourcc, 0, 'ascii'); cab.writeUInt32LE(dados.length, 4)
        partes.push(cab, dados)
        if (dados.length & 1) partes.push(Buffer.alloc(1))
    }
    const corpo = Buffer.concat(partes)
    const riff = Buffer.alloc(8)
    riff.write('RIFF', 0, 'ascii'); riff.writeUInt32LE(corpo.length, 4)
    return Buffer.concat([riff, corpo])
}

// Largura/altura/alpha de um WebP "simples" (VP8 ou VP8L), pra montar o cabeçalho VP8X
function dimensoes({ fourcc, dados }) {
    if (fourcc === 'VP8 ') return { w: dados.readUInt16LE(6) & 0x3fff, h: dados.readUInt16LE(8) & 0x3fff, alpha: false }
    if (fourcc === 'VP8L') {
        return {
            w: 1 + (((dados[2] & 0x3f) << 8) | dados[1]),
            h: 1 + (((dados[4] & 0x0f) << 10) | (dados[3] << 2) | ((dados[2] & 0xc0) >> 6)),
            alpha: ((dados[4] >> 4) & 1) === 1
        }
    }
    throw new Error('formato WebP inesperado')
}

// Grava o nome do pacote e do autor dentro do WebP (chunk EXIF). Funciona com figurinha estática e animada.
export function comMetadados(webp, pacote, autor) {
    const chunks = lerChunks(webp).filter((c) => c.fourcc !== 'EXIF')
    // sem pacote nem autor: tira qualquer marcação e devolve
    if (!pacote && !autor) {
        if (chunks[0].fourcc === 'VP8X') chunks[0].dados[0] &= ~0x08
        return montar(chunks)
    }
    if (chunks[0].fourcc === 'VP8X') {
        chunks[0].dados[0] |= 0x08
    } else {
        const { w, h, alpha } = dimensoes(chunks[0])
        const vp8x = Buffer.alloc(10)
        vp8x[0] = 0x08 | (alpha ? 0x10 : 0)
        vp8x.writeUIntLE(w - 1, 4, 3); vp8x.writeUIntLE(h - 1, 7, 3)
        chunks.unshift({ fourcc: 'VP8X', dados: vp8x })
    }
    chunks.push({ fourcc: 'EXIF', dados: criarExif(pacote, autor) })
    return montar(chunks)
}

// Lê o pacote/autor de uma figurinha (ou undefined se não tiver)
export function lerMetadados(webp) {
    try {
        const exif = lerChunks(webp).find((c) => c.fourcc === 'EXIF')?.dados
        return exif && JSON.parse(exif.subarray(22).toString('utf8'))
    } catch { return undefined }
}
