// Um golpe: a mesma conta pra luta automática (rpg.lutar) e pra luta por turnos (combate.js).
// atacante: { atk, crit, critDano, perfuracao } · alvo: { def, esquiva }
// Cada motor passa a sua escala (K) e variação; o resto (crítico, perfuração, esquiva) é igual nos dois.
export const CRIT_DANO_BASE = 0.6 // crítico normal: +60% de dano (o ladino nasce com +100%)
export const LIMITE_EXECUTAR = 0.35

// opcoes: { mult, K, variacao: [min, max], defK, ignorarDef, critico (garantido), perfuracaoExtra, semEsquiva, primeiro (1º golpe da luta) }
// Efeitos de set que mexem no golpe: executar (alvo abaixo de 35% da vida: alvo precisa de hp e hpMax) e
// primeiroGolpe (o 1º golpe da luta é crítico e mais forte)
// Retorna { dano, ehCritico, esquivou }. Não mexe na vida de ninguém: quem chama aplica.
export function calcularGolpe(a, alvo, opcoes = {}, rnd = Math.random) {
    const { K = 1, variacao = [0.8, 1.2], defK = 0.5, ignorarDef = false, perfuracaoExtra = 0, semEsquiva = false, primeiro = false } = opcoes
    let { mult = 1, critico = false } = opcoes
    const ef = a.efeito ?? {}
    if (primeiro && ef.primeiroGolpe) { critico = true; mult *= 1 + ef.primeiroGolpe }
    if (ef.executar && alvo.hpMax && alvo.hp < alvo.hpMax * LIMITE_EXECUTAR) mult *= 1 + ef.executar
    if (!semEsquiva && (alvo.esquiva ?? 0) > 0 && rnd() < alvo.esquiva) return { dano: 0, ehCritico: false, esquivou: true }
    const ehCritico = critico || rnd() < (a.crit ?? 0)
    const perf = Math.min(0.9, (a.perfuracao ?? 0) + perfuracaoExtra)
    const def = ignorarDef ? 0 : (alvo.def ?? 0) * defK * (1 - perf)
    const varia = variacao[0] + rnd() * (variacao[1] - variacao[0])
    const bruto = a.atk * mult * K * varia * (ehCritico ? 1 + (a.critDano ?? CRIT_DANO_BASE) : 1)
    return { dano: Math.max(1, Math.round(bruto - def)), ehCritico, esquivou: false }
}

// Efeitos de set depois de um golpe que acertou. K: a escala do motor (pro veneno).
// Retorna { extra (crítico duplo + veneno), atordoou, cura (fração da vida máxima, do crítico vampírico) }
// a.efeito: { critDuplo, atordoar, veneno, curaCritico, ... }
export function efeitosDoGolpe(a, r, rnd = Math.random, { K = 1 } = {}) {
    const ef = a.efeito ?? {}
    if (r.esquivou) return { extra: 0, atordoou: false, cura: 0 }
    let extra = r.ehCritico && ef.critDuplo ? Math.max(1, Math.round(r.dano * ef.critDuplo)) : 0
    if (ef.veneno) extra += Math.max(1, Math.round(a.atk * K * ef.veneno)) // veneno: ignora a defesa
    const atordoou = ef.atordoar ? rnd() < ef.atordoar : false
    const cura = r.ehCritico && ef.curaCritico ? ef.curaCritico : 0
    return { extra, atordoou, cura }
}

// Segunda chance (Pacto Abissal): se a vida zerou e ainda não usou, volta com uma parte. Retorna true se salvou.
export function segundaChance(c, hpMax) {
    if (c.hp > 0 || !c.efeito?.suspiro || c.usouSuspiro) return false
    c.usouSuspiro = true
    c.hp = Math.max(1, Math.round(hpMax * c.efeito.suspiro))
    return true
}

// Dano médio esperado de um ataque normal (pro !build): conta crítico, perfuração e crítico duplo; ignora esquiva
export function danoMedio(a, alvo, opcoes = {}) {
    const { mult = 1, K = 1, defK = 0.5, exato = false } = opcoes
    const perf = Math.min(0.9, (a.perfuracao ?? 0) + (opcoes.perfuracaoExtra ?? 0))
    const def = (alvo.def ?? 0) * defK * (1 - perf)
    const normal = Math.max(1, a.atk * mult * K - def)
    const critico = Math.max(1, a.atk * mult * K * (1 + (a.critDano ?? CRIT_DANO_BASE)) - def) * (1 + (a.efeito?.critDuplo ?? 0))
    const c = Math.min(1, a.crit ?? 0)
    const veneno = a.efeito?.veneno ? a.atk * K * a.efeito.veneno : 0
    const media = normal * (1 - c) + critico * c + veneno
    return exato ? media : Math.round(media)
}
