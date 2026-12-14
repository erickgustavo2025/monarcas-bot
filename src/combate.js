// Motor de combate por turnos. Serve pro PvP e pro modo história.
// Cada lado é um "combatente". Na sua vez ele escolhe: atacar, defender, habilidade ou poção.
// No modo automático (ou pros inimigos) a IA escolhe por ele.
import { statsDe, POCOES, escolherPocao } from './rpg.js'
import { calcularGolpe, efeitosDoGolpe, segundaChance } from './golpe.js'
import { atacarComRunas } from './runas.js'

export const DANO_K = 1.6 // multiplicador geral de dano (deixa as lutas com ~5-8 turnos)
export const DEF_K = 0.5 // quanto da defesa do alvo é descontado
const MANA_INICIAL = 40
const MANA_MAX = 100
const MANA_POR_TURNO = 12
const MANA_DEFENDENDO = 20

export const HABILIDADES = {
    guerreiro: { nome: 'Golpe Brutal', emoji: '🪓', custo: 35, mult: 2.0, atordoar: 0.35, desc: '200% de dano, 35% de chance de atordoar' },
    mago: { nome: 'Bola de Fogo', emoji: '🔥', custo: 40, mult: 2.3, ignorarDef: true, desc: '230% de dano ignorando a defesa' },
    arqueiro: { nome: 'Chuva de Flechas', emoji: '🏹', custo: 35, mult: 0.85, golpes: 3, desc: '3 flechas de 85% de dano' },
    ladino: { nome: 'Golpe nas Sombras', emoji: '🗡️', custo: 40, mult: 1.6, critico: true, desc: '160% de dano com crítico garantido' },
    clerigo: { nome: 'Luz Sagrada', emoji: '✨', custo: 35, mult: 1.0, cura: 0.3, desc: 'Cura 30% da vida e causa 100% de dano' }
}

const varia = () => 0.85 + Math.random() * 0.3
const barra = (atual, max, n = 10) => {
    const cheio = Math.max(0, Math.min(n, Math.round((atual / max) * n)))
    return '█'.repeat(cheio) + '░'.repeat(n - cheio)
}

// No PvP a vida é multiplicada conforme o nível: sem isso, em nível alto quem ataca primeiro mata em 1 golpe.
export const multiplicadorPvp = (nivel) => 1.3 + 0.03 * nivel

// pocoes: estoque da mochila ({ pocao: 2, pocao_grande: 1 }); um número conta como poções comuns.
// Na luta, pocoes é quantas ainda pode beber (o limite vale pra todas juntas); estoque, quais tem.
export function combatenteDoHeroi(h, { nome, jid, usuarioId, pocoes = 0, limitePocoes = 3, hpCheio = false, pvp = false }) {
    const estoque = typeof pocoes === 'number' ? { pocao: pocoes } : { ...pocoes }
    const total = Object.values(estoque).reduce((a, b) => a + b, 0)
    const s = statsDe(h)
    if (pvp) s.hpMax = Math.round(s.hpMax * multiplicadorPvp(h.nivel))
    return {
        nome, jid, usuarioId, classe: h.classe, nivel: h.nivel, humano: true, auto: false, afk: 0,
        hpMax: s.hpMax, hp: hpCheio ? s.hpMax : Math.min(h.hp, s.hpMax), atk: s.atk, def: s.def, crit: s.crit,
        critDano: s.critDano, perfuracao: s.perfuracao, roubo: s.roubo, esquiva: s.esquiva, bonusHabilidade: s.habilidade, efeito: s.efeito,
        runas: s.runas, K: DANO_K, furia: 0,
        mana: MANA_INICIAL, defendendo: false, atordoado: false,
        pocoes: Math.min(total, limitePocoes), estoque, pocoesUsadas: 0, usadasPorTipo: {},
        // Arquimago: habilidade mais barata
        habilidade: s.efeito?.custoHab ? { ...HABILIDADES[h.classe], custo: Math.round(HABILIDADES[h.classe].custo * (1 - s.efeito.custoHab)) } : HABILIDADES[h.classe],
        regen: (h.classe === 'clerigo' ? 0.03 : 0) + (s.efeito?.regen ?? 0) // passiva do clérigo + set
    }
}

// inimigo: { nome, hp, atk, def, habilidade? }
export function combatenteInimigo(i) {
    return {
        nome: i.nome, humano: false, auto: true, afk: 0,
        hpMax: i.hp, hp: i.hp, atk: i.atk, def: i.def, crit: i.crit ?? 0.06,
        mana: MANA_INICIAL, defendendo: false, atordoado: false, pocoes: 0, estoque: {}, pocoesUsadas: 0, usadasPorTipo: {},
        habilidade: i.habilidade
    }
}

function golpe(ator, alvo, mult, { ignorarDef = false, critico = false, perfuracaoExtra = 0, defK = 1 } = {}) {
    const primeiro = !ator.golpesDados
    ator.golpesDados = (ator.golpesDados ?? 0) + 1
    const r = calcularGolpe(ator, alvo, { mult, K: DANO_K, variacao: [0.85, 1.15], defK: DEF_K * defK, ignorarDef, critico, primeiro, perfuracaoExtra })
    if (r.esquivou) {
        // Teia Sombria: quem esquivou contra-ataca
        if (alvo.efeito?.contra && alvo.hp > 0) {
            const c = calcularGolpe(alvo, ator, { mult: alvo.efeito.contra, K: DANO_K, variacao: [0.85, 1.15], defK: DEF_K, semEsquiva: true })
            ator.hp = Math.max(0, ator.hp - c.dano)
            return { ...r, contra: c.dano, suspiroAtor: segundaChance(ator, ator.hpMax) }
        }
        return r
    }
    let dano = r.dano
    if (alvo.defendendo) dano = Math.max(1, Math.round(dano * 0.5))
    const e = efeitosDoGolpe(ator, r, Math.random, { K: DANO_K })
    dano += e.extra
    alvo.hp = Math.max(0, alvo.hp - dano)
    const suspiro = segundaChance(alvo, alvo.hpMax)
    if (ator.roubo) ator.hp = Math.min(ator.hpMax, ator.hp + Math.round(dano * ator.roubo))
    if (e.cura) ator.hp = Math.min(ator.hpMax, ator.hp + Math.round(ator.hpMax * e.cura))
    // Muralha de Pedra / Luz Caída: devolve parte do dano recebido
    if (alvo.efeito?.reflexo && alvo.hp > 0) ator.hp = Math.max(0, ator.hp - Math.round(dano * alvo.efeito.reflexo))
    const suspiroAtor = segundaChance(ator, ator.hpMax)
    if (e.atordoou && alvo.hp > 0) alvo.atordoado = true
    return { dano, ehCritico: r.ehCritico, esquivou: false, atordoou: e.atordoou && alvo.hp > 0, curou: e.cura ? Math.round(ator.hpMax * e.cura) : 0, suspiro, suspiroAtor }
}

const textoGolpe = (r) => (r.esquivou
    ? `💨 *esquivou!*${r.contra ? ` e contra-ataca: *${r.contra}*` : ''}${r.suspiroAtor ? ' 🔥 _o pacto segura de pé!_' : ''}`
    : `*${r.dano}*${r.ehCritico ? ' 💥 CRÍTICO' : ''}${r.atordoou ? ' 💫' : ''}${r.curou ? ` 🩸+${r.curou}` : ''}${r.suspiro || r.suspiroAtor ? ' 🔥 _o pacto segura de pé!_' : ''}`)

// Valida uma ação de um humano antes de gastar o turno. Retorna mensagem de erro ou undefined.
export function validarAcao(c, acao) {
    if (acao === 'habilidade' && (!c.habilidade || c.mana < c.habilidade.custo)) {
        return `🔋 Mana insuficiente pra *${c.habilidade?.nome ?? 'habilidade'}* (${c.mana}/${c.habilidade?.custo}). Ataque ou defenda pra recarregar.`
    }
    if (acao === 'pocao' && (c.pocoes <= 0)) return '🧪 Você não tem poções nesta luta (compre na *!loja*; máx. 3 por luta).'
    if (acao === 'pocao' && c.hp >= c.hpMax) return '🧪 Sua vida já está cheia.'
}

// A IA: usada pelos inimigos e por quem ligou o modo automático
export function escolherAcaoIA(ator, alvo) {
    const hab = ator.habilidade
    if (ator.hp < ator.hpMax * 0.35 && ator.pocoes > 0) return 'pocao'
    if (hab && ator.mana >= hab.custo) {
        if (hab.cura) return ator.hp < ator.hpMax * 0.75 ? 'habilidade' : 'atacar'
        // guarda a habilidade se o golpe normal já mata
        if (alvo.hp <= ator.atk * DANO_K * 0.85 - alvo.def * DEF_K) return 'atacar'
        return 'habilidade'
    }
    if (hab && ator.mana + MANA_POR_TURNO < hab.custo && Math.random() < 0.15) return 'defender'
    return 'atacar'
}

// Executa a ação de quem está na vez. Retorna as linhas do que aconteceu.
export function executarAcao(bat, acao) {
    const ator = bat.lados[bat.vez]
    const alvo = bat.lados[1 - bat.vez]
    const linhas = []
    ator.defendendo = false

    if (ator.atordoado) {
        ator.atordoado = false
        linhas.push(`💫 ${ator.nome} está atordoado e perdeu a vez!`)
    } else if (acao === 'defender') {
        ator.defendendo = true
        ator.mana = Math.min(MANA_MAX, ator.mana + MANA_DEFENDENDO)
        linhas.push(`🛡️ ${ator.nome} se defende (dano recebido -50%, +${MANA_DEFENDENDO} mana)`)
    } else if (acao === 'pocao' && ator.pocoes > 0 && escolherPocao(ator.estoque, ator.hp, ator.hpMax)) {
        // tocando em Poção: a menor que enche a vida que falta (ou a maior que tiver); no automático, a mais barata
        const id = escolherPocao(ator.estoque, ator.hp, ator.hpMax, { barata: ator.auto })
        const cura = Math.min(ator.hpMax - ator.hp, Math.round(ator.hpMax * POCOES[id]))
        ator.hp += cura
        ator.pocoes--; ator.pocoesUsadas++; ator.estoque[id]--
        ator.usadasPorTipo[id] = (ator.usadasPorTipo[id] ?? 0) + 1
        linhas.push(`🧪 ${ator.nome} bebe uma ${{ pocao: 'poção', pocao_grande: 'poção grande', pocao_suprema: 'poção suprema' }[id]} e recupera *${cura}* de vida`)
    } else if (acao === 'habilidade' && ator.habilidade && ator.mana >= ator.habilidade.custo) {
        const h = { ...ator.habilidade, mult: ator.habilidade.mult * (1 + (ator.bonusHabilidade ?? 0)) }
        ator.mana -= h.custo
        if (h.cura) {
            const cura = Math.round(ator.hpMax * h.cura)
            ator.hp = Math.min(ator.hpMax, ator.hp + cura)
            const r = golpe(ator, alvo, h.mult, h)
            linhas.push(`${h.emoji} ${ator.nome} usa *${h.nome}*: cura *${cura}* e causa ${textoGolpe(r)}`)
        } else if (h.golpes) {
            const danos = []
            for (let i = 0; i < h.golpes && alvo.hp > 0; i++) {
                // em golpes múltiplos a defesa pesa menos em cada um
                const defOriginal = alvo.def; alvo.def = defOriginal / 2
                danos.push(golpe(ator, alvo, h.mult, h)); alvo.def = defOriginal
            }
            linhas.push(`${h.emoji} ${ator.nome} usa *${h.nome}*: ${danos.map(textoGolpe).join(' + ')}`)
        } else {
            const r = golpe(ator, alvo, h.mult, h)
            linhas.push(`${h.emoji} ${ator.nome} usa *${h.nome}*: ${textoGolpe(r)}`)
            if (h.atordoar && alvo.hp > 0 && Math.random() < h.atordoar) {
                alvo.atordoado = true
                linhas.push(`💫 ${alvo.nome} ficou atordoado!`)
            }
        }
    } else if (ator.runas?.length) {
        // com runas: cada uma pode trocar o ataque ou somar algo
        const a = atacarComRunas(ator, alvo, {
            bater: (m, o) => golpe(ator, alvo, m, o),
            ferir: (d) => { alvo.hp = Math.max(0, alvo.hp - d); segundaChance(alvo, alvo.hpMax) },
            curar: (c) => { ator.hp = Math.min(ator.hpMax, ator.hp + c) },
            congelar: () => { if (alvo.hp > 0) alvo.atordoado = true },
            textoGolpe
        })
        for (const l of a.linhas) linhas.push(l ?? `⚔️ ${ator.nome} ataca: ${textoGolpe(a.resultados[0])}${alvo.defendendo ? ' (defendeu)' : ''}`)
    } else {
        const r = golpe(ator, alvo, 1)
        linhas.push(`⚔️ ${ator.nome} ataca: ${textoGolpe(r)}${alvo.defendendo ? ' (defendeu)' : ''}`)
    }

    ator.mana = Math.min(MANA_MAX, ator.mana + MANA_POR_TURNO)
    if (ator.regen && ator.hp > 0 && alvo.hp > 0 && ator.hp < ator.hpMax) {
        const cura = Math.round(ator.hpMax * ator.regen)
        ator.hp = Math.min(ator.hpMax, ator.hp + cura)
        linhas.push(`🌿 ${ator.nome} regenera ${cura} de vida`)
    }
    if (alvo.hp <= 0) {
        bat.fim = { vencedor: bat.vez, motivo: 'nocaute' }
        linhas.push(`☠️ ${alvo.nome} caiu!`)
        return linhas
    }
    if (ator.hp <= 0) { // o reflexo da Muralha de Pedra derrubou quem atacou
        bat.fim = { vencedor: 1 - bat.vez, motivo: 'nocaute' }
        linhas.push(`☠️ ${ator.nome} caiu com o próprio golpe refletido!`)
        return linhas
    }
    if (bat.vez !== bat.primeiro) bat.rodada++ // os dois já jogaram nesta rodada
    bat.vez = 1 - bat.vez
    if (bat.rodada > bat.maxRodadas) {
        // acabou o tempo: ganha quem tem mais % de vida
        const [a, b] = bat.lados
        const vencedor = a.hp / a.hpMax >= b.hp / b.hpMax ? 0 : 1
        bat.fim = { vencedor, motivo: 'tempo' }
        linhas.push('⏱️ Limite de rodadas! Vence quem tem mais vida.')
    }
    return linhas
}

export function novaBatalha(a, b, { maxRodadas = 25, primeiro } = {}) {
    const p = primeiro ?? (Math.random() < 0.5 ? 0 : 1)
    return { lados: [a, b], vez: p, primeiro: p, rodada: 1, maxRodadas, fim: null }
}

// Roda a luta inteira no automático (os dois lados pela IA). Retorna todas as linhas.
export function simularTudo(bat) {
    const linhas = []
    while (!bat.fim) {
        const ator = bat.lados[bat.vez]
        linhas.push(...executarAcao(bat, escolherAcaoIA(ator, bat.lados[1 - bat.vez])))
    }
    return linhas
}

export function painel(bat) {
    const linha = (c) => `${c.nome}${c.auto && c.humano ? ' 🤖' : ''}\n❤️ ${barra(c.hp, c.hpMax)} ${c.hp}/${c.hpMax}  🔋${c.mana}${c.humano ? `  🧪${c.pocoes}` : ''}${c.atordoado ? ' 💫' : ''}`
    return `${linha(bat.lados[0])}\n\n${linha(bat.lados[1])}`
}

export const AJUDA_ACOES = '*!atacar* ⚔️ · *!defender* 🛡️ · *!hab* ✨ · *!pocao* 🧪 · *!auto* 🤖'
