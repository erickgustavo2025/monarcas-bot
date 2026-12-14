// Cartões em imagem (herói, item, monstro) pra ir em cima dos botões e nos carrosséis.
// Monta um SVG e o sharp transforma em PNG. O desenho grande da esquerda é um sprite de src/sprites (pixel art do
// Dungeon Crawl, CC0); se faltar o arquivo, sai um escudo com "?". Se algo falhar (sem sharp, como no Termux, se
// também não houver rsvg-convert), as funções devolvem null e a mensagem vai sem imagem.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFS, FONTE, FONTE_TITULO, esc, tx, titulo, rotulo, painel, medidor, selo, pilula, placa, raios, pedestal, moldura, quadro, icone, larguraTexto } from './visual.js'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PASTA_SPRITES = path.join(RAIZ, 'src', 'sprites')
const L = 800
const A = 450

export const CORES_CLASSE = { guerreiro: '#c0392b', mago: '#8e44ad', arqueiro: '#27ae60', ladino: '#34495e', clerigo: '#d4a017' }
export const CORES_RARIDADE = { comum: '#7f8c8d', raro: '#2471a3', epico: '#7d3c98', lendario: '#d68910', mitico: '#b03a2e', secreto: '#0e8a7a' }
// Cor clara de cada raridade (raios atrás do item e borda dos quadros)
export const LUZ_RARIDADE = { comum: '#d5dbdb', raro: '#7fb3ff', epico: '#d7a6f5', lendario: '#ffd36b', mitico: '#ff8f80', secreto: '#7dfff0' }
export const NOMES_RARIDADE = { comum: 'Comum', raro: 'Raro', epico: 'Épico', lendario: 'Lendário', mitico: 'Mítico', secreto: 'Secreto' }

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

// Quando falta o sprite: um escudo escuro com "?", nunca um emoji (emoji fazendo papel de boneco fica amador)
function semDesenho(x, y, tam) {
    const c = tam / 2
    return `<g transform="translate(${x} ${y}) scale(${tam / 100})"><path d="M50 8 L86 20 L86 50 C86 72 70 86 50 94 C30 86 14 72 14 50 L14 20 Z" fill="#000000" fill-opacity="0.45" stroke="#e6b94a" stroke-opacity="0.6" stroke-width="3"/></g>
<text x="${x + c}" y="${y + c + tam * 0.16}" font-family="${FONTE_TITULO}" font-size="${tam * 0.42}" font-weight="bold" fill="#e6b94a" fill-opacity="0.8" text-anchor="middle">?</text>`
}

// Esqueleto de todo cartão: <svg>, os <defs> comuns, o conteúdo e a moldura dourada por cima
export const cartao = (conteudo, { defs = '', gema = '#c0392b', vinheta = true } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">
<defs>${DEFS}${defs}</defs>
<rect width="${L}" height="${A}" fill="#0d0d16"/>
${conteudo}
${moldura(L, A, { gema, vinheta })}
</svg>`

// Fundo liso dos cartões sem cenário: degradê na cor pedida, uma luz atrás do desenho e a trama fina
const fundoCor = (cor, cx = 170, cy = 215) => `<linearGradient id="fundo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cor}"/><stop offset="0.65" stop-color="#15121f"/><stop offset="1" stop-color="#0b0a12"/></linearGradient>
<radialGradient id="luz" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="330"><stop offset="0" stop-color="#ffffff" stop-opacity="0.16"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`
const camadasFundo = `<rect width="${L}" height="${A}" fill="url(#fundo)"/><rect width="${L}" height="${A}" fill="url(#luz)"/><rect width="${L}" height="${A}" fill="url(#pTrama)"/>`

// Mantidos pros cartões antigos de fora (texto simples, barra, etiqueta)
const texto = (x, y, t, { tam = 26, peso = 'normal', cor = '#ffffff', op = 1, ancora = 'start' } = {}) => tx(x, y, t, { tam, peso, cor, op, ancora })
const barra = (x, y, largura, parte, total, cor, nome) => medidor(x, y, largura, parte, total, { tipo: cor === '#3498db' ? 'xp' : cor === '#f1c40f' ? 'energia' : 'vida', rotulo: nome, valor: '' })
const etiqueta = (x, y, t, cor = '#000000') => pilula(x, y, t, { cor, tam: 18 })

// Sprite "pasta/nome" (ex.: "itens/pocao", "monstros/goblin") em base64, ou null se não tiver arquivo. Os PNG já
// vêm em 224x224 ampliados sem suavizar, e são desenhados nesse mesmo tamanho pra nada borrar.
const sprites = new Map()
async function spriteBase64(nome) {
    if (!nome || !/^[a-z]+\/[a-z0-9_]+$/.test(nome)) return null
    if (!sprites.has(nome)) sprites.set(nome, await readFile(path.join(PASTA_SPRITES, `${nome}.png`)).then((b) => b.toString('base64')).catch(() => null))
    return sprites.get(nome)
}
const TAM_SPRITE = 224

// Desenho grande da esquerda: raios na cor pedida, pedestal e o sprite com sombra (ou o escudo com "?")
async function desenhoGrande(sprite, luz = '#ffe9a8', { cx = 170, cy = 205 } = {}) {
    const b64 = await spriteBase64(sprite)
    const desenho = b64
        ? `<image x="${cx - TAM_SPRITE / 2}" y="${cy - TAM_SPRITE / 2}" width="${TAM_SPRITE}" height="${TAM_SPRITE}" filter="url(#sombraSprite)" image-rendering="optimizeSpeed" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${b64}"/>`
        : semDesenho(cx - 110, cy - 110, 220)
    return `${raios(cx, cy, 230, luz, { id: 'grande' })}${pedestal(cx, cy + 118, 100)}${desenho}`
}

// Nome do sprite de um monstro pelo nome dele ("Golem de Pedra" -> "monstros/golem_de_pedra"; "Gorgath, o Rei" -> "monstros/gorgath_o_rei")
export const spriteDoMonstro = (nome) => `monstros/${String(nome ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')}`

// Título que encolhe pra caber na largura
const tamQueCabe = (t, largura, max, min = 20) => Math.max(min, Math.min(max, Math.floor(largura / (String(t).length * 0.66))))

// ---- os três tipos ----

// h: { nome, classe (o sprite vem dela), emoji, nivel, hp, hpMax, xp, xpMax, energia, energiaMax, atk, def, crit, arma, armadura, acessorio, clan }
export async function svgHeroi(h) {
    const cor = CORES_CLASSE[h.classe] ?? '#555555'
    const classe = `${h.classe[0].toUpperCase()}${h.classe.slice(1)}`
    const b64 = await spriteBase64(`classes/${h.classe}`)
    const equip = [['ataque', h.arma], ['defesa', h.armadura], ['coroa', h.acessorio ?? 'Sem acessório']]
    return cartao(`${camadasFundo}
${quadro(34, 34, 256, 306, cor)}
<g clip-path="url(#recorteRetrato)">${raios(162, 180, 260, '#fff1c4', { id: 'heroi', op: 0.16 })}</g>
${pedestal(162, 300, 96)}
${b64 ? `<image x="50" y="68" width="224" height="224" filter="url(#sombraSprite)" image-rendering="optimizeSpeed" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${b64}"/>` : semDesenho(62, 80, 200)}
${placa(162, 352, classe, { tam: 22, minimo: 170 })}
${titulo(318, 80, h.nome, { tam: tamQueCabe(h.nome, 440, 38) })}
${pilula(318, 98, `Nível ${h.nivel}`, { cor: '#6e4a06', tam: 16, esquerda: true, icone: 'xp' })}${[h.renascimentos ? [`★${h.renascimentos}`, '#5b2c8a'] : null, h.clan ? [`[${h.clan}]`, '#1f2d3d'] : null].filter(Boolean).reduce((acc, [t, cor]) => ({ x: acc.x + larguraTexto(t, 16) + 40, svg: acc.svg + pilula(acc.x, 98, t, { cor, tam: 16, esquerda: true }) }), { x: 318 + larguraTexto(`Nível ${h.nivel}`, 16) + 62, svg: '' }).svg}
${medidor(318, 168, 446, h.hp, h.hpMax, { tipo: 'vida', rotulo: 'Vida' })}
${medidor(318, 218, 446, h.xp, h.xpMax, { tipo: 'xp', rotulo: 'Experiência' })}
${medidor(318, 268, 446, h.energia, h.energiaMax, { tipo: 'energia', rotulo: 'Energia' })}
${selo(318, 296, 142, 'ataque', h.atk, 'Ataque')}${selo(470, 296, 142, 'defesa', h.def, 'Defesa')}${selo(622, 296, 142, 'critico', `${Math.round((h.crit ?? 0) * 100)}%`, 'Crítico')}
${painel(318, 358, 446, 62, { op: 0.7 })}
${equip.map(([ic, nome], i) => {
        const x = 330 + (i % 2) * 218
        const y = i < 2 ? 372 : 398
        return `${icone(ic, x, y, 18)}${tx(x + 25, y + 15, String(nome ?? '').slice(0, 22), { tam: 15, peso: 'normal', cor: i === 2 && !h.acessorio ? '#8a8a9a' : '#ececf4' })}`
    }).join('')}`, { gema: cor, defs: `${fundoCor(cor, 162, 190)}<clipPath id="recorteRetrato"><rect x="36" y="36" width="252" height="302" rx="11"/></clipPath>` })
}

// i: { emoji, sprite (ex.: "itens/pocao"), nome, descricao, raridade, preco, bonus, etiqueta, corEtiqueta, cor (fundo; senão, a da raridade) }
export async function svgItem(i) {
    const cor = i.cor ?? CORES_RARIDADE[i.raridade] ?? '#566573'
    const luz = LUZ_RARIDADE[i.raridade] ?? '#ffe9a8'
    const nome = quebrarLinhas(i.nome, 18, 2)
    const tamNome = nome.length > 1 ? 34 : tamQueCabe(i.nome, 420, 40)
    const yDesc = 118 + nome.length * (tamNome + 8) + 26
    const linhas = quebrarLinhas(i.descricao, 34, nome.length > 1 ? 2 : 3)
    return cartao(`${camadasFundo}
${await desenhoGrande(i.sprite, luz)}
${i.preco !== undefined ? pilula(L - 34, 32, `${Number(i.preco).toLocaleString('pt-BR')} moedas`, { cor: '#3a2604', icone: 'moeda', corTexto: '#ffe9a8' }) : ''}
${i.raridade ? pilula(340, 70, (NOMES_RARIDADE[i.raridade] ?? i.raridade).toUpperCase(), { cor: CORES_RARIDADE[i.raridade] ?? cor, tam: 14, esquerda: true, icone: 'xp' }) : ''}
${nome.map((l, n) => titulo(340, 118 + (n + 1) * (tamNome + 8) - 8, l, { tam: tamNome })).join('\n')}
<path d="M340 ${yDesc - 16} H560" stroke="#e6b94a" stroke-opacity="0.8" stroke-width="2"/><path d="M566 ${yDesc - 16} l6 -6 l6 6 l-6 6 z" fill="#e6b94a"/><path d="M584 ${yDesc - 16} H740" stroke="#e6b94a" stroke-opacity="0.35" stroke-width="1"/>
${linhas.map((l, n) => tx(340, yDesc + 14 + n * 30, l, { tam: 21, peso: 'normal', cor: '#e4e2ee' })).join('\n')}
${i.bonus ? `${painel(332, 328, 432, 50, { op: 0.75, borda: luz, bordaOp: 0.6 })}${icone('seta', 346, 341, 22)}${tx(378, 361, i.bonus, { tam: Math.min(22, Math.floor(380 / (String(i.bonus).length * 0.62))), cor: '#ffe9a8' })}` : ''}
${i.etiqueta ? pilula(L - 34, A - 70, i.etiqueta, { cor: i.corEtiqueta ?? '#1e8449' }) : ''}`, { gema: luz, defs: fundoCor(cor) })
}

// m: { emoji, nome (o sprite vem dele), nivel, hp, hpMax, recompensa, etiqueta, cor }
export async function svgMonstro(m) {
    const cor = m.cor ?? '#7b241c'
    const nome = quebrarLinhas(m.nome, 18, 2)
    const tamNome = nome.length > 1 ? 36 : tamQueCabe(m.nome, 420, 44)
    return cartao(`${camadasFundo}
${await desenhoGrande(spriteDoMonstro(m.nome), '#ff8a6b')}
${m.etiqueta ? pilula(L - 34, 32, m.etiqueta, { cor: '#000000', icone: 'caveira' }) : ''}
${rotulo(340, 104, 'Inimigo', { cor: '#ff9b85' })}
${nome.map((l, n) => titulo(340, 104 + (n + 1) * (tamNome + 6), l, { tam: tamNome })).join('\n')}
${m.nivel !== undefined ? pilula(340, 190 + (nome.length - 1) * 40, `Nível ${m.nivel}`, { cor: '#5b1a12', tam: 16, esquerda: true, icone: 'caveira' }) : ''}
${medidor(340, 290, 420, m.hp, m.hpMax, { tipo: 'vida', rotulo: 'Vida' })}
${m.recompensa ? `${painel(332, 326, 432, 54, { op: 0.75 })}${icone('moeda', 346, 341, 24)}${tx(380, 361, m.recompensa, { tam: Math.min(21, Math.floor(370 / (String(m.recompensa).length * 0.62))), cor: '#ffe9a8' })}` : ''}`, { gema: '#ff6b5e', defs: fundoCor(cor) })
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
export { esc, texto, barra, etiqueta, spriteBase64, semDesenho, seguro, FONTE, L as LARGURA, A as ALTURA }
