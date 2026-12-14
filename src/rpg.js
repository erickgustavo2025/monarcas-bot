// Regras do RPG: classes, equipamentos, monstros e combate. Os comandos só chamam isto.
import { buscarHeroi, salvarHeroi, clanDe, xpProClan, mudarMoedas, quantidadeDoItem, tirarItem } from './banco.js'
import { sortear, escolher } from './util.js'

export const CLASSES = {
    guerreiro: { emoji: '🛡️', hp: 120, atk: 12, def: 8, cresce: { hp: 14, atk: 2.3, def: 1.5 }, perk: 'Muita vida e defesa; Golpe Brutal atordoa' },
    mago: { emoji: '🔮', hp: 96, atk: 16, def: 4, cresce: { hp: 11.5, atk: 3, def: 0.9 }, perk: 'Bola de Fogo ignora a defesa' },
    arqueiro: { emoji: '🏹', hp: 100, atk: 14, def: 6, cresce: { hp: 11.5, atk: 2.5, def: 1.05 }, perk: 'Equilibrado; Chuva de Flechas acerta 3 vezes' },
    ladino: { emoji: '🗡️', hp: 102, atk: 14, def: 5, cresce: { hp: 12, atk: 2.6, def: 1.1 }, perk: '25% de chance de crítico' },
    clerigo: { emoji: '✨', hp: 110, atk: 11, def: 7, cresce: { hp: 12.5, atk: 2.15, def: 1.3 }, perk: 'Resistente; Luz Sagrada cura e fere' }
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
export const MONSTROS = [
    ['Slime', '🟢', 40, 7, 1, 18, 30], ['Rato Gigante', '🐀', 50, 9, 2, 22, 38], ['Goblin', '👺', 70, 12, 4, 32, 55],
    ['Lobo Sombrio', '🐺', 95, 16, 6, 46, 80], ['Esqueleto', '💀', 120, 19, 8, 60, 105], ['Orc', '👹', 160, 24, 11, 85, 150],
    ['Troll', '🧌', 220, 30, 15, 120, 220], ['Vampiro', '🧛', 280, 38, 19, 170, 320], ['Golem de Pedra', '🗿', 380, 46, 28, 240, 450],
    ['Dragão', '🐉', 470, 52, 30, 400, 800]
]
export const BOSS = ['Hidra', '🐲', 900, 78, 40, 900, 2000]

// Acessórios: vêm dos baús. Bônus em porcentagem sobre os atributos.
export const RARIDADES = { comum: '⚪', raro: '🔵', epico: '🟣', lendario: '🟡' }
export const ACESSORIOS = {
    anel_cobre: { nome: 'Anel de Cobre', raridade: 'comum', atk: 0.03 },
    colar_osso: { nome: 'Colar de Osso', raridade: 'comum', def: 0.04 },
    anel_prata: { nome: 'Anel de Prata', raridade: 'raro', atk: 0.06, hp: 0.03 },
    amuleto_sorte: { nome: 'Amuleto da Sorte', raridade: 'raro', crit: 0.06 },
    olho_dragao: { nome: 'Olho de Dragão', raridade: 'epico', atk: 0.10, crit: 0.03 },
    manto_sombras: { nome: 'Manto das Sombras', raridade: 'epico', def: 0.10, hp: 0.06 },
    coroa_monarca: { nome: 'Coroa do Monarca', raridade: 'lendario', atk: 0.15, hp: 0.12 },
    asas_monarca: { nome: 'Asas da Monarca', raridade: 'lendario', def: 0.14, crit: 0.08 }
}
export const descreverAcessorio = (id) => {
    const a = ACESSORIOS[id]
    if (!a) return '—'
    const b = [a.atk && `+${a.atk * 100}% ⚔️`, a.def && `+${a.def * 100}% 🛡️`, a.hp && `+${a.hp * 100}% ❤️`, a.crit && `+${a.crit * 100}% crítico`].filter(Boolean)
    return `${RARIDADES[a.raridade]} ${a.nome} (${b.join(', ')})`
}

export const xpParaProximo = (nivel) => Math.floor(50 * nivel ** 1.5)

export function statsDe(h) {
    const c = CLASSES[h.classe]
    const n = h.nivel - 1
    const arma = ARMAS.find((a) => a[0] === h.arma)?.[3] ?? 0
    const arm = ARMADURAS.find((a) => a[0] === h.armadura)?.[3] ?? 0
    const ac = ACESSORIOS[h.acessorio] ?? {}
    return {
        hpMax: Math.round((c.hp + c.cresce.hp * n) * (1 + (ac.hp ?? 0))),
        atk: Math.round((c.atk + c.cresce.atk * n + arma) * (1 + (ac.atk ?? 0))),
        def: Math.round((c.def + c.cresce.def * n + arm) * (1 + (ac.def ?? 0))),
        crit: (h.classe === 'ladino' ? 0.25 : 0.08) + (ac.crit ?? 0)
    }
}

// Vida volta 1% da máxima por minuto (cheia em 100 min em qualquer nível; antes era 1 HP a cada 20s e no nível
// alto levava horas)
export const REGEN_CHEIA_MS = 100 * 60_000
// Energia: 40 (+5 por renascimento), +1 a cada 5 min (cheia em ~3h20). Era 15 e 10 min: vivia acabando.
export const ENERGIA_MAX = 40
export const ENERGIA_MS = 5 * 60_000
export const energiaMax = (h) => ENERGIA_MAX + 5 * (h?.renascimentos ?? 0)
// Quanto dá pra acumular passando do máximo com energético
export const energiaAcumulavel = (h) => Math.round(energiaMax(h) * 1.5)

// Devolve o herói com HP e energia já regenerados pelo tempo que passou
export function carregarHeroi(usuario) {
    const h = buscarHeroi(usuario)
    if (!h) return undefined
    const { hpMax } = statsDe(h)
    const agora = Date.now()
    // o relógio só anda o tempo que virou vida (igual à energia): quem joga sem parar não perde a sobra
    const msPorHp = REGEN_CHEIA_MS / hpMax
    if (!h.hp_ts || h.hp >= hpMax) { h.hp = Math.min(h.hp, hpMax); h.hp_ts = agora } else {
        const ganhos = Math.floor((agora - h.hp_ts) / msPorHp)
        if (ganhos > 0) {
            h.hp = Math.min(hpMax, h.hp + ganhos)
            h.hp_ts = h.hp >= hpMax ? agora : h.hp_ts + ganhos * msPorHp
        }
    }
    if (!h.energia_ts) h.energia_ts = agora
    const ganhos = Math.floor((agora - h.energia_ts) / ENERGIA_MS)
    const max = energiaMax(h)
    if (h.energia >= max) h.energia_ts = agora
    else if (ganhos > 0) {
        h.energia = Math.min(max, h.energia + ganhos)
        h.energia_ts = h.energia >= max ? agora : h.energia_ts + ganhos * ENERGIA_MS
    }
    return h
}

// Curandeira: 1 moeda a cada 2 HP perdidos; grátis até o nível 10 (pra não travar quem está começando)
export const CURA_GRATIS_ATE = 10
export const custoDaCura = (h, falta) => (h.nivel <= CURA_GRATIS_ATE ? 0 : Math.max(1, Math.ceil(falta / 2)))

// Gasta energia (salva depois com guardar). Retorna false se não tem.
export function gastarEnergia(h, qtd) {
    if (h.energia < qtd) return false
    if (h.energia >= energiaMax(h)) h.energia_ts = Date.now()
    h.energia -= qtd
    return true
}
export const tempoProximaEnergia = (h) => Math.max(0, Math.ceil((h.energia_ts + ENERGIA_MS - Date.now()) / 1000))

// Bônus do clã: +2% por nível do clã acima do 1 (máx. +18%)
export const nivelDoClan = (xp) => Math.min(10, Math.floor(Math.sqrt(xp / 150)) + 1)
export function bonusDoClan(usuario) {
    const c = clanDe(usuario)
    return c ? (nivelDoClan(c.xp) - 1) * 0.02 : 0
}

// Dá moedas e XP de uma vitória (com bônus do clã) e alimenta o XP do clã. Retorna o que foi dado.
export function recompensar(h, { xp = 0, moedas = 0, xpClan = 0 }) {
    const bonus = 1 + bonusDoClan(h.usuario)
    const ganhoXp = Math.round(xp * bonus)
    const ganhoMoedas = Math.round(moedas * bonus)
    const subiu = ganharXpHeroi(h, ganhoXp)
    if (ganhoMoedas) mudarMoedas(h.usuario, ganhoMoedas)
    if (xpClan) xpProClan(h.usuario, xpClan)
    return { xp: ganhoXp, moedas: ganhoMoedas, subiu, bonus }
}

// Todas as poções da mochila somadas (de qualquer tamanho)
export const pocoesDe = (usuario) => Object.keys(POCOES).reduce((t, id) => t + quantidadeDoItem(usuario, id), 0)

export function monstroPara(nivel, rnd = Math.random) {
    const faixa = Math.min(MONSTROS.length - 1, Math.floor((nivel - 1) / 2))
    const base = MONSTROS[Math.max(0, Math.min(MONSTROS.length - 1, faixa + (rnd() < 0.3 ? 1 : 0) - (rnd() < 0.25 ? 1 : 0)))]
    const f = 1 + 0.004 * nivel
    return { nome: base[0], emoji: base[1], hp: Math.round(base[2] * f), atk: Math.round(base[3] * f), def: Math.round(base[4] * f), xp: base[5], moedas: base[6] }
}
// Monstro de uma dificuldade escolhida: 'facil' (uma faixa abaixo), 'normal' ou 'dificil' (uma acima). Sem sorte:
// a mesma dificuldade no mesmo nível dá sempre o mesmo monstro (o que a pessoa viu no cartão é o que ela enfrenta).
export const DIFICULDADES = { facil: -1, normal: 0, dificil: 1 }
// Os três são sempre monstros diferentes (no começo e no fim da lista, a janela de 3 encosta na ponta).
export function monstroDaDificuldade(nivel, dificuldade) {
    const faixa = Math.min(MONSTROS.length - 1, Math.floor((nivel - 1) / 2))
    const inicio = Math.max(0, Math.min(MONSTROS.length - 3, faixa - 1)) // índice do fácil
    const base = MONSTROS[inicio + 1 + (DIFICULDADES[dificuldade] ?? 0)]
    const f = 1 + 0.004 * nivel
    return { nome: base[0], emoji: base[1], hp: Math.round(base[2] * f), atk: Math.round(base[3] * f), def: Math.round(base[4] * f), xp: base[5], moedas: base[6] }
}
export const chefe = (nivel) => {
    const f = 1 + 0.012 * nivel
    return { nome: BOSS[0], emoji: BOSS[1], hp: Math.round(BOSS[2] * f), atk: Math.round(BOSS[3] * f), def: Math.round(BOSS[4] * f), xp: BOSS[5], moedas: BOSS[6] }
}

// Poções: quanto cada uma cura (fração da vida máxima)
export const POCOES = { pocao: 0.35, pocao_grande: 0.65, pocao_suprema: 1 }
// Qual poção beber: a menor que enche a vida que falta; se nenhuma enche, a maior que tiver.
// barata: a mais barata que tiver (no automático: ele só bebe com a vida baixa, e aí só a suprema "enche" — gastaria
// as supremas guardadas pro chefe em slime)
export function escolherPocao(estoque, hp, hpMax, { barata = false } = {}) {
    const tem = Object.keys(POCOES).filter((id) => (estoque[id] ?? 0) > 0).sort((a, b) => POCOES[a] - POCOES[b])
    if (!tem.length) return null
    if (barata) return tem[0]
    return tem.find((id) => POCOES[id] * hpMax >= hpMax - hp) ?? tem.at(-1)
}
// Poções que a pessoa tem na mochila: { pocao: 3, ... }
export const estoquePocoes = (usuario) => Object.fromEntries(Object.keys(POCOES).map((id) => [id, quantidadeDoItem(usuario, id)]))
export const somarPocoes = (usadas) => Object.values(usadas ?? {}).reduce((a, b) => a + b, 0)
export const gastarPocoes = (usuario, usadas) => { for (const [id, n] of Object.entries(usadas ?? {})) if (n > 0) tirarItem(usuario, id, n) }
// Estoque pra luta automática: vazio se o herói desligou as poções automáticas (!rpg pocoes off)
export const pocoesDaLuta = (h) => (h.auto_pocao ? estoquePocoes(h.usuario) : {})

// Simula uma luta inteira. Muda h.hp. Retorna { venceu, rodadas, danoCausado, danoSofrido, pocoesUsadas: { id: n } }
// pocoes: estoque disponível ({ pocao: 2 }); limite: quantas pode beber nesta luta (bebe abaixo de 30% da vida).
// Não mexe no banco: quem chama desconta as poções (gastarPocoes).
export function lutar(h, monstro, { pocoes = {}, limite = 0, rnd = Math.random } = {}) {
    const s = statsDe(h)
    const estoque = { ...pocoes }
    const usadas = {}
    let bebidas = 0
    let hpMonstro = monstro.hp
    let rodadas = 0; let causado = 0; let sofrido = 0
    while (h.hp > 0 && hpMonstro > 0 && rodadas < 40) {
        rodadas++
        const defAlvo = h.classe === 'mago' ? monstro.def / 2 : monstro.def
        let dano = Math.max(1, Math.round(s.atk * (0.8 + rnd() * 0.4) - defAlvo / 2))
        if (h.classe === 'ladino' && rnd() < 0.25) dano *= 2
        hpMonstro -= dano; causado += dano
        if (hpMonstro <= 0) break
        const recebido = Math.max(1, Math.round(monstro.atk * (0.8 + rnd() * 0.4) - s.def / 2))
        h.hp -= recebido; sofrido += recebido
        if (h.classe === 'clerigo' && h.hp > 0) h.hp = Math.min(s.hpMax, h.hp + Math.round(s.hpMax * 0.06))
        if (h.hp > 0 && h.hp < s.hpMax * 0.3 && bebidas < limite) {
            const id = escolherPocao(estoque, h.hp, s.hpMax, { barata: true })
            if (id) {
                estoque[id]--; usadas[id] = (usadas[id] ?? 0) + 1; bebidas++
                h.hp = Math.min(s.hpMax, h.hp + Math.round(s.hpMax * POCOES[id]))
            }
        }
    }
    return { venceu: hpMonstro <= 0 && h.hp > 0, rodadas, danoCausado: causado, danoSofrido: sofrido, pocoesUsadas: usadas }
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

// Salva o herói. Não mexe no hp_ts: o carregarHeroi já acertou o relógio da vida (zerar aqui jogava fora a sobra)
export const guardar = (h) => { h.hp_ts ||= Date.now(); salvarHeroi(h) }
export { sortear, escolher }
