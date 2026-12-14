// Análise da build (pro !build): dano médio por ataque e da habilidade contra um boss de referência,
// quantos turnos a luta leva, e o que rende mais agora (+crítico, +dano crítico, +perfuração ou +ataque).
// Usa a mesma conta da luta por turnos (golpe.js com a escala do combate.js).
import { combatenteDoHeroi, DANO_K, DEF_K } from './combate.js'
import { danoMedio } from './golpe.js'
import { montarBoss } from './bosses.js'
import { danoMedioComRunas } from './runas.js'

const OPC = { K: DANO_K, defK: DEF_K }

function danoDaHabilidade(c, alvo) {
    const h = c.habilidade
    if (!h) return 0
    const mult = h.mult * (1 + (c.bonusHabilidade ?? 0))
    if (h.golpes) return h.golpes * danoMedio(c, { def: alvo.def / 2 }, { ...OPC, mult })
    if (h.ignorarDef) return danoMedio(c, { def: 0 }, { ...OPC, mult })
    if (h.critico) return danoMedio({ ...c, crit: 1 }, alvo, { ...OPC, mult })
    return danoMedio(c, alvo, { ...OPC, mult })
}

// "Pacotes" de tamanho parecido ao de uma peça: o que cada um soma no dano médio
export const PACOTES = [
// (o quanto um atributo costuma vir numa peça Épica de boss)
    { chave: 'crit', nome: '+6% chance de crítico', aplicar: (c) => ({ ...c, crit: Math.min(0.75, c.crit + 0.06) }) },
    { chave: 'critDano', nome: '+20% dano crítico', aplicar: (c) => ({ ...c, critDano: c.critDano + 0.2 }) },
    { chave: 'perfuracao', nome: '+8% perfuração', aplicar: (c) => ({ ...c, perfuracao: Math.min(0.8, c.perfuracao + 0.08) }) },
    { chave: 'atk', nome: '+4% ataque', aplicar: (c) => ({ ...c, atk: c.atk * 1.04 }) }
]

// Dano médio de um ataque (com as runas, se tiver). exato: sem arredondar
export function danoDoAtaque(c, alvo, exato = false) {
    const danoDe = (mult, o = {}) => danoMedio(o.critico ? { ...c, crit: 1 } : c, { def: o.ignorarDef ? 0 : alvo.def },
        { ...OPC, mult, defK: DEF_K * (o.defK ?? 1), perfuracaoExtra: o.perfuracaoExtra ?? 0, exato: true })
    const normal = danoDe(1)
    const v = c.runas?.length ? danoMedioComRunas(c.runas, normal, danoDe, c.atk * DANO_K, c) : normal
    return exato ? v : Math.round(v)
}

export function analisarBuild(h, bossId) {
    const c = combatenteDoHeroi(h, { nome: 'eu', hpCheio: true })
    const b = montarBoss(bossId)
    const alvo = { def: b.def }
    const normal = danoDoAtaque(c, alvo)
    const habilidade = Math.round(danoDaHabilidade(c, alvo))
    const recebido = Math.max(1, Math.round(danoMedio({ atk: b.atk, crit: b.crit }, { def: c.def }, OPC) * (1 - (c.esquiva ?? 0))))
    const base = danoDoAtaque(c, alvo, true)
    const ganhos = PACOTES.map((p) => {
        const novo = danoDoAtaque(p.aplicar(c), alvo, true)
        return { ...p, ganho: (novo - base) / base }
    }).sort((x, y) => y.ganho - x.ganho)
    return {
        c, boss: b, normal, habilidade, recebido,
        turnosPraVencer: Math.ceil(b.hp / normal), turnosPraCair: Math.ceil(c.hpMax / recebido), ganhos
    }
}
