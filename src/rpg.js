// Regras do RPG: classes, equipamentos, monstros e combate. Os comandos só chamam isto.
import { buscarHeroi, salvarHeroi, clanDe, xpProClan, mudarMoedas, quantidadeDoItem, tirarItem } from './banco.js'
import { sortear, escolher } from './util.js'
import { ARMAS, ARMADURAS, ACESSORIOS, BASES, EMOJI_RARIDADE, ATRIBUTOS, TETO, atributosDoItem, somarEquipamento, textoCurto } from './loot.js'
import { calcularGolpe, efeitosDoGolpe, CRIT_DANO_BASE } from './golpe.js'
import { atacarComRunas } from './runas.js'
import { prepararArsenal } from './arsenal.js'

export const CLASSES = {
    guerreiro: { emoji: '🛡️', hp: 120, atk: 12, def: 8, cresce: { hp: 14, atk: 2.3, def: 1.5 }, perk: 'Muita vida e defesa; Golpe Brutal atordoa' },
    mago: { emoji: '🔮', hp: 96, atk: 16, def: 4, cresce: { hp: 11.5, atk: 3, def: 0.9 }, perk: 'Bola de Fogo ignora a defesa' },
    arqueiro: { emoji: '🏹', hp: 100, atk: 14, def: 6, cresce: { hp: 11.5, atk: 2.5, def: 1.05 }, perk: 'Equilibrado; Chuva de Flechas acerta 3 vezes' },
    ladino: { emoji: '🗡️', hp: 102, atk: 14, def: 5, cresce: { hp: 12, atk: 2.6, def: 1.1 }, perk: '25% de chance de crítico' },
    clerigo: { emoji: '✨', hp: 110, atk: 11, def: 7, cresce: { hp: 12.5, atk: 2.15, def: 1.3 }, perk: 'Resistente; Luz Sagrada cura e fere' }
}

// Equipamento da Ferreira, acessórios e o loot dos bosses ficam em loot.js
export { ARMAS, ARMADURAS, ACESSORIOS } from './loot.js'
export const acharEquip = (texto) => {
    const t = String(texto ?? '').toLowerCase().replace(/\s+/g, '_')
    for (const [lista, tipo] of [[ARMAS, 'arma'], [ARMADURAS, 'armadura']]) {
        const e = lista.find(([id, nome]) => id === t || nome.toLowerCase().replace(/\s+/g, '_') === t)
        if (e) return { tipo, id: e[0], nome: e[1], preco: e[2], bonus: e[3], renascer: e[4] ?? 0 }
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

export const RARIDADES = EMOJI_RARIDADE
// Texto de um acessório antigo na qualidade média: "🟡 Coroa do Monarca (+15% ⚔️, +12% ❤️)"
export const descreverAcessorio = (id) => {
    const a = ACESSORIOS[id]
    if (!a) return '—'
    const v = atributosDoItem({ base: id, raridade: a.raridade })
    return `${EMOJI_RARIDADE[a.raridade]} ${a.nome} (${Object.entries(v).map(([k, x]) => `${textoCurto(k, x)} ${ATRIBUTOS[k].emoji}`).join(', ')})`
}

export const xpParaProximo = (nivel) => Math.floor(50 * nivel ** 1.5)

// Renascimento: volta pro nível 1 e ganha bônus permanentes. Pede nível 30 (+5 a cada renascimento) e a história
// zerada ao menos uma vez; no máximo 10.
export const RENASCER_MAX = 10
export const nivelParaRenascer = (h) => 30 + 5 * (h.renascimentos ?? 0)
export const BONUS_RENASCER = { atributos: 0.1, ganhos: 0.1, energia: 5 } // por renascimento
// null se pode; senão o motivo
export function motivoSemRenascer(h) {
    if ((h.renascimentos ?? 0) >= RENASCER_MAX) return `Você já renasceu ${RENASCER_MAX} vezes, o máximo.`
    if (!h.ciclo) return 'Zere a história primeiro (derrote o Rei Sem Coroa).'
    if (h.nivel < nivelParaRenascer(h)) return `Chegue ao nível ${nivelParaRenascer(h)} (você está no ${h.nivel}).`
    return null
}
// Renasce: nível 1, XP zerado, vida e energia cheias, de volta na vila. Equipamento, mochila, história, rating e bestiário ficam.
export function renascer(h) {
    h.renascimentos = (h.renascimentos ?? 0) + 1
    h.nivel = 1
    h.xp = 0
    h.hp = statsDe(h).hpMax
    h.energia = Math.max(h.energia, energiaMax(h))
    h.local = 'vila' // nível 1 no castelo seria morte certa
    return h
}

// Refino na Ferreira: +1 a +10, cada um +10% do bônus da arma/armadura. Custa moedas (pelo preço do item) e Essência
// Sombria; do +6 em diante pode falhar (perde o que gastou, nunca o item nem o refino que já tinha).
export const REFINO_MAX = 10
export const CHANCE_REFINO = [1, 1, 1, 1, 1, 0.8, 0.65, 0.5, 0.35, 0.25] // de +r pra +(r+1)
export const bonusRefinado = (bonus, refino = 0) => Math.round(bonus * (1 + 0.1 * (refino ?? 0)))
export const custoDoRefino = (preco, refino = 0) => ({ moedas: Math.max(300, Math.round(preco * 0.12 * (refino + 1))), essencias: refino + 1, chance: CHANCE_REFINO[refino] ?? 0 })
// Essência Sombria: cai caçando do nível 20 em diante (15%) e no fim da masmorra
export const ESSENCIA = 'essencia'
export const CHANCE_ESSENCIA = 0.15
export const NIVEL_ESSENCIA = 20

// Itens equipados do herói. O carregarHeroi põe h.equip (do arsenal); sem ele (simulações, heróis montados à mão)
// usa os campos antigos (arma, armadura, acessorio, refino_*) na qualidade média.
export function equipDe(h) {
    if (Array.isArray(h.equip)) return h.equip
    const itens = []
    if (BASES[h.arma]) itens.push({ base: h.arma, slot: 'arma', refino: h.refino_arma ?? 0 })
    if (BASES[h.armadura]) itens.push({ base: h.armadura, slot: 'armadura', refino: h.refino_armadura ?? 0 })
    if (BASES[h.acessorio]) itens.push({ base: h.acessorio, slot: BASES[h.acessorio].slot })
    return itens.map((it) => ({ ...it, raridade: BASES[it.base].raridade ?? 'comum', rolagens: null }))
}

// Atributos do herói: classe e nível + ataque/defesa/vida das peças, depois as porcentagens, depois o renascimento.
// Também: crítico, dano crítico, perfuração, roubo de vida, esquiva, bônus de habilidade, sets ativos e efeitos.
export function statsDe(h) {
    const c = CLASSES[h.classe]
    const n = h.nivel - 1
    const eq = somarEquipamento(equipDe(h))
    const a = (k) => eq.atr[k] ?? 0
    const r = 1 + BONUS_RENASCER.atributos * (h.renascimentos ?? 0)
    return {
        hpMax: Math.round((c.hp + c.cresce.hp * n + a('hp')) * (1 + a('hpPct')) * r),
        atk: Math.round((c.atk + c.cresce.atk * n + a('atk')) * (1 + a('atkPct')) * r),
        def: Math.round((c.def + c.cresce.def * n + a('def')) * (1 + a('defPct')) * r),
        crit: Math.min(TETO.crit, (h.classe === 'ladino' ? 0.25 : 0.08) + a('crit')),
        critDano: (h.classe === 'ladino' ? 1 : CRIT_DANO_BASE) + a('critDano'),
        perfuracao: Math.min(TETO.perfuracao, a('perfuracao')),
        roubo: Math.min(TETO.roubo, a('roubo')),
        esquiva: Math.min(TETO.esquiva, a('esquiva')),
        habilidade: a('habilidade'),
        efeito: eq.efeito,
        sets: eq.sets,
        // runas da arma equipada (numa troca hipotética de arma, as da outra arma não contam)
        runas: (h.runas ?? []).filter((r) => r.arma === equipDe(h).find((e) => e.slot === 'arma')?.id)
    }
}

// Vida volta 1% da máxima por minuto (cheia em 100 min em qualquer nível; antes era 1 HP a cada 20s e no nível
// alto levava horas)
export const REGEN_CHEIA_MS = 100 * 60_000
// Energia: 40 (+5 por renascimento), +1 a cada 5 min (cheia em ~3h20). Era 15 e 10 min: vivia acabando.
export const ENERGIA_MAX = 40
export const ENERGIA_MS = 5 * 60_000
export const energiaMax = (h) => ENERGIA_MAX + BONUS_RENASCER.energia * (h?.renascimentos ?? 0)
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
    prepararArsenal(h)
    // com as peças carregadas a vida máxima pode ser outra
    h.hp = Math.min(h.hp, statsDe(h).hpMax)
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
    const bonus = (1 + bonusDoClan(h.usuario)) * (1 + BONUS_RENASCER.ganhos * (h.renascimentos ?? 0))
    const ganhoXp = Math.round(xp * bonus)
    const ganhoMoedas = Math.round(moedas * bonus)
    const subiu = ganharXpHeroi(h, ganhoXp)
    if (ganhoMoedas) mudarMoedas(h.usuario, ganhoMoedas)
    if (xpClan) xpProClan(h.usuario, xpClan)
    return { xp: ganhoXp, moedas: ganhoMoedas, subiu, bonus }
}

// Todas as poções da mochila somadas (de qualquer tamanho)
export const pocoesDe = (usuario) => Object.keys(POCOES).reduce((t, id) => t + quantidadeDoItem(usuario, id), 0)

// Nível "natural" de cada monstro da lista: Slime 1, Rato 3, Goblin 5... Dragão 19 (a Hidra, chefe da masmorra, 21)
export const nivelNatural = (nome) => (nome === BOSS[0] ? 21 : 1 + 2 * Math.max(0, MONSTROS.findIndex((m) => m[0] === nome)))
// Curva de força por nível, a mesma dos inimigos da história (historia.js): acima do 20 cresce 75% mais devagar
const curva = (nivel) => {
    const n = Math.max(0, nivel - 1)
    const e = n <= 20 ? n : 20 + (n - 20) * 0.75
    return { hp: 80 + 19.5 * e, atk: 12 + 2.8 * e, def: 4 + 1.25 * e }
}
// Monta um monstro da lista pra um nível. Até o nível natural dele, só o ajuste pequeno de sempre (+0,4% por nível);
// acima, atributos, XP e moedas crescem pela curva (antes, do nível ~20 em diante tudo virava passeio sem prêmio).
// teto: até que nível ele pode crescer (as regiões do começo não acompanham um herói nível 60).
export function montarMonstro(base, nivel, { teto = Infinity } = {}) {
    const natural = nivelNatural(base[0])
    const alvo = Math.max(1, Math.min(teto, nivel))
    const f = 1 + 0.004 * alvo
    const monstro = { nome: base[0], emoji: base[1], hp: Math.round(base[2] * f), atk: Math.round(base[3] * f), def: Math.round(base[4] * f), xp: base[5], moedas: base[6], nivel: Math.max(alvo, natural) }
    if (alvo <= natural + 1) return monstro
    const a = curva(alvo)
    const b = curva(natural)
    const k = { hp: a.hp / b.hp, atk: a.atk / b.atk, def: a.def / b.def }
    return {
        ...monstro, hp: Math.round(base[2] * Math.max(f, k.hp)), atk: Math.round(base[3] * Math.max(f, k.atk)), def: Math.round(base[4] * Math.max(f, k.def)),
        xp: Math.round(base[5] * k.hp), moedas: Math.round(base[6] * k.hp)
    }
}

export function monstroPara(nivel, rnd = Math.random) {
    const faixa = Math.min(MONSTROS.length - 1, Math.floor((nivel - 1) / 2))
    const desvio = (rnd() < 0.3 ? 1 : 0) - (rnd() < 0.25 ? 1 : 0)
    const base = MONSTROS[Math.max(0, Math.min(MONSTROS.length - 1, faixa + desvio))]
    return montarMonstro(base, nivel + 2 * desvio)
}
// Monstro de uma dificuldade escolhida: 'facil' (uma faixa abaixo), 'normal' ou 'dificil' (uma acima). Sem sorte:
// a mesma dificuldade no mesmo nível dá sempre o mesmo monstro (o que a pessoa viu no cartão é o que ela enfrenta).
export const DIFICULDADES = { facil: -1, normal: 0, dificil: 1 }
// Os três são sempre monstros diferentes (no começo e no fim da lista, a janela de 3 encosta na ponta).
// Passando do nível do Dragão os três crescem junto: o fácil 3 níveis abaixo do herói, o difícil 8 acima.
export function monstroDaDificuldade(nivel, dificuldade) {
    const faixa = Math.min(MONSTROS.length - 1, Math.floor((nivel - 1) / 2))
    const inicio = Math.max(0, Math.min(MONSTROS.length - 3, faixa - 1)) // índice do fácil
    const desvio = DIFICULDADES[dificuldade] ?? 0
    const noFim = inicio === MONSTROS.length - 3 && nivel > nivelNatural(MONSTROS.at(-1)[0])
    return montarMonstro(MONSTROS[inicio + 1 + desvio], noFim ? nivel + (desvio > 0 ? 8 : 3 * desvio) : nivel)
}
export const chefe = (nivel) => {
    const m = montarMonstro(BOSS, nivel - 8)
    const f = 1 + 0.012 * nivel
    return { ...m, hp: Math.max(m.hp, Math.round(BOSS[2] * f)), atk: Math.max(m.atk, Math.round(BOSS[3] * f)), def: Math.max(m.def, Math.round(BOSS[4] * f)), xp: Math.max(m.xp, BOSS[5]), moedas: Math.max(m.moedas, BOSS[6]) }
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
    const ef = s.efeito ?? {}
    let bebidas = 0
    let hpMonstro = monstro.hp
    let rodadas = 0; let causado = 0; let sofrido = 0
    let atordoado = false
    let suspiroUsado = false
    let primeiroFeito = false
    const heroiLuta = { ...s, K: 1, furia: 0 } // as runas guardam a Fúria aqui
    // o mago ignora metade da defesa na luta automática (a Bola de Fogo dele)
    const opcoes = { perfuracaoExtra: h.classe === 'mago' ? 0.5 : 0 }
    while (h.hp > 0 && hpMonstro > 0 && rodadas < 40) {
        rodadas++
        // um golpe (o ataque normal, ou cada golpe de uma runa)
        const bater = (mult = 1, o = {}) => {
            const g = calcularGolpe(s, { ...monstro, hp: hpMonstro, hpMax: monstro.hp }, { ...opcoes, ...o, mult, defK: 0.5 * (o.defK ?? 1), perfuracaoExtra: (opcoes.perfuracaoExtra ?? 0) + (o.perfuracaoExtra ?? 0), primeiro: rodadas === 1 && !primeiroFeito }, rnd)
            primeiroFeito = true
            let dano = g.dano
            const e = efeitosDoGolpe(s, g, rnd)
            dano += e.extra
            if (e.atordoou) atordoado = true
            if (s.roubo) h.hp = Math.min(s.hpMax, h.hp + Math.round(dano * s.roubo))
            if (e.cura) h.hp = Math.min(s.hpMax, h.hp + Math.round(s.hpMax * e.cura))
            hpMonstro -= dano; causado += dano
            return { ...g, dano }
        }
        if (s.runas?.length) {
            const alvo = { get hp() { return hpMonstro }, hpMax: monstro.hp }
            atacarComRunas(heroiLuta, alvo, {
                bater, rnd,
                ferir: (d) => { hpMonstro -= d; causado += d },
                curar: (c) => { h.hp = Math.min(s.hpMax, h.hp + c) },
                congelar: () => { atordoado = true }
            })
        } else {
            const g = bater()
            // Arqueiro: 30% de chance de uma segunda flecha (60% do dano)
            if (h.classe === 'arqueiro' && rnd() < 0.3) { const d = Math.max(1, Math.round(g.dano * 0.6)); hpMonstro -= d; causado += d }
        }
        if (hpMonstro <= 0) break
        if (atordoado) { atordoado = false } else {
            const r = calcularGolpe({ atk: monstro.atk, crit: 0 }, s, {}, rnd)
            const recebido = r.dano
            h.hp -= recebido; sofrido += recebido
            if (ef.reflexo && recebido > 1) { const volta = Math.round(recebido * ef.reflexo); hpMonstro -= volta; causado += volta }
            // Teia Sombria: esquivou, contra-ataca
            if (r.esquivou && ef.contra) { const volta = calcularGolpe(s, monstro, { mult: ef.contra, semEsquiva: true }, rnd).dano; hpMonstro -= volta; causado += volta }
            // Pacto Abissal: uma segunda chance por luta
            if (h.hp <= 0 && ef.suspiro && !suspiroUsado) { suspiroUsado = true; h.hp = Math.max(1, Math.round(s.hpMax * ef.suspiro)) }
        }
        if (h.hp > 0) {
            const regen = (h.classe === 'clerigo' ? 0.06 : 0) + (ef.regen ?? 0)
            if (regen) h.hp = Math.min(s.hpMax, h.hp + Math.round(s.hpMax * regen))
        }
        if (hpMonstro <= 0 && h.hp > 0) break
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
