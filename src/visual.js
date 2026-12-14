// Peças de desenho compartilhadas pelos cartões (src/cartoes.js e src/cartoesrpg.js): moldura dourada com cantos,
// medidores com ícone e brilho, painéis, placas de título, selos de atributo, raios de fundo e pedestais.
// Tudo é SVG puro (sem fontes externas nem imagens além dos sprites), pra sair igual no sharp e no rsvg-convert.

export const FONTE = 'DejaVu Sans, Liberation Sans, Arial, sans-serif'
export const FONTE_TITULO = 'DejaVu Serif, Liberation Serif, Georgia, serif'

export const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Largura aproximada de um texto (DejaVu): serve pra dimensionar placas e pílulas sem medir de verdade
export const larguraTexto = (t, tam, negrito = true) => [...String(t ?? '')].reduce((s, c) => s + (/[mwMW]/.test(c) ? 1.0 : /[A-ZÀ-Ú0-9]/.test(c) ? (negrito ? 0.74 : 0.68) : /[ .,·:;il1|'!]/.test(c) ? 0.36 : negrito ? 0.66 : 0.6), 0) * tam

// Cores dos medidores e dos ícones
export const CORES = {
    vida: ['#ff7b6b', '#c0392b'], xp: ['#7fc8f8', '#1f6fb2'], energia: ['#ffe680', '#d4a20d'],
    ouro: ['#fff4c7', '#e6b94a', '#8a5a0b'], verde: ['#8ef0a8', '#1e8449'], roxo: ['#d7a6f5', '#7d3c98']
}

// Gradientes, filtros e texturas que todo cartão pode usar (vão num <defs> só)
export const DEFS = `
<linearGradient id="gOuro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${CORES.ouro[0]}"/><stop offset="0.45" stop-color="${CORES.ouro[1]}"/><stop offset="1" stop-color="${CORES.ouro[2]}"/></linearGradient>
<linearGradient id="gOuroH" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset="0.35" stop-color="#d9a636"/><stop offset="0.6" stop-color="#f7dc8a"/><stop offset="1" stop-color="#7a4d08"/></linearGradient>
${Object.entries(CORES).map(([n, [a, b]]) => `<linearGradient id="m-${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}
<linearGradient id="gPainel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#232338"/><stop offset="1" stop-color="#0c0c16"/></linearGradient>
<linearGradient id="gBrilho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
<linearGradient id="gFaixa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000000" stop-opacity="0"/><stop offset="0.35" stop-color="#05050b" stop-opacity="0.82"/><stop offset="1" stop-color="#05050b" stop-opacity="0.94"/></linearGradient>
<radialGradient id="gVinheta" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.7"/></radialGradient>
<radialGradient id="gPedestal" cx="0.5" cy="0.4" r="0.6"><stop offset="0" stop-color="#4a4a66"/><stop offset="1" stop-color="#14141f"/></radialGradient>
<filter id="sombra" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="3"/><feOffset dy="3" result="b"/><feComponentTransfer><feFuncA type="linear" slope="0.75"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="sombraSprite" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="5"/><feOffset dy="6"/><feComponentTransfer><feFuncA type="linear" slope="0.6"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="derrotado"><feColorMatrix type="matrix" values="0.21 0.72 0.07 0 0  0.21 0.72 0.07 0 0  0.21 0.72 0.07 0 0  0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="0.6"/><feFuncG type="linear" slope="0.6"/><feFuncB type="linear" slope="0.6"/></feComponentTransfer></filter>
<filter id="silhueta"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter>
<pattern id="pTrama" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="none"/><line x1="0" y1="0" x2="0" y2="6" stroke="#ffffff" stroke-opacity="0.035" stroke-width="2"/></pattern>`

// Ícones desenhados num quadro 24x24 (sem emoji: a fonte do SVG não tem emoji colorido)
const ICONES = {
    vida: '<path d="M12 21.5C5 16 1.5 12.6 1.5 8.2 1.5 5 4 2.6 7 2.6c2 0 3.8 1.1 5 2.8 1.2-1.7 3-2.8 5-2.8 3 0 5.5 2.4 5.5 5.6 0 4.4-3.5 7.8-10.5 13.3z"/>',
    xp: '<path d="M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z"/>',
    energia: '<path d="M14 1 3.5 13.5h7L9 23l11.5-13.5h-7z"/>',
    ataque: '<path d="M20.5 1.5 23 1l-.5 2.5L11 15l-2-2zM6.2 12.4l5.4 5.4-1.6 1.6-1.4-1.4-3.4 3.4.4 1.4-1.4 1.4L.6 20.6l1.4-1.4 1.4.4 3.4-3.4-1.4-1.4z"/>',
    defesa: '<path d="M12 1 21 4.5v6.3c0 5.6-3.8 10.2-9 12.2C6.8 21 3 16.4 3 10.8V4.5z"/>',
    critico: '<path d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zm0 3.2a7.3 7.3 0 1 1 0 14.6 7.3 7.3 0 0 1 0-14.6zm0 3.4a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8z" fill-rule="evenodd"/>',
    moeda: '<circle cx="12" cy="12" r="10.5"/><circle cx="12" cy="12" r="7" fill="#000" fill-opacity="0.22"/><path d="M10.2 7h3.6v10h-3.6z" fill="#fff" fill-opacity="0.55"/>',
    alvo: '<path d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zm0 3.5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 3.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" fill-rule="evenodd"/>',
    coroa: '<path d="M2 7l5 5 5-8 5 8 5-5-2 13H4z"/>',
    fogo: '<path d="M12 1c1 4.5 6.5 7 6.5 13A6.5 6.5 0 0 1 5.5 14c0-3 1.6-4.9 3-6.2.2 2.2 1 3.4 2.2 4C11 8.2 10.2 5 12 1z"/>',
    caveira: '<path d="M12 1.5C6.5 1.5 2.5 5.4 2.5 10.6c0 3 1.4 5.3 3.5 6.6V21h3v-2h1.6v2h2.8v-2H15v2h3v-3.8c2.1-1.3 3.5-3.6 3.5-6.6 0-5.2-4-9.1-9.5-9.1zM8 9.5a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6zm8 0a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z" fill-rule="evenodd"/>',
    seta: '<path d="M12 3l9 10h-6v8H9v-8H3z"/>'
}
export const COR_ICONE = { vida: '#ff6b5e', xp: '#6cc4ff', energia: '#ffd84a', ataque: '#ff9f68', defesa: '#7fb8ff', critico: '#ff7ad1', moeda: '#ffcf40', alvo: '#ffd27a', coroa: '#ffd84a', fogo: '#ff8a3d', caveira: '#e6e6e6', seta: '#58e07c' }

export function icone(nome, x, y, tam = 24, cor = COR_ICONE[nome] ?? '#ffffff') {
    const p = ICONES[nome]
    if (!p) return ''
    return `<g transform="translate(${x} ${y}) scale(${tam / 24})" fill="${cor}" stroke="#000000" stroke-opacity="0.55" stroke-width="${1.4 * 24 / tam}" stroke-linejoin="round" paint-order="stroke">${p}</g>`
}

// Texto. contorno: borda escura (pra ficar legível em cima de cenário); sombra: sombra suave embaixo
export function tx(x, y, t, { tam = 24, peso = 'bold', cor = '#ffffff', ancora = 'start', contorno = false, sombra = false, op = 1, fonte = FONTE, espaco = 0 } = {}) {
    const borda = contorno ? ` stroke="#000000" stroke-opacity="0.8" stroke-width="${Math.max(3, tam / 6)}" stroke-linejoin="round" paint-order="stroke"` : ''
    return `<text x="${x}" y="${y}" font-family="${fonte}" font-size="${tam}" font-weight="${peso}" fill="${cor}" fill-opacity="${op}" text-anchor="${ancora}"${espaco ? ` letter-spacing="${espaco}"` : ''}${borda}${sombra ? ' filter="url(#sombra)"' : ''}>${esc(t)}</text>`
}

// Título dourado em fonte serifada, com borda escura e sombra
export const titulo = (x, y, t, { tam = 40, ancora = 'start', cor = 'url(#gOuro)' } = {}) =>
    `<text x="${x}" y="${y}" font-family="${FONTE_TITULO}" font-size="${tam}" font-weight="bold" fill="${cor}" text-anchor="${ancora}" stroke="#1a0f00" stroke-width="${Math.max(3, tam / 9)}" stroke-linejoin="round" paint-order="stroke" filter="url(#sombra)">${esc(t)}</text>`

// Rótulo pequeno em maiúsculas e espaçado (cabeçalho de seção)
export const rotulo = (x, y, t, { cor = '#e9c46a', ancora = 'start', tam = 14, op = 0.95 } = {}) =>
    tx(x, y, String(t).toUpperCase(), { tam, cor, ancora, espaco: 1.6, op })

// Painel escuro com borda fina dourada e um filete de luz em cima
export function painel(x, y, w, h, { op = 0.86, raio = 14, borda = '#e6b94a', bordaOp = 0.45, fundo = 'url(#gPainel)' } = {}) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${raio}" fill="${fundo}" fill-opacity="${op}" stroke="${borda}" stroke-opacity="${bordaOp}" stroke-width="1.5"/>
<rect x="${x + 1.5}" y="${y + 1.5}" width="${w - 3}" height="${h - 3}" rx="${raio - 1.5}" fill="url(#pTrama)"/>
<line x1="${x + raio}" y1="${y + 2.5}" x2="${x + w - raio}" y2="${y + 2.5}" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1.5"/>`
}

// Medidor (vida, xp, energia...): ícone, rótulo à esquerda, número à direita e a barra com brilho e marcas de 10%
export function medidor(x, y, w, parte, total, { tipo = 'vida', rotulo: nome = '', valor, alt = 18, extra = '' } = {}) {
    const p = total > 0 ? Math.max(0, Math.min(1, parte / total)) : 0
    const cheio = Math.round((w - 4) * p)
    const marcas = Array.from({ length: 9 }, (_, i) => x + 2 + Math.round(((w - 4) * (i + 1)) / 10))
        .map((mx) => `<line x1="${mx}" y1="${y + 3}" x2="${mx}" y2="${y + alt - 3}" stroke="#000000" stroke-opacity="0.28" stroke-width="1.5"/>`).join('')
    const v = valor ?? `${Number(parte).toLocaleString('pt-BR')}/${Number(total).toLocaleString('pt-BR')}`
    return `${icone(tipo, x, y - 27, 20)}${tx(x + 26, y - 9, nome, { tam: 17, cor: '#e8e8f0' })}${extra ? tx(x + 30 + larguraTexto(nome, 17), y - 9, extra, { tam: 14, peso: 'normal', cor: '#b8b8c8' }) : ''}
${tx(x + w, y - 9, v, { tam: 17, ancora: 'end' })}
<rect x="${x}" y="${y}" width="${w}" height="${alt}" rx="${alt / 2}" fill="#07070d" stroke="#000000" stroke-width="2"/>
<rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${alt - 2}" rx="${alt / 2 - 1}" fill="none" stroke="#ffffff" stroke-opacity="0.1" stroke-width="1"/>
${cheio > 0 ? `<rect x="${x + 2}" y="${y + 2}" width="${Math.max(alt - 4, cheio)}" height="${alt - 4}" rx="${(alt - 4) / 2}" fill="url(#m-${CORES[tipo] ? tipo : 'vida'})"/>
<rect x="${x + 5}" y="${y + 3}" width="${Math.max(0, Math.max(alt - 4, cheio) - 6)}" height="${(alt - 4) / 2.6}" rx="${alt / 6}" fill="url(#gBrilho)"/>` : ''}
${marcas}`
}

// Barra simples sem rótulo (vida em cima de um lutador, por exemplo)
export function barrinha(x, y, w, parte, total, tipo = 'vida', alt = 12) {
    const p = total > 0 ? Math.max(0, Math.min(1, parte / total)) : 0
    const cheio = Math.round((w - 4) * p)
    return `<rect x="${x}" y="${y}" width="${w}" height="${alt}" rx="${alt / 2}" fill="#07070d" stroke="#000000" stroke-width="2"/>
${cheio > 0 ? `<rect x="${x + 2}" y="${y + 2}" width="${Math.max(alt - 4, cheio)}" height="${alt - 4}" rx="${(alt - 4) / 2}" fill="url(#m-${tipo})"/><rect x="${x + 4}" y="${y + 2.5}" width="${Math.max(0, cheio - 4)}" height="${(alt - 4) / 2.5}" rx="1.5" fill="url(#gBrilho)"/>` : ''}`
}

// Selo de atributo: ícone + número grande + nome pequeno, numa cápsula
export function selo(x, y, w, nome, valor, rotuloTexto) {
    return `<rect x="${x}" y="${y}" width="${w}" height="50" rx="12" fill="#000000" fill-opacity="0.45" stroke="#ffffff" stroke-opacity="0.12"/>
${icone(nome, x + 11, y + 13, 24)}
${tx(x + 44, y + 25, valor, { tam: 21 })}
${tx(x + 44, y + 42, String(rotuloTexto).toUpperCase(), { tam: 11, cor: '#b9b9cc', espaco: 1 })}`
}

// Pílula (etiqueta arredondada) alinhada pela direita em x, ou pela esquerda com { esquerda: true }
export function pilula(x, y, t, { cor = '#1e8449', tam = 17, esquerda = false, icone: ic, corTexto = '#ffffff' } = {}) {
    const w = larguraTexto(t, tam) + 28 + (ic ? tam + 6 : 0)
    const x0 = esquerda ? x : x - w
    const h = tam + 16
    return `<rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${cor}" stroke="#000000" stroke-opacity="0.5" stroke-width="2"/>
<rect x="${x0 + 3}" y="${y + 2}" width="${w - 6}" height="${h / 2 - 2}" rx="${h / 4}" fill="#ffffff" fill-opacity="0.16"/>
${ic ? icone(ic, x0 + 12, y + (h - tam) / 2, tam) : ''}${tx(x0 + 14 + (ic ? tam + 6 : 0), y + h / 2 + tam * 0.36, t, { tam, cor: corTexto })}`
}

// Placa de título: faixa escura com pontas em V e bordas douradas, texto dourado no meio
export function placa(cx, y, t, { tam = 24, minimo = 160 } = {}) {
    const w = Math.max(minimo, larguraTexto(t, tam) * 0.98 + 64)
    const h = tam + 22
    const x0 = cx - w / 2
    const x1 = cx + w / 2
    const m = y + h / 2
    return `<path d="M${x0 - 14} ${y} H${x1 + 14} L${x1} ${m} L${x1 + 14} ${y + h} H${x0 - 14} L${x0} ${m} Z" fill="#1a0f08" fill-opacity="0.92" stroke="url(#gOuro)" stroke-width="2.5" stroke-linejoin="round" filter="url(#sombra)"/>
<path d="M${x0 + 4} ${y + 5} H${x1 - 4} M${x0 + 4} ${y + h - 5} H${x1 - 4}" stroke="#e6b94a" stroke-opacity="0.35" stroke-width="1"/>
<text x="${cx}" y="${m + tam * 0.36}" font-family="${FONTE_TITULO}" font-size="${tam}" font-weight="bold" fill="url(#gOuro)" text-anchor="middle" letter-spacing="1">${esc(t)}</text>`
}

// Raios de luz girando em volta de um ponto (fundo de item raro, subida de nível, vitória)
export function raios(cx, cy, r, cor = '#ffe9a8', { n = 16, op = 0.22, id = 'r' } = {}) {
    const gid = `gRaio-${id}`
    const fatias = Array.from({ length: n }, (_, i) => {
        const a0 = (i * 2 * Math.PI) / n
        const a1 = a0 + Math.PI / n
        return `M${cx} ${cy} L${(cx + r * Math.cos(a0)).toFixed(1)} ${(cy + r * Math.sin(a0)).toFixed(1)} L${(cx + r * Math.cos(a1)).toFixed(1)} ${(cy + r * Math.sin(a1)).toFixed(1)} Z`
    }).join(' ')
    return `<radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${cor}" stop-opacity="${op * 2.4}"/><stop offset="0.5" stop-color="${cor}" stop-opacity="${op}"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></radialGradient>
<circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="url(#${gid})"/>
<path d="${fatias}" fill="url(#${gid})"/>`
}

// Pedestal de pedra embaixo de um sprite (elipse com borda e sombra)
export const pedestal = (cx, cy, rx, cor = '#e6b94a') =>
    `<ellipse cx="${cx}" cy="${cy + 6}" rx="${rx + 8}" ry="${rx / 4.2 + 4}" fill="#000000" fill-opacity="0.45"/>
<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx / 4.2}" fill="url(#gPedestal)" stroke="${cor}" stroke-opacity="0.6" stroke-width="2"/>
<ellipse cx="${cx}" cy="${cy - 2}" rx="${rx * 0.7}" ry="${rx / 7}" fill="#ffffff" fill-opacity="0.06"/>`

// Ornamento dos cantos da moldura (um L com uma pedrinha)
function canto(x, y, sx, sy, cor) {
    const t = `translate(${x} ${y}) scale(${sx} ${sy})`
    return `<g transform="${t}"><path d="M0 46 V10 Q0 0 10 0 H46" fill="none" stroke="url(#gOuroH)" stroke-width="4" stroke-linecap="round"/>
<path d="M8 34 V14 Q8 8 14 8 H34" fill="none" stroke="#e6b94a" stroke-opacity="0.55" stroke-width="1.5"/>
<path d="M14 14 l6 -6 l6 6 l-6 6 z" transform="translate(-4 -4)" fill="${cor}" stroke="#2b1a00" stroke-width="1.5"/></g>`
}

// Moldura do cartão inteiro: borda dourada dupla, cantos e a vinheta escura nas bordas
export function moldura(L, A, { gema = '#c0392b', vinheta = true } = {}) {
    const m = 7
    return `${vinheta ? `<rect width="${L}" height="${A}" fill="url(#gVinheta)"/>` : ''}
<rect x="2" y="2" width="${L - 4}" height="${A - 4}" rx="20" fill="none" stroke="#000000" stroke-width="6"/>
<rect x="${m}" y="${m}" width="${L - 2 * m}" height="${A - 2 * m}" rx="16" fill="none" stroke="url(#gOuroH)" stroke-width="3"/>
<rect x="${m + 6}" y="${m + 6}" width="${L - 2 * m - 12}" height="${A - 2 * m - 12}" rx="12" fill="none" stroke="#e6b94a" stroke-opacity="0.3" stroke-width="1"/>
${canto(m + 3, m + 3, 1, 1, gema)}${canto(L - m - 3, m + 3, -1, 1, gema)}${canto(m + 3, A - m - 3, 1, -1, gema)}${canto(L - m - 3, A - m - 3, -1, -1, gema)}`
}

// Moldura de retrato/slot: quadro escuro com borda na cor pedida (raridade, por exemplo)
export function quadro(x, y, w, h, cor = '#e6b94a', { raio = 12, brilho = true } = {}) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${raio}" fill="#0a0a12" fill-opacity="0.85" stroke="#000000" stroke-width="4"/>
${brilho ? `<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="${raio - 2}" fill="${cor}" fill-opacity="0.14"/>` : ''}
<rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${h - 2}" rx="${raio - 1}" fill="none" stroke="${cor}" stroke-width="2.5"/>`
}
