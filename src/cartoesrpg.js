// Cartões do RPG novo (!rpg): o lugar onde o herói está, a fala de um NPC, o resultado de uma luta, o mapa, a jornada,
// os rankings, o "subiu de nível" e o equipamento. Usam os cenários de src/sprites/lugares, os retratos de
// src/sprites/npcs e os sprites de classes e monstros; o que não tiver arquivo vira um escudo com "?" (ou some, no
// caso de enfeites). As peças de desenho (moldura, medidores, placas...) vêm de src/visual.js.
import { spriteBase64, semDesenho, seguro, quebrarLinhas, spriteDoMonstro, cartao, CORES_RARIDADE, LUZ_RARIDADE, NOMES_RARIDADE, LARGURA as L, ALTURA as A } from './cartoes.js'
import { ATRIBUTOS, RARIDADES as RARIDADES_ORDEM } from './loot.js'
import { tx, titulo, rotulo, painel, medidor, barrinha, selo, pilula, placa, raios, pedestal, quadro, icone, larguraTexto, FONTE_TITULO } from './visual.js'

// Sprite de pixel art (sem suavizar). espelhar: vira pro outro lado; silhueta: só a sombra preta (monstro não visto);
// derrotado: cinza e mais escuro (transparente se misturava com o cenário); sombra: sombra suave embaixo
async function sprite(nome, x, y, tam, { espelhar = false, silhueta = false, derrotado = false, op = 1, sombra = false } = {}) {
    const b64 = await spriteBase64(nome)
    if (!b64) return ''
    const virar = espelhar ? ` transform="translate(${2 * x + tam} 0) scale(-1 1)"` : ''
    const filtro = silhueta ? 'silhueta' : derrotado ? 'derrotado' : sombra ? 'sombraSprite' : ''
    const img = `<image x="${x}" y="${y}" width="${tam}" height="${tam}" opacity="${op}"${virar}${filtro ? ` filter="url(#${filtro})"` : ''} image-rendering="optimizeSpeed" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${b64}"/>`
    // A sombra vai num <g> à parte quando o sprite também é cinza (um filtro por elemento)
    return derrotado && sombra ? `<g filter="url(#sombraSprite)">${img}</g>` : img
}
const spriteOuVazio = async (nome, x, y, tam, opcoes) => (await sprite(nome, x, y, tam, opcoes)) || semDesenho(x + tam * 0.15, y + tam * 0.15, tam * 0.7)

// Cenário de fundo (ou um degradê na cor do lugar)
async function fundo(cenario, cor = '#34495e') {
    const b64 = await spriteBase64(cenario)
    if (b64) return `<image x="0" y="0" width="${L}" height="${A}" preserveAspectRatio="xMidYMid slice" image-rendering="optimizeSpeed" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${b64}"/>`
    return `<rect width="${L}" height="${A}" fill="${cor}"/><rect width="${L}" height="${A}" fill="url(#escurecer)"/>`
}
const ESCURECER = '<linearGradient id="escurecer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.1"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/></linearGradient>'

// Fundo liso de cartão sem cenário: degradê da cor pro escuro, com uma luz e a trama fina
const degrade = (cor, { cx = 0.25, cy = 0.45 } = {}) => ({
    defs: `<radialGradient id="fundoCor" cx="${cx}" cy="${cy}" r="0.95"><stop offset="0" stop-color="${cor}"/><stop offset="0.7" stop-color="#14111d"/><stop offset="1" stop-color="#09080f"/></radialGradient>`,
    camadas: `<rect width="${L}" height="${A}" fill="url(#fundoCor)"/><rect width="${L}" height="${A}" fill="url(#pTrama)"/>`
})

// Sem *negrito* do WhatsApp e sem emoji (a fonte do SVG não desenha emoji colorido: ficaria um buraco)
const semMarkdown = (t) => String(t ?? '').replace(/[*_~]/g, '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]️?(‍[\p{Extended_Pictographic}]️?)*/gu, '').replace(/\s{2,}/g, ' ').trim()
const maiuscula = (t) => `${t[0].toUpperCase()}${t.slice(1)}`
const tamQueCabe = (t, largura, max, min = 16, fator = 0.66) => Math.max(min, Math.min(max, Math.floor(largura / (Math.max(1, String(t).length) * fator))))

// Pedaços de uma recompensa ("+210 XP · +190 moedas") viram selinhos com ícone
function iconeDoTrecho(t) {
    if (/xp/i.test(t)) return 'xp'
    if (/moeda/i.test(t)) return 'moeda'
    if (/vit[oó]ria/i.test(t)) return 'coroa'
    if (/po[cç]/i.test(t)) return 'vida'
    if (/energia/i.test(t)) return 'energia'
    return 'seta'
}
function trechos(texto, x, y, larguraMax, { centro = false } = {}) {
    const partes = semMarkdown(texto).split(/\s*·\s*/).filter(Boolean)
    let tam = 20
    const largura = (t) => partes.reduce((s, p) => s + larguraTexto(p, t) + t + 34, 0) - 12
    while (tam > 13 && largura(tam) > larguraMax) tam--
    let cx = centro ? x - Math.min(largura(tam), larguraMax) / 2 : x
    return partes.map((p) => {
        const w = larguraTexto(p, tam) + tam + 22
        const s = `<rect x="${cx}" y="${y}" width="${w}" height="${tam + 18}" rx="${(tam + 18) / 2}" fill="#000000" fill-opacity="0.55" stroke="#e6b94a" stroke-opacity="0.45" stroke-width="1.5"/>
${icone(iconeDoTrecho(p), cx + 9, y + 9, tam)}${tx(cx + tam + 14, y + tam + 4, p, { tam, cor: '#ffe9a8' })}`
        cx += w + 12
        return s
    }).join('\n')
}

// ---- lugar: onde o herói está ----
// d: { lugar: { nome, cenario, cor }, heroi: { nome, classe, nivel, hp, hpMax, xp, xpMax, energia, energiaMax, energiaCheia },
//      objetivo: { texto } }
export async function svgLugar(d) {
    const h = d.heroi
    const objetivo = d.objetivo ? quebrarLinhas(semMarkdown(d.objetivo.texto), 42, 2) : []
    return cartao(`${await fundo(d.lugar.cenario, d.lugar.cor)}
<rect width="${L}" height="${A}" fill="url(#escurecer)"/>
${placa(L / 2, 20, d.lugar.nome, { tam: 22 })}
${pedestal(152, 392, 92)}${await sprite(`classes/${h.classe}`, 40, 160, 224, { sombra: true })}
${painel(300, 84, 468, 340)}
${titulo(324, 126, h.nome, { tam: tamQueCabe(h.nome, 300, 30) })}
${pilula(L - 46, 100, `${maiuscula(h.classe)} · Nv ${h.nivel}${h.renascimentos ? ` · ★${h.renascimentos}` : ''}`, { cor: '#4a3208', tam: 14 })}
${medidor(324, 172, 420, h.hp, h.hpMax, { tipo: 'vida', rotulo: 'Vida' })}
${medidor(324, 224, 420, h.xp, h.xpMax, { tipo: 'xp', rotulo: 'Experiência' })}
${medidor(324, 276, 420, h.energia, h.energiaMax, { tipo: 'energia', rotulo: 'Energia', extra: h.energiaCheia ? `cheia em ${h.energiaCheia}` : '' })}
${objetivo.length ? `<line x1="324" y1="314" x2="744" y2="314" stroke="#e6b94a" stroke-opacity="0.3"/>
${icone('alvo', 324, 330, 18)}${rotulo(350, 344, 'Próximo objetivo')}
${objetivo.map((l, n) => tx(324, 374 + n * 26, l, { tam: 19, peso: 'normal', cor: '#ecebf3' })).join('\n')}` : ''}`, { defs: ESCURECER, gema: '#3fa34d' })
}

// ---- fala de um NPC ----
// d: { cenario, cor, npc: { nome, emoji, retrato }, fala }
export async function svgNpc(d) {
    const linhas = quebrarLinhas(semMarkdown(d.fala), 32, 7)
    const topo = 212 - linhas.length * 16
    return cartao(`${await fundo(d.cenario, d.cor)}
<rect width="${L}" height="${A}" fill="#000000" fill-opacity="0.4"/>
${quadro(38, 54, 260, 260, '#e6b94a', { raio: 16 })}
<rect x="44" y="60" width="248" height="248" rx="12" fill="url(#luzRetrato)"/>
${await spriteOuVazio(d.npc.retrato, 56, 72, 224, { sombra: true })}
${placa(168, 330, d.npc.nome, { tam: tamQueCabe(d.npc.nome, 230, 22, 14, 0.62), minimo: 200 })}
<path d="M334 178 L300 198 L334 214 Z" fill="#f6e9c8" stroke="#5c3d12" stroke-width="3" stroke-linejoin="round"/>
<rect x="330" y="50" width="436" height="320" rx="22" fill="url(#pergaminhoFala)" stroke="#5c3d12" stroke-width="3"/>
<rect x="340" y="60" width="416" height="300" rx="16" fill="none" stroke="#8a6a2c" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="2 5"/>
<path d="M334 180 L334 212" stroke="#f6e9c8" stroke-width="4"/>
<text x="356" y="120" font-family="${FONTE_TITULO}" font-size="90" font-weight="bold" fill="#8a6a2c" fill-opacity="0.18">“</text>
${linhas.map((l, n) => tx(362, topo + n * 34, l, { tam: 22, peso: 'normal', cor: '#2c2416' })).join('\n')}`, {
        defs: `<linearGradient id="pergaminhoFala" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf5df"/><stop offset="1" stop-color="#e9d6a8"/></linearGradient>
<radialGradient id="luzRetrato" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="${d.cor ?? '#7e5109'}" stop-opacity="0.75"/><stop offset="1" stop-color="#0a0a12" stop-opacity="0"/></radialGradient>`,
        gema: '#e6b94a'
    })
}

// ---- resultado de uma luta automática ----
// d: { cenario, cor, heroi: { classe, nome, hp, hpMax }, monstro: { nome, emoji, hp, hpMax }, venceu, recompensa (texto),
//      drop: { sprite, nome }?, novo (primeira vez no bestiário), subiu }
export async function svgResultado(d) {
    const nomeLutador = (x, nome, hp, hpMax, nivel) => `${painel(x, 96, 210, 54, { op: 0.8 })}
${tx(x + 105, 118, quebrarLinhas(nome, 24, 1)[0] ?? '', { tam: tamQueCabe(quebrarLinhas(nome, 24, 1)[0] ?? '', 190, 17, 12, 0.62), ancora: 'middle' })}${nivel ? pilula(x + 206, 70, `Nv ${nivel}`, { cor: "#5b1a12", tam: 12 }) : ''}
${barrinha(x + 12, 128, 186, hp, hpMax, 'vida', 12)}`
    const larguraDrop = d.drop ? larguraTexto(d.drop.nome, 16) + 100 : 0
    return cartao(`${await fundo(d.cenario, d.cor)}
<rect width="${L}" height="${A}" fill="#000000" fill-opacity="${d.venceu ? 0.22 : 0.42}"/>
${d.venceu ? raios(L / 2, 58, 220, '#ffe08a', { id: 'vit', n: 20, op: 0.2 }) : ''}
${titulo(L / 2, 76, d.venceu ? 'VITÓRIA!' : 'DERROTA', { tam: 50, ancora: 'middle', cor: d.venceu ? 'url(#gOuro)' : 'url(#gSangue)' })}
${d.novo ? pilula(30, 28, 'BESTIÁRIO +1', { cor: '#1e6b3a', tam: 14, esquerda: true, icone: 'xp' }) : ''}${d.subiu ? pilula(L - 30, 28, `NÍVEL ${d.subiu}!`, { cor: '#8a5a0b', tam: 14, icone: 'seta' }) : ''}
${nomeLutador(64, d.heroi.nome, d.heroi.hp, d.heroi.hpMax)}${nomeLutador(526, d.monstro.nome, d.monstro.hp, d.monstro.hpMax, d.monstro.nivel)}
${pedestal(170, 352, 88, d.venceu ? '#e6b94a' : '#7f8c8d')}${await sprite(`classes/${d.heroi.classe}`, 58, 124, 224, { derrotado: !d.venceu, sombra: true })}
${pedestal(630, 352, 88, d.venceu ? '#7f8c8d' : '#c0392b')}${await spriteOuVazio(spriteDoMonstro(d.monstro.sprite ?? d.monstro.nome), 518, 124, 224, { espelhar: true, derrotado: d.venceu, sombra: true })}
<circle cx="${L / 2}" cy="236" r="36" fill="#0b0b14" fill-opacity="0.9" stroke="url(#gOuroH)" stroke-width="3"/>
<circle cx="${L / 2}" cy="236" r="29" fill="none" stroke="#e6b94a" stroke-opacity="0.35"/>
<text x="${L / 2}" y="248" font-family="${FONTE_TITULO}" font-size="32" font-weight="bold" fill="url(#gOuro)" text-anchor="middle">VS</text>
<rect x="0" y="352" width="${L}" height="${A - 352}" fill="url(#gFaixa)"/>
${trechos(d.recompensa, d.drop ? 34 : L / 2, 386, d.drop ? 730 - larguraDrop - 34 : 700, { centro: !d.drop })}
${d.drop ? `${quadro(L - 108, 370, 70, 70, '#e6b94a', { raio: 10 })}${await sprite(d.drop.sprite, L - 104, 374, 62)}
${rotulo(L - 118, 396, 'Drop', { ancora: 'end', tam: 12 })}${tx(L - 118, 418, d.drop.nome, { tam: 16, ancora: 'end' })}` : ''}`, {
        defs: '<linearGradient id="gSangue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a8a"/><stop offset="0.5" stop-color="#d63a2a"/><stop offset="1" stop-color="#6e1009"/></linearGradient>',
        gema: d.venceu ? '#e6b94a' : '#c0392b'
    })
}

// ---- mapa ----
// d: { lugares: [{ id, nome, cenario, aberto, atual }], heroi: { classe } }
const POSICOES = { vila: [110, 322], floresta: [238, 176], minas: [376, 318], brejo: [512, 172], picos: [640, 314], castelo: [714, 168] }
export async function svgMapa(d) {
    const pontos = d.lugares.map((l) => POSICOES[l.id]).filter(Boolean)
    const linha = pontos.map((p) => p.join(',')).join(' ')
    const trilha = `<polyline points="${linha}" fill="none" stroke="#3b2308" stroke-opacity="0.35" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
<polyline points="${linha}" fill="none" stroke="#7e5109" stroke-width="6" stroke-dasharray="14 10" stroke-linecap="round"/>`
    const nos = []
    const recortes = []
    for (const l of d.lugares) {
        const [x, y] = POSICOES[l.id] ?? [0, 0]
        const r = l.atual ? 62 : 54
        recortes.push(`<clipPath id="c-${l.id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>`)
        const b64 = await spriteBase64(l.cenario)
        const imagem = b64 ? `<image x="${x - r * 1.8}" y="${y - r}" width="${r * 3.6}" height="${r * 2}" clip-path="url(#c-${l.id})" preserveAspectRatio="xMidYMid slice" image-rendering="optimizeSpeed" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${b64}"${l.aberto ? '' : ' filter="url(#derrotado)"'}/>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="#566573"/>`
        const cadeado = l.aberto ? '' : `<circle cx="${x}" cy="${y}" r="${r}" fill="#1b1b1b" fill-opacity="0.45"/>
<path d="M ${x - 12} ${y - 2} v -9 a 12 12 0 0 1 24 0 v 9" fill="none" stroke="#d5d8dc" stroke-width="6"/>
<rect x="${x - 19}" y="${y - 3}" width="38" height="28" rx="5" fill="#d5d8dc" stroke="#1b1b1b" stroke-width="2"/><circle cx="${x}" cy="${y + 9}" r="4" fill="#1b1b1b"/>`
        const nome = l.nome.split(' ')[0]
        const wn = larguraTexto(nome, 15) + 22
        nos.push(`<circle cx="${x}" cy="${y + 4}" r="${r + 6}" fill="#3b2308" fill-opacity="0.35"/>
${l.atual ? `<circle cx="${x}" cy="${y}" r="${r + 18}" fill="url(#brilhoMapa)"/>` : ''}${imagem}${cadeado}
<circle cx="${x}" cy="${y}" r="${r + 2}" fill="none" stroke="#2b1a05" stroke-width="5"/>
<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${l.aberto ? 'url(#gOuroH)' : '#8d8d8d'}" stroke-width="${l.atual ? 5 : 4}"/>
<rect x="${x - wn / 2}" y="${y + r + 6}" width="${wn}" height="26" rx="6" fill="${l.aberto ? '#3e2410' : '#5d5d5d'}" stroke="${l.aberto ? '#e6b94a' : '#8d8d8d'}" stroke-width="1.5"/>
${tx(x, y + r + 25, nome, { tam: 15, ancora: 'middle', cor: l.aberto ? '#ffe9a8' : '#d0d0d0' })}`)
    }
    const atual = d.lugares.find((l) => l.atual)
    let marcador = ''
    if (atual && POSICOES[atual.id]) {
        const [x, y] = POSICOES[atual.id]
        const mx = x > 600 ? x - 50 : x + 50
        const my = y - 50
        marcador = `<circle cx="${mx}" cy="${my}" r="34" fill="#1a0f08" stroke="url(#gOuroH)" stroke-width="3.5"/>
${await sprite(`classes/${d.heroi.classe}`, mx - 28, my - 30, 56)}`
    }
    // Rosa dos ventos no canto
    const rosa = (cx, cy, r) => `<g opacity="0.55"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#5d4037" stroke-width="2"/>
<path d="M${cx} ${cy - r - 8} L${cx + 7} ${cy} L${cx} ${cy + r + 8} L${cx - 7} ${cy} Z" fill="#5d4037"/><path d="M${cx - r - 8} ${cy} L${cx} ${cy - 7} L${cx + r + 8} ${cy} L${cx} ${cy + 7} Z" fill="#8d6e63"/>
<text x="${cx}" y="${cy - r - 12}" font-family="${FONTE_TITULO}" font-size="14" font-weight="bold" fill="#5d4037" text-anchor="middle">N</text></g>`
    return cartao(`<rect width="${L}" height="${A}" fill="url(#pergaminho)"/>
<rect width="${L}" height="${A}" fill="url(#manchas)"/><rect width="${L}" height="${A}" fill="url(#pTrama)"/>
${rosa(76, 92, 24)}
${placa(L / 2, 22, 'Mapa do Reino', { tam: 22 })}
${trilha}${nos.join('\n')}${marcador}`, {
        defs: `<linearGradient id="pergaminho" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3e2b8"/><stop offset="1" stop-color="#d4b675"/></linearGradient>
<radialGradient id="manchas" cx="0.5" cy="0.5" r="0.7"><stop offset="0.6" stop-color="#7a5520" stop-opacity="0"/><stop offset="1" stop-color="#7a5520" stop-opacity="0.45"/></radialGradient>
<radialGradient id="brilhoMapa" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff1b0" stop-opacity="0.9"/><stop offset="1" stop-color="#fff1b0" stop-opacity="0"/></radialGradient>${recortes.join('')}`,
        vinheta: false,
        gema: '#c0392b'
    })
}

// ---- jornada: o progresso do herói ----
// d: { heroi: { nome, classe, nivel, xp, xpMax }, cor, fragmentos (0..5), ciclo, seqDias, pvp: { rating, posicao },
//      terras: [nomes abertos], bestiario: [{ nome, emoji, visto }] }
const gema = (x, y, cheia) => `<g transform="translate(${x} ${y})">
<path d="M0 -22 L16 -6 L0 22 L-16 -6 Z" fill="${cheia ? 'url(#gGema)' : '#000000'}" fill-opacity="${cheia ? 1 : 0.35}" stroke="${cheia ? '#7a4d08' : '#8d8d9d'}" stroke-width="2.5" stroke-linejoin="round"/>
${cheia ? '<path d="M0 -22 L16 -6 L-16 -6 Z" fill="#ffffff" fill-opacity="0.35"/><path d="M-5 -14 L0 -19 L5 -14 Z" fill="#ffffff" fill-opacity="0.8"/>' : '<path d="M-16 -6 H16" stroke="#8d8d9d" stroke-opacity="0.6"/>'}</g>`
export async function svgJornada(d) {
    const h = d.heroi
    const vistos = d.bestiario.filter((m) => m.visto).length
    const colunas = d.bestiario.length > 12 ? 8 : 6
    const tam = colunas === 6 ? 66 : 50
    const passo = colunas === 6 ? 74 : 56
    const figuras = []
    for (const [i, m] of d.bestiario.entries()) {
        const x = 316 + (i % colunas) * passo
        const y = 234 + Math.floor(i / colunas) * passo
        figuras.push(`${quadro(x, y, tam, tam, m.visto ? '#e6b94a' : '#55556a', { raio: 9, brilho: m.visto })}${await sprite(spriteDoMonstro(m.nome), x + 3, y + 3, tam - 6, { silhueta: !m.visto, op: m.visto ? 1 : 0.5 })}`)
    }
    const g = degrade(d.cor ?? '#34495e', { cx: 0.15, cy: 0.3 })
    return cartao(`${g.camadas}
${quadro(34, 34, 236, 236, '#e6b94a', { raio: 14 })}
${raios(152, 150, 150, '#fff1c4', { id: 'jor', op: 0.12 })}
${await sprite(`classes/${h.classe}`, 44, 44, 216, { sombra: true })}
${placa(152, 280, h.nome, { tam: tamQueCabe(h.nome, 190, 20, 13, 0.62), minimo: 210 })}
${tx(152, 352, `Nível ${h.nivel}${h.renascimentos ? ` · ★${h.renascimentos}` : ''}${d.ciclo ? ` · NG+ ${d.ciclo}` : ''}`, { tam: 17, ancora: 'middle', cor: '#e8e8f0' })}
${barrinha(40, 362, 224, h.xp, h.xpMax, 'xp', 14)}
${icone('fogo', 40, 388, 20)}${tx(66, 404, `Sequência: ${d.seqDias} dia${d.seqDias === 1 ? '' : 's'}`, { tam: 16, cor: '#ffb86b' })}
${d.pvp ? `${icone('coroa', 40, 410, 20)}${tx(66, 426, `PvP ${d.pvp.rating}${d.pvp.posicao ? ` · ${d.pvp.posicao}º lugar` : ''}`, { tam: 16, cor: '#aed6f1' })}` : ''}
${painel(296, 30, 472, 396, { op: 0.6 })}
${rotulo(316, 60, `Fragmentos da Coroa · ${d.fragmentos}/5`)}
${[0, 1, 2, 3, 4].map((i) => gema(352 + i * 64, 98, i < d.fragmentos)).join('')}
${rotulo(316, 150, 'Terras abertas')}
${tx(316, 176, (d.terras ?? []).join(' · '), { tam: 16, peso: 'normal', cor: '#ecebf3' })}
${rotulo(316, 220, `Bestiário · ${vistos}/${d.bestiario.length}`)}
${figuras.join('\n')}`, {
        defs: `${g.defs}<linearGradient id="gGema" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="0.5" stop-color="#f4c430"/><stop offset="1" stop-color="#b7770b"/></linearGradient>`,
        gema: '#e6b94a'
    })
}

// ---- ranking ----
// d: { titulo, linhas: [{ pos, nome, classe, valor }] } (até 10)
const MEDALHAS = [['#fff3b0', '#d4a20d'], ['#ffffff', '#9aa5b1'], ['#ffd0a8', '#b5651d']]
export async function svgRanking(d) {
    const linhas = []
    for (const [i, r] of d.linhas.slice(0, 10).entries()) {
        const y = 82 + i * 34
        const med = MEDALHAS[r.pos - 1]
        linhas.push(`<rect x="30" y="${y}" width="${L - 60}" height="30" rx="8" fill="${med ? med[1] : '#ffffff'}" fill-opacity="${med ? 0.16 : i % 2 ? 0.03 : 0.07}"${med ? ` stroke="${med[1]}" stroke-opacity="0.5"` : ''}/>
${med ? `<circle cx="58" cy="${y + 15}" r="13" fill="url(#med${r.pos})" stroke="#000000" stroke-opacity="0.6" stroke-width="2"/>${tx(58, y + 21, r.pos, { tam: 15, ancora: 'middle', cor: '#2b1a00' })}` : tx(58, y + 21, `${r.pos}º`, { tam: 16, ancora: 'middle', cor: '#c9c9d6' })}
${r.classe ? await sprite(`classes/${r.classe}`, 82, y - 1, 32) : ''}
${tx(124, y + 21, r.nome.slice(0, 30), { tam: 18, peso: med ? 'bold' : 'normal', cor: '#f2f2f8' })}
${tx(L - 46, y + 21, r.valor, { tam: 18, ancora: 'end', cor: '#ffe08a' })}`)
    }
    const g = degrade('#4a235a', { cx: 0.5, cy: 0 })
    return cartao(`${g.camadas}
${placa(L / 2, 20, d.titulo, { tam: 22 })}
${linhas.join('\n')}`, {
        defs: `${g.defs}${MEDALHAS.map(([a, b], i) => `<linearGradient id="med${i + 1}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}`,
        gema: '#d7a6f5'
    })
}

// ---- subiu de nível ----
// d: { heroi: { nome, classe, nivel }, cor, novidades: [texto] }
export async function svgNivel(d) {
    const novidades = (d.novidades ?? []).slice(0, 4).map(semMarkdown)
    const g = degrade(d.cor ?? '#b9770e', { cx: 0.22, cy: 0.5 })
    return cartao(`${g.camadas}
${raios(170, 220, 300, '#fff1c4', { id: 'nivel', n: 22, op: 0.2 })}
${pedestal(170, 352, 96)}${await sprite(`classes/${d.heroi.classe}`, 58, 120, 224, { sombra: true })}
${rotulo(336, 88, 'Subiu de nível!', { tam: 18, cor: '#ffe08a' })}
${titulo(332, 170, `Nível ${d.heroi.nivel}`, { tam: 72 })}
${tx(336, 206, d.heroi.nome, { tam: 22, peso: 'normal', cor: '#ecebf3' })}
${novidades.length ? `${painel(328, 228, 440, 16 + novidades.length * 40, { op: 0.72 })}
${novidades.map((n, i) => `${icone('seta', 344, 242 + i * 40, 20)}${tx(374, 259 + i * 40, n.slice(0, 34), { tam: 19, cor: '#e4fbe9' })}`).join('\n')}` : ''}`, { defs: g.defs, gema: '#e6b94a' })
}

// ---- equipamento: o que o herói está usando ----
// d: { heroi: { nome, classe, nivel }, cor, slots: [{ rotulo, sprite, nome, bonus, vazio, raridade }], stats: { hpMax, atk, def, crit } }
const NOME_RARIDADE = { comum: 'Comum', raro: 'Raro', epico: 'Épico', lendario: 'Lendário', mitico: 'Mítico', secreto: 'Secreto' }
// d: { heroi: { nome, classe, nivel }, cor, slots: [{ rotulo, sprite, nome, bonus, vazio, raridade }] (7), sets: [{ nome, n }], stats }
export async function svgEquipamento(d) {
    const cel = []
    const W = 236
    for (const [i, s] of d.slots.entries()) {
        const x = 290 + (i % 2) * (W + 8)
        const y = 26 + Math.floor(i / 2) * 80
        const cor = s.vazio ? '#55556a' : LUZ_RARIDADE[s.raridade] ?? '#e6b94a'
        const nome = s.vazio ? 'Vazio' : s.nome
        cel.push(`${painel(x, y, W, 72, { op: 0.72, borda: cor, bordaOp: s.vazio ? 0.25 : 0.55, raio: 12 })}
${quadro(x + 8, y + 8, 56, 56, cor, { raio: 9, brilho: !s.vazio })}
${s.vazio ? tx(x + 36, y + 46, '—', { tam: 24, ancora: 'middle', op: 0.45 }) : await spriteOuVazio(s.sprite, x + 12, y + 12, 48)}
${rotulo(x + 74, y + 22, s.rotulo, { cor: s.vazio ? '#8d8d9d' : cor, tam: 11 })}
${tx(x + 74, y + 44, nome.length > 19 ? `${nome.slice(0, 18)}…` : nome, { tam: tamQueCabe(nome.slice(0, 19), 156, 17, 12, 0.6), op: s.vazio ? 0.5 : 1 })}
${s.bonus ? tx(x + 74, y + 62, s.bonus.length > 26 ? `${s.bonus.slice(0, 25)}…` : s.bonus, { tam: 12, peso: 'normal', cor: '#ffe08a' }) : ''}`)
    }
    // 8ª célula: sets ativos
    const sx = 290 + (W + 8)
    const sy = 26 + 3 * 80
    const sets = (d.sets ?? []).slice(0, 2)
    cel.push(`${painel(sx, sy, W, 72, { op: 0.6, borda: '#e6b94a', bordaOp: 0.3, raio: 12 })}
${rotulo(sx + 14, sy + 22, 'Sets', { tam: 11 })}
${sets.length ? sets.map((x, i) => tx(sx + 14, sy + 44 + i * 20, `${x.nome} ${x.n}/4`, { tam: 14, cor: x.n >= 2 ? '#7dff9a' : '#c9c9d6' })).join('') : tx(sx + 14, sy + 48, 'Nenhum (bosses: !boss)', { tam: 13, peso: 'normal', cor: '#8d8d9d' })}`)
    const st = d.stats
    const g = degrade(d.cor ?? '#34495e', { cx: 0.18, cy: 0.5 })
    return cartao(`${g.camadas}
${titulo(30, 58, d.heroi.nome, { tam: tamQueCabe(d.heroi.nome, 240, 30, 16) })}
${raios(145, 214, 170, '#fff1c4', { id: 'eq', op: 0.12 })}
${pedestal(145, 322, 84)}${await sprite(`classes/${d.heroi.classe}`, 45, 112, 200, { sombra: true })}
${pilula(32, 76, `Nível ${d.heroi.nivel}`, { cor: '#4a3208', tam: 14, esquerda: true, icone: 'xp' })}
${cel.join('\n')}
${selo(30, 362, 180, 'vida', st.hpMax, 'Vida')}${selo(218, 362, 180, 'ataque', st.atk, 'Ataque')}${selo(406, 362, 180, 'defesa', st.def, 'Defesa')}${selo(594, 362, 176, 'critico', `${Math.round(st.crit * 100)}%`, 'Crítico')}`, { defs: g.defs, gema: '#e6b94a' })
}

// ---- item único do arsenal: atributos com a rolagem de nascença ----
// d: ficha do arsenal (fichaDoItem) + { etiqueta?, setTexto?: [linhas], setN? }
const corDaQualidade = (q) => (q >= 0.95 ? 'ouro' : q >= 0.67 ? 'verde' : q >= 0.34 ? 'energia' : 'vida')
export async function svgItemUnico(d) {
    const luz = LUZ_RARIDADE[d.raridade] ?? '#d5dbdb'
    const cor = CORES_RARIDADE[d.raridade] ?? '#7f8c8d'
    const g = degrade(cor, { cx: 0.2, cy: 0.45 })
    const linhas = []
    const chaves = Object.keys(d.atributos).slice(0, 4)
    for (const [i, k] of chaves.entries()) {
        const y = 150 + i * 56
        const a = ATRIBUTOS[k]
        const [lo, hi] = d.faixas[k] ?? [d.atributos[k], d.atributos[k]]
        const q = d.rolagens?.[k] ?? 0.5
        const fmt = (v) => (a.plano ? String(v) : `${Math.round(v * 1000) / 10}%`)
        linhas.push(`${icone(a.icone, 352, y - 18, 22)}${tx(382, y, a.nome, { tam: 16, cor: '#e8e8f0' })}
${tx(750, y, `+${fmt(d.atributos[k])}`, { tam: 22, ancora: 'end' })}
${tx(750 - larguraTexto(`+${fmt(d.atributos[k])}`, 22) - 10, y, `${fmt(lo)}–${fmt(hi)}`, { tam: 13, peso: 'normal', cor: '#9a9aae', ancora: 'end' })}
${barrinha(352, y + 10, 398, Math.round(q * 100), 100, corDaQualidade(q), 10)}`)
    }
    const qual = d.qualidade ?? 50
    const setLinhas = (d.setTexto ?? []).slice(0, 2).map(semMarkdown)
    const baseY = 150 + chaves.length * 56
    return cartao(`${g.camadas}
${raios(165, 222, 210, luz, { id: 'iu', op: 0.2 })}
${pedestal(165, 344, 96, luz)}
${await spriteOuVazio(d.sprite, 65, 120, 200, { sombra: true })}
${pilula(32, 34, d.nomeRaridade ?? d.raridade, { cor, tam: 15, esquerda: true })}
${pilula(32, 72, d.codigo ?? '', { cor: '#1f1f2e', tam: 14, esquerda: true })}
${d.etiqueta ? pilula(300, 34, d.etiqueta, { cor: '#b9770e', tam: 14 }) : ''}
${qual >= 95 ? pilula(300, 400, 'PERFEITO', { cor: '#b9770e', tam: 14, icone: 'coroa' }) : ''}
${painel(332, 28, 440, 396, { op: 0.74, borda: luz, bordaOp: 0.5 })}
${rotulo(352, 58, `${d.nomeSlot ?? ''}${d.refino ? ` · Refino +${d.refino}` : ''}${d.equipado ? ' · Equipado' : ''}${d.travado ? ' · Travado' : ''}`, { cor: luz })}
${titulo(350, 104, d.nome, { tam: tamQueCabe(d.nome, 410, 34, 18, 0.62) })}
${linhas.join('\n')}
${tx(352, baseY + 6, `Qualidade de nascença: ${qual}%`, { tam: 15, cor: qual >= 95 ? '#ffd36b' : '#c9c9d6' })}
${d.nomeSet ? `${tx(352, baseY + 32, `Set ${d.nomeSet}${d.setN ? ` (${d.setN}/4)` : ''}`, { tam: 15, cor: '#7dff9a' })}
${setLinhas.map((t, i) => tx(352, baseY + 52 + i * 18, t.length > 50 ? `${t.slice(0, 49)}…` : t, { tam: 12, peso: 'normal', cor: '#b8b8c8' })).join('')}` : tx(352, baseY + 32, d.loja ? 'Da Ferreira' : d.boss ? 'Peça avulsa (fora de set)' : 'Achado em baú', { tam: 14, peso: 'normal', cor: '#9a9aae' })}`, { defs: g.defs, gema: luz })
}

// ---- runa: o efeito, o número (com a faixa e a qualidade) e o que rende mais com ela ----
// d: ficha da runa (runas.js) + { etiqueta?, arma? (nome da arma onde está) }
export async function svgRuna(d) {
    const luz = LUZ_RARIDADE[d.raridade] ?? '#d5dbdb'
    const cor = CORES_RARIDADE[d.raridade] ?? '#7f8c8d'
    const g = degrade(cor, { cx: 0.2, cy: 0.45 })
    const fmt = (v) => (v >= 0.995 && v < 10 ? `${Math.round(v * 100)}%` : `${Math.round(v * 1000) / 10}%`)
    const texto = quebrarLinhas(semMarkdown(d.texto), 46).slice(0, 4)
    const q = d.qualidade / 100
    return cartao(`${g.camadas}
${raios(165, 222, 210, luz, { id: 'ru', op: 0.22 })}
${pedestal(165, 344, 96, luz)}
${await spriteOuVazio(d.sprite, 65, 120, 200, { sombra: true })}
${pilula(32, 34, d.nomeRaridade ?? d.raridade, { cor, tam: 15, esquerda: true })}
${pilula(32, 72, d.codigo ?? '', { cor: '#1f1f2e', tam: 14, esquerda: true })}
${d.etiqueta ? pilula(300, 34, d.etiqueta, { cor: '#b9770e', tam: 14 }) : ''}
${d.qualidade >= 95 ? pilula(300, 400, 'PERFEITA', { cor: '#b9770e', tam: 14, icone: 'coroa' }) : ''}
${painel(332, 28, 440, 396, { op: 0.74, borda: luz, bordaOp: 0.5 })}
${rotulo(352, 58, `Runa${d.arma ? ` · em ${d.arma}` : ' · solta'}${d.travado ? ' · Travada' : ''}`, { cor: luz })}
${titulo(350, 104, d.nome, { tam: tamQueCabe(d.nome, 410, 32, 18, 0.62) })}
${texto.map((t, i) => tx(352, 146 + i * 24, t, { tam: 16, peso: 'normal', cor: '#e8e8f0' })).join('')}
${tx(352, 262, 'Força', { tam: 15, cor: '#c9c9d6' })}${tx(750, 262, fmt(d.valor), { tam: 22, ancora: 'end' })}
${tx(750 - larguraTexto(fmt(d.valor), 22) - 10, 262, `${fmt(d.faixa[0])}–${fmt(d.faixa[1])}`, { tam: 13, peso: 'normal', cor: '#9a9aae', ancora: 'end' })}
${barrinha(352, 274, 398, d.qualidade, 100, corDaQualidade(q), 10)}
${tx(352, 318, `Qualidade de nascença: ${d.qualidade}%`, { tam: 15, cor: d.qualidade >= 95 ? '#ffd36b' : '#c9c9d6' })}
${rotulo(352, 356, 'Rende mais com', { cor: '#7dff9a', tam: 11 })}
${tx(352, 380, d.rende, { tam: 15, cor: '#e8e8f0' })}`, { defs: g.defs, gema: luz })
}

// ---- forja: as chances de cada raridade pra quantia de poeira ----
// d: { poeira, chances: { raridade: p }, tem, tipo?: { nome, emoji } }
export async function svgForja(d) {
    const g = degrade('#4a235a', { cx: 0.2, cy: 0.5 })
    const linhas = RARIDADES_ORDEM.map((r, i) => {
        const y = 132 + i * 36
        const c = d.chances[r] ?? 0
        const corL = LUZ_RARIDADE[r]
        const w = c > 0 ? Math.max(6, Math.round(150 * Math.sqrt(c))) : 0
        return `<circle cx="428" cy="${y - 6}" r="8" fill="${CORES_RARIDADE[r]}" stroke="${corL}" stroke-width="2" opacity="${c > 0 ? 1 : 0.3}"/>
${tx(446, y, NOMES_RARIDADE[r], { tam: 17, cor: c > 0 ? corL : '#6b6b7b' })}
${w ? `<rect x="560" y="${y - 15}" width="${w}" height="12" rx="6" fill="${corL}" fill-opacity="0.85"/>` : ''}
${tx(752, y, c > 0 ? textoChance(c) : '—', { tam: 17, ancora: 'end', cor: c > 0 ? '#ffffff' : '#6b6b7b' })}`
    })
    return cartao(`${g.camadas}
${raios(170, 230, 230, '#c39bff', { id: 'fo', op: 0.2 })}
${pedestal(170, 360, 100, '#c39bff')}
${await spriteOuVazio('runas/' + (d.tipo?.id ?? 'eco'), 70, 140, 200, { sombra: true })}
${titulo(30, 64, 'Forja Rúnica', { tam: 34 })}
${pilula(32, 84, `${d.poeira.toLocaleString('pt-BR')} de poeira`, { cor: '#5b2c8a', tam: 15, esquerda: true })}
${pilula(32, 120, d.tipo ? `${d.tipo.nome} (+50%)` : 'Tipo sorteado', { cor: '#1f1f2e', tam: 13, esquerda: true })}
${painel(404, 30, 368, 392, { op: 0.8, borda: '#c39bff', bordaOp: 0.45 })}
${rotulo(426, 64, 'Chance de cada raridade', { cor: '#c39bff' })}
${tx(426, 88, '100 = até Rara · 500 = até Épica · 1000+ = todas', { tam: 12, peso: 'normal', cor: '#b8b8c8' })}
${linhas.join('\n')}
${tx(426, 380, `Você tem ${d.tem.toLocaleString('pt-BR')} de poeira`, { tam: 14, cor: d.tem >= d.custo ? '#7dff9a' : '#ff8f80' })}
${tx(426, 404, d.custo > d.poeira ? `Custa ${d.custo.toLocaleString('pt-BR')} (tipo escolhido)` : 'Mais poeira, mais chance (até 5.000)', { tam: 13, peso: 'normal', cor: '#b8b8c8' })}`, { defs: g.defs, gema: '#c39bff' })
}

// ---- build: o que a build faz contra o boss de referência e o que rende mais ----
// d: { heroi: { nome, classe }, cor, boss: { nome, sprite }, normal, habilidade, nomeHab, turnosPraVencer, turnosPraCair,
//      linhas: [[rotulo, valor]], ganhos: [{ nome, ganho }], comparar?: { nome, antes, depois } }
export async function svgBuild(d) {
    const g = degrade(d.cor ?? '#34495e', { cx: 0.18, cy: 0.5 })
    const maxG = Math.max(0.001, ...d.ganhos.map((x) => x.ganho))
    const barras = d.ganhos.map((x, i) => {
        const y = 314 + i * 26
        const w = Math.round(100 * Math.max(0, x.ganho) / maxG)
        return `${tx(426, y, x.nome, { tam: 14, cor: i === 0 ? '#7dff9a' : '#e8e8f0' })}
<rect x="608" y="${y - 12}" width="${w}" height="12" rx="6" fill="${i === 0 ? '#7dff9a' : '#8fa3c0'}" fill-opacity="0.85"/>
${tx(770, y, `+${(x.ganho * 100).toFixed(1)}%`, { tam: 14, ancora: 'end' })}`
    })
    const linhas = d.linhas.slice(0, 10).map(([r, v], i) => `${tx(46, 132 + i * 28, r, { tam: 15, peso: 'normal', cor: '#c9c9d6' })}${tx(370, 132 + i * 28, v, { tam: 16, ancora: 'end' })}`)
    return cartao(`${g.camadas}
${titulo(30, 58, d.heroi.nome, { tam: tamQueCabe(d.heroi.nome, 340, 30, 16) })}
${pilula(32, 76, 'Minha build', { cor: '#1f2d3d', tam: 14, esquerda: true })}
${painel(30, 104, 360, 300, { op: 0.6 })}
${linhas.join('')}
${painel(404, 26, 370, 230, { op: 0.75, borda: '#ff8f80', bordaOp: 0.4 })}
${rotulo(426, 56, `Contra ${d.boss.nome}`, { cor: '#ffb3a1' })}
${tx(426, 100, `${d.normal}`, { tam: 40, cor: '#ffe08a' })}${tx(426, 122, 'dano médio por ataque', { tam: 13, peso: 'normal', cor: '#c9c9d6' })}
${tx(600, 100, `${d.habilidade}`, { tam: 40, cor: '#c39bff' })}${tx(600, 122, d.nomeHab, { tam: 13, peso: 'normal', cor: '#c9c9d6' })}
${tx(426, 170, `~${d.turnosPraVencer} ataques pra derrubar`, { tam: 16 })}
${tx(426, 198, `~${d.turnosPraCair} golpes dele pra te derrubar`, { tam: 16, cor: d.turnosPraCair < d.turnosPraVencer ? '#ff8f80' : '#7dff9a' })}
${d.comparar ? tx(426, 236, `${d.comparar.nome}: ${d.comparar.antes} → ${d.comparar.depois}`, { tam: 14, cor: d.comparar.depois >= d.comparar.antes ? '#7dff9a' : '#ff8f80' }) : tx(426, 236, d.turnosPraCair < d.turnosPraVencer ? 'Leve poções ou mais defesa' : 'Você aguenta mais que ele', { tam: 13, peso: 'normal', cor: '#b8b8c8' })}
${painel(404, 266, 370, 140, { op: 0.75, borda: '#7dff9a', bordaOp: 0.35 })}
${rotulo(426, 290, 'O que rende mais agora', { cor: '#7dff9a', tam: 11 })}
${barras.join('')}`, { gema: d.cor })
}

// ---- boss: retrato, nível e a tabela de drop com as chances ----
// d: { nome, nivel, sprite, cenario, cor, tabela: [{ raridade, nome, chance, oculto }], sets: [nome], faltam, liberado, precisa }
const textoChance = (c) => (c >= 0.1 ? `${Math.round(c * 100)}%` : c >= 0.01 ? `${(c * 100).toFixed(1).replace('.0', '')}%` : `${(c * 100).toFixed(2).replace(/0+$/, '')}%`)
export async function svgBoss(d) {
    const linhas = d.tabela.map((t, i) => {
        const y = 132 + i * 36
        const cor = t.oculto ? '#8d8d9d' : LUZ_RARIDADE[t.raridade] ?? '#d5dbdb'
        const w = Math.max(6, Math.round(150 * Math.sqrt(t.chance)))
        return `<circle cx="${428}" cy="${y - 6}" r="8" fill="${t.oculto ? '#2b2b3a' : CORES_RARIDADE[t.raridade]}" stroke="${cor}" stroke-width="2"/>
${tx(446, y, t.nome, { tam: 17, cor })}
<rect x="${560}" y="${y - 15}" width="${w}" height="12" rx="6" fill="${cor}" fill-opacity="${t.oculto ? 0.25 : 0.85}"/>
${tx(752, y, t.oculto ? '???' : textoChance(t.chance), { tam: 17, ancora: 'end' })}`
    })
    return cartao(`${await fundo(d.cenario, d.cor)}<rect width="${L}" height="${A}" fill="#05040a" fill-opacity="0.55"/>
${raios(170, 250, 250, '#ffb3a1', { id: 'boss', op: 0.18, n: 20 })}
${pedestal(170, 384, 112, '#ff8f80')}
${await spriteOuVazio(d.sprite, 40, 120, 260, { sombra: true, silhueta: !d.liberado })}
${titulo(30, 64, d.nome, { tam: tamQueCabe(d.nome, 340, 36, 20, 0.62) })}
${pilula(32, 82, `Nível ${d.nivel}`, { cor: '#7b241c', tam: 15, esquerda: true, icone: 'caveira' })}
${d.liberado ? '' : pilula(32, 118, d.precisa ?? 'Bloqueado', { cor: '#1f1f2e', tam: 13, esquerda: true })}
${painel(404, 30, 368, 392, { op: 0.8, borda: '#ff8f80', bordaOp: 0.45 })}
${rotulo(426, 64, 'Tabela de drop', { cor: '#ffb3a1' })}
${tx(426, 88, '1 item garantido + 25% de chance de um 2º', { tam: 12, peso: 'normal', cor: '#b8b8c8' })}
${linhas.join('\n')}
${rotulo(426, 352, 'Sets', { cor: '#7dff9a', tam: 12 })}
${d.sets.map((n, i) => tx(470 + (i % 2) * 0, 352 + i * 20, n, { tam: 14, cor: '#e8e8f0' })).join('')}
${tx(426, 406, d.faltam != null ? `Lendário garantido em no máximo ${d.faltam} vitória${d.faltam === 1 ? '' : 's'}` : '', { tam: 13, peso: 'normal', cor: '#ffd36b' })}`, { gema: '#ff8f80' })
}

// ---- renascimento ----
// d: { heroi: { nome, classe }, n (renascimentos depois deste), titulo, linhas: [texto] }
const estrela = (cx, cy, r, cheia) => {
    const pts = Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 5
        const rr = i % 2 ? r * 0.45 : r
        return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`
    }).join(' ')
    return `<polygon points="${pts}" fill="${cheia ? 'url(#gOuro)' : '#000000'}" fill-opacity="${cheia ? 1 : 0.35}" stroke="${cheia ? '#5a3a05' : '#8d8d9d'}" stroke-width="2" stroke-linejoin="round"${cheia ? ' filter="url(#sombra)"' : ''}/>`
}
export async function svgRenascer(d) {
    const linhas = (d.linhas ?? []).slice(0, 5).map(semMarkdown)
    const g = degrade('#3b1f6b', { cx: 0.22, cy: 0.5 })
    return cartao(`${g.camadas}
${raios(170, 230, 320, '#e8d5ff', { id: 'ren', n: 24, op: 0.22 })}
<circle cx="170" cy="230" r="120" fill="none" stroke="#e6b94a" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="3 9"/>
<circle cx="170" cy="230" r="146" fill="none" stroke="#d7a6f5" stroke-opacity="0.25" stroke-width="1.5"/>
${pedestal(170, 356, 96, '#d7a6f5')}${await sprite(`classes/${d.heroi.classe}`, 58, 124, 224, { sombra: true })}
${rotulo(338, 70, d.heroi.nome, { tam: 15, cor: '#e8d5ff' })}
${titulo(334, 124, d.titulo ?? 'Renascimento', { tam: tamQueCabe(d.titulo ?? 'Renascimento', 430, 46, 24, 0.7) })}
${Array.from({ length: 10 }, (_, i) => estrela(352 + i * 42, 164, 16, i < d.n)).join('')}
${linhas.length ? `${painel(330, 196, 438, 20 + linhas.length * 38, { op: 0.72, borda: '#d7a6f5' })}
${linhas.map((l, i) => `${icone('seta', 346, 210 + i * 38, 20)}${tx(376, 227 + i * 38, l.slice(0, 34), { tam: 19, cor: '#f1e6ff' })}`).join('\n')}` : ''}`, { defs: g.defs, gema: '#d7a6f5' })
}

// ---- Torre Infinita ----
// d: { heroi: { nome, classe }, andar (o próximo a enfrentar), recorde, inimigo: { nome, sprite, nivel, guardiao }, semana (quando recomeça: "15/12") }
export async function svgTorre(d) {
    const andares = []
    const base = Math.max(1, d.andar - 3)
    const xT = 70
    const wT = 200
    for (let i = 0; i < 6; i++) {
        const n = base + i
        const y = 382 - i * 56
        const atual = n === d.andar
        const vencido = n < d.andar
        const guardiao = n % 10 === 0
        const cor = atual ? '#4a3a1a' : vencido ? '#2a2a38' : '#1d1d2a'
        andares.push(`<rect x="${xT}" y="${y}" width="${wT}" height="50" fill="${cor}" stroke="#000000" stroke-width="2"/>
${[0, 1, 2].map((k) => `<line x1="${xT}" y1="${y + 16 + k * 16}" x2="${xT + wT}" y2="${y + 16 + k * 16}" stroke="#000000" stroke-opacity="0.25"/>`).join('')}
${Array.from({ length: 6 }, (_, k) => `<line x1="${xT + 20 + k * 34 + (i % 2) * 17}" y1="${y}" x2="${xT + 20 + k * 34 + (i % 2) * 17}" y2="${y + 50}" stroke="#000000" stroke-opacity="0.15"/>`).join('')}
<rect x="${xT + wT / 2 - 16}" y="${y + 14}" width="32" height="36" rx="14" fill="${atual ? '#ffd36b' : '#05050a'}" fill-opacity="${atual ? 0.85 : 0.8}"/>
${atual ? `<rect x="${xT - 4}" y="${y - 3}" width="${wT + 8}" height="56" fill="none" stroke="url(#gOuroH)" stroke-width="3"/>` : ''}
${tx(xT + 14, y + 32, n, { tam: 17, cor: atual ? '#ffe08a' : vencido ? '#8a8a9a' : '#c9c9d6' })}
${guardiao ? icone('caveira', xT + wT - 34, y + 13, 22, atual ? '#ffd36b' : '#e6e6e6') : vencido ? icone('seta', xT + wT - 32, y + 15, 18, '#58e07c') : ''}`)
    }
    const topo = 382 - 6 * 56
    const ameias = Array.from({ length: 6 }, (_, k) => `<rect x="${xT + k * 36}" y="${topo + 34}" width="20" height="22" fill="#1d1d2a" stroke="#000000" stroke-width="2"/>`).join('')
    const ini = d.inimigo
    const yAtual = 382 - (d.andar - base) * 56
    const g = degrade('#1f2a5a', { cx: 0.2, cy: 0.2 })
    const estrelas = Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 197) % 780 + 10}" cy="${(i * 89) % 300 + 20}" r="${i % 3 ? 1 : 1.8}" fill="#ffffff" fill-opacity="${0.25 + (i % 4) * 0.12}"/>`).join('')
    return cartao(`${g.camadas}${estrelas}
<rect x="${xT - 10}" y="${topo + 52}" width="${wT + 20}" height="${A}" fill="#000000" fill-opacity="0.35"/>
${ameias}${andares.join('\n')}
${await sprite(`classes/${d.heroi.classe}`, xT + wT - 6, yAtual - 30, 80, { sombra: true })}
${painel(340, 30, 428, 392, { op: 0.75 })}
${rotulo(362, 62, `Temporada semanal${d.semana ? ` · recomeça ${d.semana}` : ''}`)}
${titulo(360, 112, 'Torre Infinita', { tam: 38 })}
${selo(362, 132, 124, 'xp', d.andar, 'Andar')}${selo(496, 132, 124, 'coroa', d.recorde, 'Recorde')}${selo(630, 132, 124, 'caveira', d.andar % 10 === 0 ? 'agora' : `em ${10 - (d.andar % 10)}`, 'Guardião')}
${rotulo(362, 214, ini.guardiao ? 'Guardião deste andar' : 'Inimigo deste andar', { cor: ini.guardiao ? '#ff9b85' : '#e9c46a' })}
${quadro(362, 228, 120, 120, ini.guardiao ? '#ff6b5e' : '#e6b94a', { raio: 12 })}
${await spriteOuVazio(spriteDoMonstro(ini.sprite ?? ini.nome), 370, 236, 104)}
${quebrarLinhas(ini.nome, 18, 2).map((l, i) => tx(498, 262 + i * 26, l, { tam: 21 })).join('\n')}
${pilula(498, 300 + (quebrarLinhas(ini.nome, 18, 2).length - 1) * 10, `Nível ${ini.nivel}`, { cor: ini.guardiao ? '#5b1a12' : '#3a2604', tam: 14, esquerda: true, icone: ini.guardiao ? 'caveira' : 'xp' })}
${tx(362, 388, ini.guardiao ? 'Guardião: mais vida, até 3 poções e um baú' : 'Cada andar: 1 de energia, XP, moedas e 1 essência', { tam: 15, peso: 'normal', cor: '#c9c9d6' })}
${tx(362, 410, 'Perdeu? Fica no andar (sem perder moedas)', { tam: 15, peso: 'normal', cor: '#8a8a9a' })}`, { defs: g.defs, gema: '#7fb8ff' })
}

export const cartaoTorre = seguro(svgTorre)
export const cartaoRenascer = seguro(svgRenascer)
export const cartaoEquipamento = seguro(svgEquipamento)
export const cartaoItemUnico = seguro(svgItemUnico)
export const cartaoBoss = seguro(svgBoss)
export const cartaoBuild = seguro(svgBuild)
export const cartaoRuna = seguro(svgRuna)
export const cartaoForja = seguro(svgForja)
export const cartaoLugar = seguro(svgLugar)
export const cartaoNpc = seguro(svgNpc)
export const cartaoResultado = seguro(svgResultado)
export const cartaoMapa = seguro(svgMapa)
export const cartaoJornada = seguro(svgJornada)
export const cartaoRanking = seguro(svgRanking)
export const cartaoNivel = seguro(svgNivel)
