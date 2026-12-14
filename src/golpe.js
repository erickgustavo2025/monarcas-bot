// Um golpe: a mesma conta pra luta automática (rpg.lutar) e pra luta por turnos (combate.js).
// atacante: { atk, crit, critDano, perfuracao } · alvo: { def, esquiva }
// Cada motor passa a sua escala (K) e variação; o resto (crítico, perfuração, esquiva) é igual nos dois.
export const CRIT_DANO_BASE = 0.6 // crítico normal: +60% de dano (o ladino nasce com +100%)

// opcoes: { mult, K, variacao: [min, max], defK, ignorarDef, critico (garantido), perfuracaoExtra, semEsquiva }
// Retorna { dano, ehCritico, esquivou }. Não mexe na vida de ninguém: quem chama aplica.
export function calcularGolpe(a, alvo, opcoes = {}, rnd = Math.random) {
    const { mult = 1, K = 1, variacao = [0.8, 1.2], defK = 0.5, ignorarDef = false, critico = false, perfuracaoExtra = 0, semEsquiva = false } = opcoes
    if (!semEsquiva && (alvo.esquiva ?? 0) > 0 && rnd() < alvo.esquiva) return { dano: 0, ehCritico: false, esquivou: true }
    const ehCritico = critico || rnd() < (a.crit ?? 0)
    const perf = Math.min(0.9, (a.perfuracao ?? 0) + perfuracaoExtra)
    const def = ignorarDef ? 0 : (alvo.def ?? 0) * defK * (1 - perf)
    const varia = variacao[0] + rnd() * (variacao[1] - variacao[0])
    const bruto = a.atk * mult * K * varia * (ehCritico ? 1 + (a.critDano ?? CRIT_DANO_BASE) : 1)
    return { dano: Math.max(1, Math.round(bruto - def)), ehCritico, esquivou: false }
}

// Efeitos de set depois de um golpe que acertou. Retorna o dano extra (crítico duplo) e se atordoou.
// a.efeito: { critDuplo, atordoar, ... }
export function efeitosDoGolpe(a, r, rnd = Math.random) {
    const ef = a.efeito ?? {}
    const extra = r.ehCritico && ef.critDuplo ? Math.max(1, Math.round(r.dano * ef.critDuplo)) : 0
    const atordoou = !r.esquivou && ef.atordoar ? rnd() < ef.atordoar : false
    return { extra, atordoou }
}

// Dano médio esperado de um ataque normal (pro !build): conta crítico, perfuração e crítico duplo; ignora esquiva
export function danoMedio(a, alvo, opcoes = {}) {
    const { mult = 1, K = 1, defK = 0.5, exato = false } = opcoes
    const perf = Math.min(0.9, (a.perfuracao ?? 0) + (opcoes.perfuracaoExtra ?? 0))
    const def = (alvo.def ?? 0) * defK * (1 - perf)
    const normal = Math.max(1, a.atk * mult * K - def)
    const critico = Math.max(1, a.atk * mult * K * (1 + (a.critDano ?? CRIT_DANO_BASE)) - def) * (1 + (a.efeito?.critDuplo ?? 0))
    const c = Math.min(1, a.crit ?? 0)
    const media = normal * (1 - c) + critico * c
    return exato ? media : Math.round(media)
}
