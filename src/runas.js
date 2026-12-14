// Runas: encaixadas na arma, mudam o jeito de bater. Cada uma tem tipo, raridade e qualidade de nascença (q).
// O valor cresce com a raridade (as mesmas faixas dos itens: um Mítico nunca é pior que um Lendário).
// A graça: cada runa valoriza atributos diferentes. Chuva de Golpes (5 golpes) rola o crítico 5 vezes e paga a
// defesa 5 vezes (crítico e perfuração rendem); Ácido ignora defesa e só escala com ataque; e assim por diante.
import { FAIXA, RARIDADES, NOME_RARIDADE, EMOJI_RARIDADE, ordemRaridade } from './loot.js'

const pct = (v) => `${Math.round(v * 1000) / 10}%`.replace('.0%', '%')

// valor(m): o número da runa com o multiplicador m da raridade (1,0 a 2,7)
export const RUNAS = {
    chuva: {
        nome: 'Chuva de Golpes', emoji: '🌧️', chance: 0.3, sprite: 'runas/chuva', rende: 'perfuração (contra boss com muita defesa)',
        valor: (m) => 0.18 + 0.27 * m, defK: 2.5, texto: (v, c) => `${pct(c)} de chance: 5 golpes rápidos de ${pct(v)} (cada um rola o crítico e bate fraco na armadura: perfuração rende muito)`
    },
    devastador: {
        nome: 'Golpe Devastador', emoji: '☄️', chance: 0.2, sprite: 'runas/devastador', rende: 'dano crítico',
        valor: (m) => 0.95 * m, texto: (v, c) => `${pct(c)} de chance: 1 golpe de ${pct(v)} que é sempre crítico`
    },
    trovao: {
        nome: 'Trovão', emoji: '⚡', chance: null, chanceCom: (a) => Math.min(0.8, 0.1 + (a.crit ?? 0)), sprite: 'runas/trovao', rende: 'chance de crítico',
        valor: (m) => 0.55 * m, texto: (v) => `Chance de 10% + a sua chance de crítico: um raio extra de ${pct(v)} que ignora defesa`
    },
    eco: {
        nome: 'Eco', emoji: '🔁', chance: null, sprite: 'runas/eco', rende: 'tudo que o golpe normal já usa',
        valor: (m) => Math.min(0.5, 0.15 * m), texto: (v) => `${pct(v)} de chance de repetir o ataque`
    },
    acido: {
        nome: 'Ácido', emoji: '🧪', chance: 1, sprite: 'runas/acido', rende: 'ataque (perfuração e crítico não ajudam)',
        valor: (m) => 0.1 * m, texto: (v) => `Todo ataque corrói: +${pct(v)} do ataque que ignora defesa`
    },
    vampirica: {
        nome: 'Vampírica', emoji: '🦇', chance: 0.35, sprite: 'runas/vampirica', rende: 'ataque e crítico (cura pelo dano)',
        valor: (m) => 0.25 * m, texto: (v, c) => `${pct(c)} de chance: cura ${pct(v)} do dano causado`
    },
    executor: {
        nome: 'Executor', emoji: '🪓', chance: 1, sprite: 'runas/executor', rende: 'ataque (vale no fim da luta)',
        valor: (m) => 0.35 * m, texto: (v) => `+${pct(v)} de dano em quem está abaixo de 35% da vida`
    },
    furia: {
        nome: 'Fúria', emoji: '😤', chance: 1, sprite: 'runas/furia', rende: 'lutas longas (vida e defesa)',
        valor: (m) => 0.025 * m, texto: (v) => `Cada ataque soma +${pct(v)} de dano (até 10 vezes)`
    },
    gelo: {
        nome: 'Gelo', emoji: '🧊', chance: null, sprite: 'runas/gelo', rende: 'sobreviver (o inimigo perde a vez)',
        valor: (m) => Math.min(0.4, 0.1 * m), texto: (v) => `${pct(v)} de chance de congelar a cada ataque`
    },
    espectral: {
        nome: 'Lâmina Espectral', emoji: '👻', chance: 1, sprite: 'runas/espectral', rende: 'ataque (contra defesa alta)',
        valor: (m) => Math.min(0.6, 0.25 * m), texto: (v) => `Ataques ignoram mais ${pct(v)} da defesa`
    }
}
export const TIPOS_RUNA = Object.keys(RUNAS)
export const MAX_FURIA = 10

// Multiplicador da raridade com a qualidade q (0..1)
const mult = (raridade, q) => FAIXA[raridade][0] + Math.max(0, Math.min(1, q)) * (FAIXA[raridade][1] - FAIXA[raridade][0])
export const valorDaRuna = (r) => RUNAS[r.tipo].valor(mult(r.raridade, r.q))
export const chanceDaRuna = (r, ator = {}) => RUNAS[r.tipo].chanceCom?.(ator) ?? RUNAS[r.tipo].chance ?? valorDaRuna(r)
export const faixaDaRuna = (r) => [RUNAS[r.tipo].valor(mult(r.raridade, 0)), RUNAS[r.tipo].valor(mult(r.raridade, 1))]
export const textoDaRuna = (r) => RUNAS[r.tipo].texto(valorDaRuna(r), RUNAS[r.tipo].chance)
export const codigoDaRuna = (id) => `#R${Number(id).toString(36).toUpperCase()}`
export const idDaRuna = (texto) => {
    const m = String(texto ?? '').trim().toUpperCase().match(/^#?R([0-9A-Z]+)$/)
    return m ? parseInt(m[1], 36) : null
}
export function fichaDaRuna(r) {
    if (!r) return null
    const d = RUNAS[r.tipo]
    return {
        ...r, codigo: codigoDaRuna(r.id), nome: `Runa ${d.nome}`, emoji: d.emoji, sprite: d.sprite, valor: valorDaRuna(r), faixa: faixaDaRuna(r),
        qualidade: Math.round(r.q * 100), texto: textoDaRuna(r), rende: d.rende, encaixada: Boolean(r.arma),
        nomeRaridade: NOME_RARIDADE[r.raridade], emojiRaridade: EMOJI_RARIDADE[r.raridade]
    }
}
export const nomeDaRuna = (f) => `${f.emojiRaridade} ${f.emoji} ${f.nome} ${f.codigo}`
// Encaixes da arma: Mítico e Secreto têm 2
export const encaixesDaArma = (arma) => (arma && ordemRaridade(arma.raridade) >= ordemRaridade('mitico') ? 2 : 1)

// ---- forja: poeira vira runa ----
// 100 de poeira: até Rara. 500: até Épica. 1000: Lendária, Mítica e Secreta ficam possíveis. Mais poeira, mais chance.
export const FORJA_MINIMO = 100
export const FORJA_TETO = 5000 // acima disso não melhora mais
export const ESCOLHER_TIPO = 1.5 // escolher o tipo custa +50%
export function chancesDaForja(poeira) {
    const p = Math.min(poeira, FORJA_TETO)
    if (p < FORJA_MINIMO) return null
    let c
    if (p < 500) {
        const x = (p - 100) / 400
        c = { raro: 0.15 + 0.6 * x }
    } else if (p < 1000) {
        const x = (p - 500) / 500
        c = { epico: 0.1 + 0.5 * x, raro: 0.5 - 0.15 * x }
    } else {
        const x = (p - 1000) / (FORJA_TETO - 1000)
        c = { secreto: 0.002 + 0.018 * x, mitico: 0.02 + 0.1 * x, lendario: 0.08 + 0.42 * x, epico: 0.4 - 0.1 * x, raro: 0.35 - 0.29 * x }
    }
    const soma = Object.values(c).reduce((a, b) => a + b, 0)
    const tudo = Object.fromEntries(RARIDADES.map((r) => [r, c[r] ?? 0]))
    tudo.comum = Math.max(0, 1 - soma)
    return tudo
}
export function sortearDaForja(poeira, rnd = Math.random) {
    const c = chancesDaForja(poeira)
    let x = rnd()
    for (const r of [...RARIDADES].reverse()) { if ((x -= c[r]) < 0) return r }
    return 'comum'
}

// ---- na luta ----
// Ataque normal com as runas do atacante. Quem chama passa como bater (aplica um golpe e devolve o resultado) e
// como ferir/curar/congelar. alvo: { hp, hpMax }. Retorna { linhas, resultados }.
// bater(mult, { ignorarDef, perfuracaoExtra, critico, defK (quanto da defesa pesa, relativo ao normal) }) => { dano, ehCritico, esquivou, ... }
export function atacarComRunas(ator, alvo, { bater, ferir, curar, congelar, textoGolpe = (r) => String(r.dano), rnd = Math.random }) {
    const runas = (ator.runas ?? []).map((r) => ({ ...r, valor: valorDaRuna(r), chance: chanceDaRuna(r, ator) }))
    const linhas = []
    const resultados = []
    // passivas: valem pra todos os golpes deste ataque
    let multBase = 1
    let perf = 0
    for (const r of runas) {
        if (r.tipo === 'furia') { ator.furia = Math.min(MAX_FURIA, (ator.furia ?? 0) + 1); multBase *= 1 + r.valor * ator.furia }
        if (r.tipo === 'executor' && alvo.hpMax && alvo.hp < alvo.hpMax * 0.35) multBase *= 1 + r.valor
        if (r.tipo === 'espectral') perf += r.valor
    }
    const golpe = (m, o = {}) => { const res = bater(m * multBase, { perfuracaoExtra: perf, ...o }); resultados.push(res); return res }
    // a que troca o ataque: Chuva ou Devastador (se as duas ativarem, vale a Chuva)
    const ativas = runas.filter((r) => rnd() < r.chance)
    const troca = ativas.find((r) => r.tipo === 'chuva') ?? ativas.find((r) => r.tipo === 'devastador')
    if (troca?.tipo === 'chuva') {
        const hits = []
        for (let i = 0; i < 5 && alvo.hp > 0; i++) hits.push(golpe(troca.valor, { defK: RUNAS.chuva.defK }))
        linhas.push(`${RUNAS.chuva.emoji} *Chuva de Golpes!* ${hits.map(textoGolpe).join(' + ')}`)
    } else if (troca?.tipo === 'devastador') {
        linhas.push(`${RUNAS.devastador.emoji} *Golpe Devastador!* ${textoGolpe(golpe(troca.valor, { critico: true }))}`)
    } else {
        linhas.push(null) // o ataque normal: quem chama escreve a linha de sempre
        golpe(1)
    }
    const principal = resultados.reduce((a, r) => a + (r.esquivou ? 0 : r.dano), 0)
    for (const r of ativas) {
        if (alvo.hp <= 0) break
        if (r.tipo === 'trovao') linhas.push(`${RUNAS.trovao.emoji} Trovão: ${textoGolpe(golpe(r.valor, { ignorarDef: true }))}`)
        if (r.tipo === 'eco') linhas.push(`${RUNAS.eco.emoji} Eco: ${textoGolpe(golpe(1))}`)
        if (r.tipo === 'acido' && principal > 0) { const d = Math.max(1, Math.round(ator.atk * (ator.K ?? 1) * r.valor)); ferir(d); linhas.push(`${RUNAS.acido.emoji} Ácido: *${d}*`) }
        if (r.tipo === 'vampirica' && principal > 0) { const c = Math.round(principal * r.valor); curar(c); linhas.push(`${RUNAS.vampirica.emoji} Vampírica: +${c} de vida`) }
        if (r.tipo === 'gelo' && principal > 0) { congelar(); linhas.push(`${RUNAS.gelo.emoji} Congelou!`) }
    }
    return { linhas, resultados }
}

// Dano médio extra das runas (pro !build): mult é o dano médio de um golpe normal; danoDe(m, o) dá o dano médio de
// um golpe com multiplicador m. Conta as passivas pela metade da luta (Fúria a ~5 cargas, Executor 1/3 das vezes).
export function danoMedioComRunas(runas, normal, danoDe, atk, ator = {}) {
    if (!runas?.length) return normal
    let multBase = 1
    let perf = 0
    for (const r0 of runas) {
        const r = { ...r0, valor: valorDaRuna(r0) }
        if (r.tipo === 'furia') multBase *= 1 + r.valor * 5
        if (r.tipo === 'executor') multBase *= 1 + r.valor / 3
        if (r.tipo === 'espectral') perf += r.valor
    }
    const golpe = (m, o = {}) => danoDe(m * multBase, { perfuracaoExtra: perf, ...o })
    const at = runas.map((r) => ({ ...r, valor: valorDaRuna(r), chance: chanceDaRuna(r, ator) }))
    const pChuva = at.filter((r) => r.tipo === 'chuva').reduce((a, r) => a + r.chance, 0)
    const pDev = (1 - pChuva) * at.filter((r) => r.tipo === 'devastador').reduce((a, r) => a + r.chance, 0)
    const chuva = at.find((r) => r.tipo === 'chuva')
    const dev = at.find((r) => r.tipo === 'devastador')
    let media = (1 - pChuva - pDev) * golpe(1) + (chuva ? pChuva * 5 * golpe(chuva.valor, { defK: RUNAS.chuva.defK }) : 0) + (dev ? pDev * golpe(dev.valor, { critico: true }) : 0)
    for (const r of at) {
        if (r.tipo === 'trovao') media += r.chance * golpe(r.valor, { ignorarDef: true })
        if (r.tipo === 'eco') media += r.chance * golpe(1)
        if (r.tipo === 'acido') media += atk * r.valor
    }
    return media
}
