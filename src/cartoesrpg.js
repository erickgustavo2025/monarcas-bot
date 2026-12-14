// Cartões do RPG novo (!rpg): o lugar onde o herói está, a fala de um NPC, o resultado de uma luta, o mapa, a jornada,
// os rankings e o "subiu de nível". Usam os cenários de src/sprites/lugares, os retratos de src/sprites/npcs e os
// sprites de classes e monstros; o que não tiver arquivo vira um escudo com "?" (ou some, no caso de enfeites).
import { esc, barra, etiqueta, spriteBase64, semDesenho, seguro, quebrarLinhas, spriteDoMonstro, FONTE, LARGURA as L, ALTURA as A } from './cartoes.js'

const svg = (conteudo, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">
<defs>
  <filter id="derrotado"><feColorMatrix type="matrix" values="0.21 0.72 0.07 0 0  0.21 0.72 0.07 0 0  0.21 0.72 0.07 0 0  0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="0.6"/><feFuncG type="linear" slope="0.6"/><feFuncB type="linear" slope="0.6"/></feComponentTransfer></filter>
  <filter id="silhueta"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter>
  <linearGradient id="escurecer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.05"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></linearGradient>
  <radialGradient id="brilhoRpg" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffe9a8" stop-opacity="0.75"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
  ${defs}
</defs>
<rect width="${L}" height="${A}" fill="#11111b"/>
${conteudo}
<rect x="3" y="3" width="${L - 6}" height="${A - 6}" rx="24" fill="none" stroke="#ffffff" stroke-opacity="0.25" stroke-width="4"/>
</svg>`

// Texto com contorno escuro (legível em cima de qualquer cenário)
const tx = (x, y, t, { tam = 24, peso = 'bold', cor = '#ffffff', ancora = 'start', contorno = true, op = 1 } = {}) =>
    `<text x="${x}" y="${y}" font-family="${FONTE}" font-size="${tam}" font-weight="${peso}" fill="${cor}" fill-opacity="${op}" text-anchor="${ancora}"${contorno ? ` stroke="#000000" stroke-opacity="0.75" stroke-width="${Math.max(3, tam / 6)}" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc(t)}</text>`

const painel = (x, y, w, h, op = 0.72) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#0b0b14" fill-opacity="${op}"/>`

// Sprite de pixel art (sem suavizar). espelhar: vira pro outro lado; silhueta: só a sombra preta (monstro não visto);
// derrotado: cinza e mais escuro (transparente se misturava com o cenário)
async function sprite(nome, x, y, tam, { espelhar = false, silhueta = false, derrotado = false, op = 1 } = {}) {
    const b64 = await spriteBase64(nome)
    if (!b64) return ''
    const virar = espelhar ? ` transform="translate(${2 * x + tam} 0) scale(-1 1)"` : ''
    return `<image x="${x}" y="${y}" width="${tam}" height="${tam}" opacity="${op}"${virar}${silhueta ? ' filter="url(#silhueta)"' : derrotado ? ' filter="url(#derrotado)"' : ''} image-rendering="optimizeSpeed" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${b64}"/>`
}
const spriteOuVazio = async (nome, x, y, tam, opcoes) => (await sprite(nome, x, y, tam, opcoes)) || semDesenho(x + tam * 0.15, y + tam * 0.15, tam * 0.7)

// Cenário de fundo (ou um degradê na cor do lugar)
async function fundo(cenario, cor = '#34495e') {
    const b64 = await spriteBase64(cenario)
    if (b64) return `<image x="0" y="0" width="${L}" height="${A}" preserveAspectRatio="xMidYMid slice" image-rendering="optimizeSpeed" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${b64}"/>`
    return `<rect width="${L}" height="${A}" fill="${cor}"/><rect width="${L}" height="${A}" fill="url(#escurecer)"/>`
}

const sombraNoChao = (cx, cy, rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx / 5}" fill="#000000" fill-opacity="0.35"/>`
// Sem *negrito* do WhatsApp e sem emoji (a fonte do SVG não desenha emoji colorido: ficaria um buraco)
const semMarkdown = (t) => String(t ?? '').replace(/[*_~]/g, '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]\uFE0F?(\u200D[\p{Extended_Pictographic}]\uFE0F?)*/gu, '').replace(/\s{2,}/g, ' ').trim()

// ---- lugar: onde o herói está ----
// d: { lugar: { nome, cenario, cor }, heroi: { nome, classe, nivel, hp, hpMax, xp, xpMax, energia, energiaMax, energiaCheia },
//      objetivo: { texto } }
export async function svgLugar(d) {
    const h = d.heroi
    const classe = `${h.classe[0].toUpperCase()}${h.classe.slice(1)}`
    const largNome = 60 + d.lugar.nome.length * 15
    return svg(`${await fundo(d.lugar.cenario, d.lugar.cor)}
<rect width="${L}" height="${A}" fill="url(#escurecer)"/>
${painel(20, 20, largNome, 50, 0.6)}${tx(20 + largNome / 2, 54, d.lugar.nome, { tam: 26, ancora: 'middle' })}
${sombraNoChao(150, 420, 90)}${await sprite(`classes/${h.classe}`, 38, 196, 224)}
${painel(296, 92, 484, 340)}
${tx(322, 136, h.nome, { tam: 32, contorno: false })}
${tx(322, 166, `${classe} · Nível ${h.nivel}`, { tam: 20, peso: 'normal', contorno: false, op: 0.85 })}
${barra(322, 202, 432, h.hp, h.hpMax, '#e74c3c', `Vida ${h.hp}/${h.hpMax}`)}
${barra(322, 252, 432, h.xp, h.xpMax, '#3498db', `XP ${h.xp}/${h.xpMax}`)}
${barra(322, 302, 432, h.energia, h.energiaMax, '#f1c40f', `Energia ${h.energia}/${h.energiaMax}${h.energiaCheia ? ` · cheia em ${h.energiaCheia}` : ''}`)}
${d.objetivo ? `${tx(322, 356, 'PRÓXIMO OBJETIVO', { tam: 15, contorno: false, cor: '#f9e79f' })}
${quebrarLinhas(semMarkdown(d.objetivo.texto), 40, 2).map((l, n) => tx(322, 384 + n * 26, l, { tam: 20, peso: 'normal', contorno: false })).join('\n')}` : ''}`)
}

// ---- fala de um NPC ----
// d: { cenario, cor, npc: { nome, emoji, retrato }, fala }
export async function svgNpc(d) {
    const linhas = quebrarLinhas(semMarkdown(d.fala), 31, 7)
    const topo = 205 - linhas.length * 17
    return svg(`${await fundo(d.cenario, d.cor)}
<rect width="${L}" height="${A}" fill="#000000" fill-opacity="0.35"/>
<rect x="36" y="70" width="264" height="264" rx="20" fill="#1b1b2a" fill-opacity="0.9" stroke="#d4ac0d" stroke-width="5"/>
${await spriteOuVazio(d.npc.retrato, 56, 90, 224)}
${painel(36, 348, 264, 52, 0.8)}${tx(168, 383, d.npc.nome, { tam: Math.min(24, 420 / d.npc.nome.length), ancora: 'middle', contorno: false })}
<path d="M 330 190 L 300 205 L 330 222 Z" fill="#fdf6e3"/>
<rect x="328" y="60" width="440" height="300" rx="26" fill="#fdf6e3"/>
${linhas.map((l, n) => tx(354, topo + n * 34, l, { tam: 23, peso: 'normal', cor: '#2c2416', contorno: false })).join('\n')}`)
}

// ---- resultado de uma luta automática ----
// d: { cenario, cor, heroi: { classe, nome, hp, hpMax }, monstro: { nome, emoji, hp, hpMax }, venceu, recompensa (texto),
//      drop: { sprite, nome }?, novo (primeira vez no bestiário), subiu }
export async function svgResultado(d) {
    const titulo = d.venceu ? 'VITÓRIA!' : 'DERROTA...'
    return svg(`${await fundo(d.cenario, d.cor)}
<rect width="${L}" height="${A}" fill="#000000" fill-opacity="0.25"/>
${tx(L / 2, 76, titulo, { tam: 44, ancora: 'middle', cor: d.venceu ? '#f4d03f' : '#e74c3c' })}
${d.novo ? etiqueta(24 + 36 + 12 * 14, 24, 'BESTIÁRIO +1', '#1e8449') : ''}${d.subiu ? etiqueta(L - 24, 24, `NÍVEL ${d.subiu}!`, '#b9770e') : ''}
${sombraNoChao(170, 352, 90)}${await sprite(`classes/${d.heroi.classe}`, 58, 122, 224, { derrotado: !d.venceu })}
${sombraNoChao(630, 352, 90)}${await spriteOuVazio(spriteDoMonstro(d.monstro.nome), 518, 122, 224, { espelhar: true, derrotado: d.venceu })}
${barra(70, 120, 200, d.heroi.hp, d.heroi.hpMax, '#e74c3c', d.heroi.nome)}
${barra(530, 120, 200, d.monstro.hp, d.monstro.hpMax, '#e74c3c', d.monstro.nome)}
${tx(L / 2, 260, 'VS', { tam: 44, ancora: 'middle', cor: '#ffffff' })}
<rect x="0" y="366" width="${L}" height="${A - 366}" fill="#0b0b14" fill-opacity="0.8"/>
${d.drop
        ? `${tx(36, 418, semMarkdown(d.recompensa), { tam: 22, cor: '#f9e79f', contorno: false })}${await sprite(d.drop.sprite, 700, 372, 72)}${tx(694, 418, d.drop.nome, { tam: 18, ancora: 'end', contorno: false })}`
        : tx(L / 2, 418, semMarkdown(d.recompensa), { tam: 26, ancora: 'middle', cor: '#f9e79f', contorno: false })}`)
}

// ---- mapa ----
// d: { lugares: [{ id, nome, cenario, aberto, atual }], heroi: { classe } }
const POSICOES = { vila: [105, 310], floresta: [235, 160], minas: [375, 300], brejo: [505, 150], picos: [630, 295], castelo: [715, 150] }
export async function svgMapa(d) {
    const pontos = d.lugares.map((l) => POSICOES[l.id]).filter(Boolean)
    const trilha = `<polyline points="${pontos.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#7e5109" stroke-width="7" stroke-dasharray="16 12" stroke-linecap="round"/>`
    const nos = []
    const recortes = []
    for (const l of d.lugares) {
        const [x, y] = POSICOES[l.id] ?? [0, 0]
        const r = l.atual ? 64 : 56
        recortes.push(`<clipPath id="c-${l.id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>`)
        const b64 = await spriteBase64(l.cenario)
        const imagem = b64 ? `<image x="${x - r * 1.8}" y="${y - r}" width="${r * 3.6}" height="${r * 2}" clip-path="url(#c-${l.id})" preserveAspectRatio="xMidYMid slice" image-rendering="optimizeSpeed" style="image-rendering:pixelated" xlink:href="data:image/png;base64,${b64}"/>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="#566573"/>`
        const cadeado = l.aberto ? '' : `<circle cx="${x}" cy="${y}" r="${r}" fill="#1b1b1b" fill-opacity="0.65"/>
<path d="M ${x - 13} ${y - 2} v -10 a 13 13 0 0 1 26 0 v 10" fill="none" stroke="#d5d8dc" stroke-width="6"/>
<rect x="${x - 20}" y="${y - 3}" width="40" height="30" rx="5" fill="#d5d8dc"/>`
        nos.push(`${l.atual ? `<circle cx="${x}" cy="${y}" r="${r + 16}" fill="url(#brilhoRpg)"/>` : ''}${imagem}${cadeado}
<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${l.aberto ? '#d4ac0d' : '#7f8c8d'}" stroke-width="${l.atual ? 7 : 5}"/>
${tx(x, y + r + 28, l.nome.split(' ')[0], { tam: 17, ancora: 'middle', cor: l.aberto ? '#3e2723' : '#7b7d7d', contorno: false })}`)
    }
    const atual = d.lugares.find((l) => l.atual)
    const [hx, hy] = POSICOES[atual?.id] ?? [0, 0]
    return svg(`<rect width="${L}" height="${A}" fill="url(#pergaminho)"/>
${tx(L / 2, 50, 'MAPA DO REINO', { tam: 30, ancora: 'middle', cor: '#5d4037', contorno: false })}
${trilha}${nos.join('\n')}
${atual ? await sprite(`classes/${d.heroi.classe}`, hx + 30, hy - 120, 88) : ''}`,
    `<linearGradient id="pergaminho" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e7c1"/><stop offset="1" stop-color="#d9bf83"/></linearGradient>${recortes.join('')}`)
}

// ---- jornada: o progresso do herói ----
// d: { heroi: { nome, classe, nivel, xp, xpMax }, cor, fragmentos (0..5), ciclo, seqDias, pvp: { rating, posicao },
//      terras: [nomes abertos], bestiario: [{ nome, emoji, visto }] }
const losango = (x, y, cheio) => `<path d="M ${x} ${y - 20} L ${x + 15} ${y} L ${x} ${y + 20} L ${x - 15} ${y} Z" fill="${cheio ? '#f4d03f' : 'none'}" stroke="${cheio ? '#b7950b' : '#7f8c8d'}" stroke-width="3"/>`
export async function svgJornada(d) {
    const h = d.heroi
    const vistos = d.bestiario.filter((m) => m.visto).length
    const figuras = []
    for (const [i, m] of d.bestiario.entries()) {
        const x = 312 + (i % 6) * 76
        const y = 262 + Math.floor(i / 6) * 82
        figuras.push(`<rect x="${x}" y="${y}" width="68" height="68" rx="10" fill="#000000" fill-opacity="0.3"/>${await sprite(spriteDoMonstro(m.nome), x + 2, y + 2, 64, { silhueta: !m.visto, op: m.visto ? 1 : 0.45 })}`)
    }
    return svg(`<rect width="${L}" height="${A}" fill="url(#fundoJornada)"/>
${await sprite(`classes/${h.classe}`, 40, 30, 210)}
${tx(150, 272, h.nome, { tam: Math.min(28, 380 / Math.max(1, h.nome.length)), ancora: 'middle', contorno: false })}
${tx(150, 302, `Nível ${h.nivel}${d.ciclo ? ` · Novo Jogo+ ${d.ciclo}` : ''}`, { tam: 20, peso: 'normal', ancora: 'middle', contorno: false })}
${barra(40, 332, 220, h.xp, h.xpMax, '#3498db', `XP ${h.xp}/${h.xpMax}`)}
${tx(40, 400, `Sequência: ${d.seqDias} dia${d.seqDias === 1 ? '' : 's'}`, { tam: 20, contorno: false, cor: '#f5b041' })}
${tx(40, 428, d.pvp ? `PvP: ${d.pvp.rating}${d.pvp.posicao ? ` · ${d.pvp.posicao}º lugar` : ''}` : '', { tam: 20, contorno: false, cor: '#aed6f1' })}
${painel(292, 24, 488, 402, 0.35)}
${tx(312, 62, `FRAGMENTOS DA COROA  ${d.fragmentos}/5`, { tam: 18, contorno: false, cor: '#f9e79f' })}
${[0, 1, 2, 3, 4].map((i) => losango(340 + i * 60, 108, i < d.fragmentos)).join('')}
${tx(312, 176, 'TERRAS ABERTAS', { tam: 18, contorno: false, cor: '#f9e79f' })}
${tx(312, 206, (d.terras ?? []).join(' · '), { tam: 17, peso: 'normal', contorno: false })}
${tx(312, 248, `BESTIÁRIO  ${vistos}/${d.bestiario.length}`, { tam: 18, contorno: false, cor: '#f9e79f' })}
${figuras.join('\n')}`,
    `<linearGradient id="fundoJornada" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${d.cor ?? '#34495e'}"/><stop offset="1" stop-color="#11111b"/></linearGradient>`)
}

// ---- ranking ----
// d: { titulo, linhas: [{ pos, nome, classe, valor }] } (até 10)
export async function svgRanking(d) {
    const cores = ['#f4d03f', '#d5d8dc', '#dc7633']
    const linhas = []
    for (const [i, r] of d.linhas.slice(0, 10).entries()) {
        const y = 96 + i * 34
        linhas.push(`${i % 2 ? '' : `<rect x="30" y="${y}" width="${L - 60}" height="34" rx="8" fill="#ffffff" fill-opacity="0.06"/>`}
${tx(74, y + 25, `${r.pos}º`, { tam: 22, ancora: 'end', cor: cores[r.pos - 1] ?? '#ffffff', contorno: false })}
${r.classe ? await sprite(`classes/${r.classe}`, 88, y + 1, 32) : ''}
${tx(132, y + 25, r.nome.slice(0, 30), { tam: 21, peso: 'normal', contorno: false })}
${tx(L - 46, y + 25, r.valor, { tam: 21, ancora: 'end', cor: '#f9e79f', contorno: false })}`)
    }
    return svg(`<rect width="${L}" height="${A}" fill="url(#fundoRanking)"/>
${tx(L / 2, 62, d.titulo, { tam: 32, ancora: 'middle' })}
${linhas.join('\n')}`,
    '<linearGradient id="fundoRanking" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a235a"/><stop offset="1" stop-color="#11111b"/></linearGradient>')
}

// ---- subiu de nível ----
// d: { heroi: { nome, classe, nivel }, cor, novidades: [texto] }
export async function svgNivel(d) {
    return svg(`<rect width="${L}" height="${A}" fill="url(#fundoNivel)"/>
<circle cx="170" cy="230" r="190" fill="url(#brilhoRpg)"/>
${await sprite(`classes/${d.heroi.classe}`, 58, 118, 224)}
${tx(340, 112, 'SUBIU DE NÍVEL!', { tam: 40, cor: '#f4d03f' })}
${tx(340, 196, `Nível ${d.heroi.nivel}`, { tam: 68 })}
${tx(340, 236, d.heroi.nome, { tam: 24, peso: 'normal' })}
${(d.novidades ?? []).slice(0, 4).map((n, i) => tx(340, 290 + i * 34, `+ ${semMarkdown(n)}`, { tam: 21, peso: 'normal', cor: '#d5f5e3' })).join('\n')}`,
    `<radialGradient id="fundoNivel" cx="0.3" cy="0.5" r="0.9"><stop offset="0" stop-color="${d.cor ?? '#b9770e'}"/><stop offset="1" stop-color="#11111b"/></radialGradient>`)
}

// ---- equipamento: o que o herói está usando ----
// d: { heroi: { nome, classe, nivel }, cor, slots: [{ rotulo, sprite, nome, bonus, vazio }], stats: { hpMax, atk, def, crit } }
export async function svgEquipamento(d) {
    const slots = []
    for (const [i, s] of d.slots.entries()) {
        const y = 92 + i * 104
        slots.push(`${painel(300, y, 470, 92, 0.6)}
<rect x="312" y="${y + 8}" width="76" height="76" rx="12" fill="#ffffff" fill-opacity="0.08"/>
${s.vazio ? tx(350, y + 58, '—', { tam: 34, ancora: 'middle', contorno: false, op: 0.5 }) : await spriteOuVazio(s.sprite, 314, y + 10, 72)}
${tx(404, y + 27, s.rotulo.toUpperCase(), { tam: 15, contorno: false, op: 0.65 })}
${tx(404, y + 56, s.nome.slice(0, 26), { tam: 25, contorno: false, op: s.vazio ? 0.55 : 1 })}
${s.bonus ? tx(404, y + 81, s.bonus, { tam: 17, contorno: false, cor: '#f9e79f' }) : ''}`)
    }
    const st = d.stats
    return svg(`<rect width="${L}" height="${A}" fill="url(#fundoEquip)"/>
<circle cx="150" cy="250" r="170" fill="url(#brilhoRpg)" opacity="0.35"/>
${tx(30, 58, d.heroi.nome, { tam: 32 })}
${tx(770, 58, `Nível ${d.heroi.nivel}`, { tam: 24, ancora: 'end', peso: 'normal' })}
${sombraNoChao(150, 382, 90)}${await sprite(`classes/${d.heroi.classe}`, 38, 150, 224)}
${slots.join('\n')}
<rect x="0" y="${A - 50}" width="${L}" height="50" fill="#0b0b14" fill-opacity="0.85"/>
${tx(L / 2, A - 17, `Vida ${st.hpMax}   ·   Ataque ${st.atk}   ·   Defesa ${st.def}   ·   Crítico ${Math.round(st.crit * 100)}%`, { tam: 22, ancora: 'middle', contorno: false })}`,
    `<linearGradient id="fundoEquip" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${d.cor ?? '#34495e'}"/><stop offset="1" stop-color="#11111b"/></linearGradient>`)
}

export const cartaoEquipamento = seguro(svgEquipamento)
export const cartaoLugar = seguro(svgLugar)
export const cartaoNpc = seguro(svgNpc)
export const cartaoResultado = seguro(svgResultado)
export const cartaoMapa = seguro(svgMapa)
export const cartaoJornada = seguro(svgJornada)
export const cartaoRanking = seguro(svgRanking)
export const cartaoNivel = seguro(svgNivel)
