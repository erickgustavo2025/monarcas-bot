// Regras do RPG: classes, equipamentos, monstros e combate. Os comandos só chamam isto.
import { buscarHeroi, salvarHeroi } from './banco.js'
import { sortear, escolher } from './util.js'

export const CLASSES = {
    guerreiro: { emoji: '🛡️', hp: 120, atk: 12, def: 8, cresce: { hp: 14, atk: 2, def: 1.5 }, perk: 'Aguenta muito dano' },
    mago: { emoji: '🔮', hp: 90, atk: 16, def: 4, cresce: { hp: 10, atk: 3, def: 0.8 }, perk: 'Magia ignora metade da defesa' },
    arqueiro: { emoji: '🏹', hp: 100, atk: 14, def: 6, cresce: { hp: 11, atk: 2.4, def: 1 }, perk: 'Ataque equilibrado e preciso' },
    ladino: { emoji: '🗡️', hp: 95, atk: 13, def: 5, cresce: { hp: 11, atk: 2.2, def: 1 }, perk: '25% de chance de golpe crítico (2x)' },
    clerigo: { emoji: '✨', hp: 110, atk: 10, def: 7, cresce: { hp: 13, atk: 1.8, def: 1.4 }, perk: 'Se cura 6% do HP a cada rodada' }
}

// [id, nome, preço, bônus]
export const ARMAS = [
    ['graveto', 'Graveto', 0, 0], ['espada_ferro', 'Espada de Ferro', 300, 5], ['espada_aco', 'Espada de Aço', 900, 12],
    ['lamina_rubi', 'Lâmina de Rubi', 2500, 24], ['excalibur', 'Excalibur', 8000, 45]
]
export const ARMADURAS = [
    ['trapos', 'Trapos', 0, 0], ['couro', 'Armadura de Couro', 250, 4], ['malha', 'Cota de Malha', 800, 9],
    ['placas', 'Armadura de Placas', 2200, 18], ['dragao', 'Armadura de Dragão', 7500, 34]
]
export const acharEquip = (texto) => {
    const t = String(texto ?? '').toLowerCase().replace(/\s+/g, '_')
    for (const [lista, tipo] of [[ARMAS, 'arma'], [ARMADURAS, 'armadura']]) {
        const e = lista.find(([id, nome]) => id === t || nome.toLowerCase().replace(/\s+/g, '_') === t)
        if (e) return { tipo, id: e[0], nome: e[1], preco: e[2], bonus: e[3] }
    }
}

// [nome, emoji, hp, atk, def, xp, moedas]
const MONSTROS = [
    ['Slime', '🟢', 40, 7, 1, 18, 30], ['Rato Gigante', '🐀', 50, 9, 2, 22, 38], ['Goblin', '👺', 70, 12, 4, 32, 55],
    ['Lobo Sombrio', '🐺', 95, 16, 6, 46, 80], ['Esqueleto', '💀', 120, 19, 8, 60, 105], ['Orc', '👹', 160, 24, 11, 85, 150],
    ['Troll', '🧌', 220, 30, 15, 120, 220], ['Vampiro', '🧛', 280, 38, 19, 170, 320], ['Golem de Pedra', '🗿', 380, 46, 28, 240, 450],
    ['Dragão', '🐉', 470, 52, 30, 400, 800]
]
export const BOSS = ['Hidra', '🐲', 900, 78, 40, 900, 2000]

export const xpParaProximo = (nivel) => Math.floor(50 * nivel ** 1.5)

export function statsDe(h) {
    const c = CLASSES[h.classe]
    const n = h.nivel - 1
    const arma = ARMAS.find((a) => a[0] === h.arma)?.[3] ?? 0
    const arm = ARMADURAS.find((a) => a[0] === h.armadura)?.[3] ?? 0
    return {
        hpMax: Math.round(c.hp + c.cresce.hp * n),
        atk: Math.round(c.atk + c.cresce.atk * n + arma),
        def: Math.round(c.def + c.cresce.def * n + arm)
    }
}

const REGEN_MS = 20_000 // 1 HP a cada 20s
// Devolve o herói com o HP já regenerado pelo tempo que passou
export function carregarHeroi(usuario) {
    const h = buscarHeroi(usuario)
    if (!h) return undefined
    const { hpMax } = statsDe(h)
    const agora = Date.now()
    h.hp = Math.min(hpMax, h.hp + Math.floor((agora - h.hp_ts) / REGEN_MS))
    h.hp_ts = agora
    return h
}

export function monstroPara(nivel, rnd = Math.random) {
    const faixa = Math.min(MONSTROS.length - 1, Math.floor((nivel - 1) / 2))
    const base = MONSTROS[Math.max(0, Math.min(MONSTROS.length - 1, faixa + (rnd() < 0.3 ? 1 : 0) - (rnd() < 0.25 ? 1 : 0)))]
    const f = 1 + 0.004 * nivel
    return { nome: base[0], emoji: base[1], hp: Math.round(base[2] * f), atk: Math.round(base[3] * f), def: Math.round(base[4] * f), xp: base[5], moedas: base[6] }
}
export const chefe = (nivel) => {
    const f = 1 + 0.012 * nivel
    return { nome: BOSS[0], emoji: BOSS[1], hp: Math.round(BOSS[2] * f), atk: Math.round(BOSS[3] * f), def: Math.round(BOSS[4] * f), xp: BOSS[5], moedas: BOSS[6] }
}

// Simula uma luta inteira. Muda h.hp. Retorna { venceu, rodadas, danoCausado, danoSofrido }
export function lutar(h, monstro) {
    const s = statsDe(h)
    const c = CLASSES[h.classe]
    let hpMonstro = monstro.hp
    let rodadas = 0; let causado = 0; let sofrido = 0
    while (h.hp > 0 && hpMonstro > 0 && rodadas < 40) {
        rodadas++
        const defAlvo = h.classe === 'mago' ? monstro.def / 2 : monstro.def
        let dano = Math.max(1, Math.round(s.atk * (0.8 + Math.random() * 0.4) - defAlvo / 2))
        if (h.classe === 'ladino' && Math.random() < 0.25) dano *= 2
        hpMonstro -= dano; causado += dano
        if (hpMonstro <= 0) break
        const recebido = Math.max(1, Math.round(monstro.atk * (0.8 + Math.random() * 0.4) - s.def / 2))
        h.hp -= recebido; sofrido += recebido
        if (h.classe === 'clerigo' && h.hp > 0) h.hp = Math.min(s.hpMax, h.hp + Math.round(s.hpMax * 0.06))
    }
    return { venceu: hpMonstro <= 0 && h.hp > 0, rodadas, danoCausado: causado, danoSofrido: sofrido }
}

// Dá XP e sobe de nível quantas vezes precisar. Retorna quantos níveis subiu.
export function ganharXpHeroi(h, xp) {
    h.xp += xp
    let subiu = 0
    while (h.xp >= xpParaProximo(h.nivel)) {
        h.xp -= xpParaProximo(h.nivel); h.nivel++; subiu++
    }
    if (subiu) h.hp = statsDe(h).hpMax // sobe de nível = cura total
    return subiu
}

export const guardar = (h) => { h.hp_ts = Date.now(); salvarHeroi(h) }
export { sortear, escolher }
