// Cartões em imagem (herói, item, monstro) pra ir em cima dos botões e nos carrosséis.
// Monta um SVG e o sharp transforma em PNG. O desenho grande da esquerda é um sprite de src/sprites (pixel art do
// Dungeon Crawl, CC0) quando existe um pra aquilo; senão, o emoji pelo Twemoji (SVG), porque a fonte do SVG não
// desenha emoji colorido; ficam guardados em dados/cache/twemoji. Se algo falhar (sem internet, sem sharp, como no
// Termux, se também não houver rsvg-convert), as funções devolvem null e a mensagem vai sem imagem.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buscarBuffer } from './http.js'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PASTA_EMOJI = path.join(RAIZ, 'dados', 'cache', 'twemoji')
const PASTA_SPRITES = path.join(RAIZ, 'src', 'sprites')
const TWEMOJI = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg'
const L = 800
const A = 450
const FONTE = "DejaVu Sans, Liberation Sans, Arial, sans-serif"

export const CORES_CLASSE = { guerreiro: '#c0392b', mago: '#8e44ad', arqueiro: '#27ae60', ladino: '#34495e', clerigo: '#d4a017' }
export const CORES_RARIDADE = { comum: '#7f8c8d', raro: '#2471a3', epico: '#7d3c98', lendario: '#d68910' }
const NOMES_RARIDADE = { comum: 'Comum', raro: 'Raro', epico: 'Épico', lendario: 'Lendário' }

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Quebra o texto em linhas de até `max` letras (no máximo `linhas` linhas, a última com "…" se sobrar)
export function quebrarLinhas(texto, max, linhas) {
    const saida = []
    let atual = ''
    for (const p of String(texto ?? '').split(/\s+/).filter(Boolean)) {
        if ((atual ? `${atual} ${p}` : p).length > max && atual) { saida.push(atual); atual = p } else atual = atual ? `${atual} ${p}` : p
    }
    if (atual) saida.push(atual)
    if (saida.length > linhas) { saida.length = linhas; saida[linhas - 1] = `${saida[linhas - 1].slice(0, max - 1)}…` }
    return saida
}

// Nome do arquivo do Twemoji: códigos em hexa separados por "-", sem o FE0F (a não ser em sequências com ZWJ)
export function codigoTwemoji(emoji) {
    const cps = [...emoji].map((c) => c.codePointAt(0).toString(16))
    return (cps.includes('200d') ? cps : cps.filter((c) => c !== 'fe0f')).join('-')
}

const emojis = new Map()
async function svgDoEmoji(emoji) {
    const cod = codigoTwemoji(emoji)
    if (emojis.has(cod)) return emojis.get(cod)
    const arquivo = path.join(PASTA_EMOJI, `${cod}.svg`)
    let svg = await readFile(arquivo, 'utf8').catch(() => null)
    if (!svg) {
        svg = (await buscarBuffer(`${TWEMOJI}/${cod}.svg`, { timeout: 8000, maxBytes: 200_000 })).buffer.toString('utf8')
        await mkdir(PASTA_EMOJI, { recursive: true })
        await writeFile(arquivo, svg)
    }
    emojis.set(cod, svg)
    return svg
}

// <image> com o emoji. Se não der pra baixar o Twemoji, cai no texto (sai sem cor, mas sai)
async function imagemEmoji(emoji, x, y, tamanho) {
    try {
        const svg = await svgDoEmoji(emoji)
        return `<image x="${x}" y="${y}" width="${tamanho}" height="${tamanho}" xlink:href="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"/>`
    } catch {
        return `<text x="${x + tamanho / 2}" y="${y + tamanho * 0.85}" font-size="${tamanho * 0.85}" text-anchor="middle" font-family="${FONTE}">${esc(emoji)}</text>`
    }
}

const moldura = (cor, conteudo) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">
<defs>
  <linearGradient id="fundo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cor}"/><stop offset="1" stop-color="#11111b"/></linearGradient>
  <radialGradient id="brilho" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${L}" height="${A}" rx="28" fill="url(#fundo)"/>
<rect x="10" y="10" width="${L - 20}" height="${A - 20}" rx="22" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="3"/>
${conteudo}
</svg>`

const texto = (x, y, t, { tam = 26, peso = 'normal', cor = '#ffffff', op = 1, ancora = 'start' } = {}) =>
    `<text x="${x}" y="${y}" font-family="${FONTE}" font-size="${tam}" font-weight="${peso}" fill="${cor}" fill-opacity="${op}" text-anchor="${ancora}">${esc(t)}</text>`

function barra(x, y, largura, parte, total, cor, rotulo) {
    const p = total > 0 ? Math.max(0, Math.min(1, parte / total)) : 0
    return `${texto(x, y - 8, rotulo, { tam: 20, op: 0.9 })}
<rect x="${x}" y="${y}" width="${largura}" height="20" rx="10" fill="#000000" fill-opacity="0.35"/>
<rect x="${x}" y="${y}" width="${Math.max(p > 0 ? 20 : 0, Math.round(largura * p))}" height="20" rx="10" fill="${cor}"/>`
}

const etiqueta = (x, y, t, cor = '#000000') => {
    const largura = 36 + t.length * 14
    return `<rect x="${x - largura}" y="${y}" width="${largura}" height="40" rx="20" fill="${cor}" fill-opacity="0.55"/>
${texto(x - largura / 2, y + 28, t, { tam: 22, peso: 'bold', ancora: 'middle' })}`
}

// Sprite "pasta/nome" (ex.: "itens/pocao", "monstros/goblin") em base64, ou null se não tiver arquivo. Os PNG já
// vêm em 224x224 ampliados sem suavizar, e são desenhados nesse mesmo tamanho pra nada borrar.
const sprites = new Map()
async function spriteBase64(nome) {
    if (!nome || !/^[a-z]+\/[a-z0-9_]+$/.test(nome)) return null
    if (!sprites.has(nome)) sprites.set(nome, await readFile(path.join(PASTA_SPRITES, `${nome}.png`)).then((b) => b.toString('base64')).catch(() => null))
    return sprites.get(nome)
}
const TAM_SPRITE = 224

// Bloco do desenho grande à esquerda, com um brilho atrás: o sprite, se houver; senão, o emoji
async function emojiGrande(emoji, sprite) {
    const b64 = await spriteBase64(sprite)
    const desenho = b64
        ? `<image x="58" y="93" width="${TAM_SPRITE}" height="${TAM_SPRITE}" image-rendering="optimizeSpeed" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${b64}"/>`
        : await imagemEmoji(emoji, 60, 95, 220)
    return `<circle cx="170" cy="205" r="150" fill="url(#brilho)"/>${desenho}`
}

// Nome do sprite de um monstro pelo nome dele ("Golem de Pedra" -> "monstros/golem_de_pedra")
export const spriteDoMonstro = (nome) => `monstros/${String(nome ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '_')}`

// ---- os três tipos ----

// h: { nome, classe (o sprite vem dela), emoji, nivel, hp, hpMax, xp, xpMax, energia, energiaMax, atk, def, crit, arma, armadura, acessorio, clan }
export async function svgHeroi(h) {
    const cor = CORES_CLASSE[h.classe] ?? '#555555'
    return moldura(cor, `${await emojiGrande(h.emoji, `classes/${h.classe}`)}
${texto(330, 80, h.nome, { tam: 40, peso: 'bold' })}
${texto(330, 118, `${h.classe[0].toUpperCase()}${h.classe.slice(1)} · Nível ${h.nivel}${h.clan ? ` · [${h.clan}]` : ''}`, { tam: 24, op: 0.85 })}
${barra(330, 165, 420, h.hp, h.hpMax, '#e74c3c', `Vida ${h.hp}/${h.hpMax}`)}
${barra(330, 225, 420, h.xp, h.xpMax, '#3498db', `XP ${h.xp}/${h.xpMax}`)}
${barra(330, 285, 420, h.energia, h.energiaMax, '#f1c40f', `Energia ${h.energia}/${h.energiaMax}`)}
${texto(330, 345, `Ataque ${h.atk}  ·  Defesa ${h.def}  ·  Crítico ${Math.round((h.crit ?? 0) * 100)}%`, { tam: 22, peso: 'bold' })}
${texto(40, 395, `Arma: ${h.arma}`, { tam: 20, op: 0.9 })}
${texto(40, 422, `Armadura: ${h.armadura}${h.acessorio ? `  ·  ${h.acessorio}` : ''}`, { tam: 20, op: 0.9 })}`)
}

// i: { emoji, sprite (ex.: "itens/pocao"), nome, descricao, raridade, preco, bonus, etiqueta, corEtiqueta, cor (fundo; senão, a da raridade) }
export async function svgItem(i) {
    const cor = i.cor ?? CORES_RARIDADE[i.raridade] ?? '#566573'
    const linhas = quebrarLinhas(i.descricao, 30, 3)
    return moldura(cor, `${await emojiGrande(i.emoji, i.sprite)}
${i.preco !== undefined ? etiqueta(L - 40, 36, `${Number(i.preco).toLocaleString('pt-BR')} moedas`) : ''}
${i.raridade ? texto(340, 120, (NOMES_RARIDADE[i.raridade] ?? i.raridade).toUpperCase(), { tam: 20, peso: 'bold', op: 0.8 }) : ''}
${quebrarLinhas(i.nome, 20, 2).map((l, n) => texto(340, 165 + n * 46, l, { tam: 40, peso: 'bold' })).join('\n')}
${linhas.map((l, n) => texto(340, 255 + n * 32, l, { tam: 24, op: 0.9 })).join('\n')}
${i.bonus ? texto(340, 362, i.bonus, { tam: 26, peso: 'bold', cor: '#f9e79f' }) : ''}
${i.etiqueta ? etiqueta(L - 40, A - 76, i.etiqueta, i.corEtiqueta ?? '#1e8449') : ''}`)
}

// m: { emoji, nome (o sprite vem dele), nivel, hp, hpMax, recompensa, etiqueta, cor }
export async function svgMonstro(m) {
    return moldura(m.cor ?? '#7b241c', `${await emojiGrande(m.emoji, spriteDoMonstro(m.nome))}
${m.etiqueta ? etiqueta(L - 40, 36, m.etiqueta) : ''}
${quebrarLinhas(m.nome, 18, 2).map((l, n) => texto(340, 150 + n * 48, l, { tam: 44, peso: 'bold' })).join('\n')}
${m.nivel !== undefined ? texto(340, 250, `Nível ${m.nivel}`, { tam: 28, op: 0.9 }) : ''}
${barra(340, 300, 410, m.hp, m.hpMax, '#e74c3c', `Vida ${m.hp}/${m.hpMax}`)}
${m.recompensa ? texto(340, 380, m.recompensa, { tam: 24, peso: 'bold', cor: '#f9e79f' }) : ''}`)
}

// ---- SVG -> PNG (com cache) ----

// Sem o sharp (no Termux ele não instala), tenta o rsvg-convert do sistema (pkg install librsvg)
function rsvgConvert(svg) {
    return new Promise((resolve, reject) => {
        const p = spawn('rsvg-convert', ['--format', 'png'], { stdio: ['pipe', 'pipe', 'ignore'] })
        const partes = []
        p.stdout.on('data', (d) => partes.push(d))
        p.on('error', reject)
        p.on('close', (codigo) => (codigo === 0 ? resolve(Buffer.concat(partes)) : reject(new Error(`rsvg-convert saiu com ${codigo}`))))
        p.stdin.end(svg)
    })
}

let sharp
const cache = new Map()
export async function svgParaPng(svg) {
    const chave = createHash('sha1').update(svg).digest('hex')
    if (cache.has(chave)) return cache.get(chave)
    sharp ??= await import('sharp').then((m) => m.default, () => null)
    const png = sharp ? await sharp(Buffer.from(svg)).png({ compressionLevel: 8 }).toBuffer() : await rsvgConvert(svg)
    if (cache.size >= 150) cache.delete(cache.keys().next().value)
    cache.set(chave, png)
    return png
}

const seguro = (montar) => async (dados) => {
    try {
        return await svgParaPng(await montar(dados))
    } catch (e) {
        console.warn('[cartões] não consegui desenhar o cartão:', e.message)
        return null
    }
}
export const cartaoHeroi = seguro(svgHeroi)
export const cartaoItem = seguro(svgItem)
export const cartaoMonstro = seguro(svgMonstro)

// Blocos de desenho pros outros cartões (src/cartoesrpg.js)
export { esc, texto, barra, etiqueta, spriteBase64, imagemEmoji, seguro, FONTE, L as LARGURA, A as ALTURA }
