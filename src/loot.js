// Loot: raridades, atributos de nascença (o "IV" dos itens), bases de equipamento, sets e bosses.
// Só dados e contas (sem banco): rpg.js, arsenal.js e os cartões usam daqui.

// ---- raridades ----
// Cada raridade multiplica os atributos da base por uma faixa. As faixas se encostam e nunca se sobrepõem:
// o pior Mítico de uma base é sempre ≥ o melhor Lendário dela, em todo atributo. Dentro da faixa, cada atributo
// rola a sua qualidade de nascença (0 a 100%): dois Míticos iguais podem ser bem diferentes.
export const RARIDADES = ['comum', 'raro', 'epico', 'lendario', 'mitico', 'secreto']
export const FAIXA = { comum: [1, 1.15], raro: [1.15, 1.35], epico: [1.35, 1.6], lendario: [1.6, 1.9], mitico: [1.9, 2.25], secreto: [2.25, 2.7] }
export const NOME_RARIDADE = { comum: 'Comum', raro: 'Raro', epico: 'Épico', lendario: 'Lendário', mitico: 'Mítico', secreto: 'Secreto' }
export const EMOJI_RARIDADE = { comum: '⚪', raro: '🔵', epico: '🟣', lendario: '🟡', mitico: '🔴', secreto: '🌈' }
export const ordemRaridade = (r) => RARIDADES.indexOf(r)
export const meioDaFaixa = (r) => (FAIXA[r][0] + FAIXA[r][1]) / 2

// ---- atributos ----
// plano: soma direto (ataque, defesa, vida); pct: porcentagem (0.05 = 5%)
export const ATRIBUTOS = {
    atk: { nome: 'Ataque', icone: 'ataque', emoji: '⚔️', plano: true },
    def: { nome: 'Defesa', icone: 'defesa', emoji: '🛡️', plano: true },
    hp: { nome: 'Vida', icone: 'vida', emoji: '❤️', plano: true },
    atkPct: { nome: 'Ataque', icone: 'ataque', emoji: '⚔️' },
    defPct: { nome: 'Defesa', icone: 'defesa', emoji: '🛡️' },
    hpPct: { nome: 'Vida', icone: 'vida', emoji: '❤️' },
    crit: { nome: 'Chance de crítico', icone: 'critico', emoji: '🎯' },
    critDano: { nome: 'Dano crítico', icone: 'fogo', emoji: '💥' },
    perfuracao: { nome: 'Perfuração', icone: 'seta', emoji: '🗡️' },
    roubo: { nome: 'Roubo de vida', icone: 'vida', emoji: '🩸' },
    esquiva: { nome: 'Esquiva', icone: 'alvo', emoji: '💨' },
    habilidade: { nome: 'Dano da habilidade', icone: 'xp', emoji: '✨' }
}
// Tetos (pra build nenhuma quebrar o jogo)
export const TETO = { crit: 0.75, esquiva: 0.4, perfuracao: 0.8, roubo: 0.3 }
// Valor de um atributo com a qualidade q (0..1) na raridade dada
export function valorDoAtributo(base, raridade, chave, q) {
    const [lo, hi] = FAIXA[raridade]
    const v = base * (lo + Math.max(0, Math.min(1, q)) * (hi - lo))
    return ATRIBUTOS[chave]?.plano ? Math.round(v) : Math.round(v * 1000) / 1000
}
export const faixaDoAtributo = (base, raridade, chave) => [valorDoAtributo(base, raridade, chave, 0), valorDoAtributo(base, raridade, chave, 1)]
export function textoDoAtributo(chave, v) {
    const a = ATRIBUTOS[chave]
    if (a.plano) return `+${v} ${a.nome}`
    const pct = Math.round(v * 1000) / 10
    return `+${Number.isInteger(pct) ? pct : pct.toFixed(1)}% ${a.nome}`
}
export const textoCurto = (chave, v) => (ATRIBUTOS[chave].plano ? `+${v}` : `+${Math.round(v * 1000) / 10}%`)

// ---- slots ----
export const SLOTS = ['arma', 'armadura', 'cabeca', 'capa', 'anel', 'bracelete', 'amuleto']
export const NOME_SLOT = { arma: 'Arma', armadura: 'Armadura', cabeca: 'Cabeça', capa: 'Capa', anel: 'Anel', bracelete: 'Bracelete', amuleto: 'Amuleto' }
export const EMOJI_SLOT = { arma: '🗡️', armadura: '🥋', cabeca: '⛑️', capa: '🧥', anel: '💍', bracelete: '⛓️', amuleto: '📿' }

// ---- Ferreira (a loja): fraca perto do loot de boss ----
// [id, nome, preço, bônus, renascimentos que pede (os ★ do fim de jogo)]
export const ARMAS = [
    ['graveto', 'Graveto', 0, 0], ['espada_ferro', 'Espada de Ferro', 300, 5], ['espada_aco', 'Espada de Aço', 900, 12],
    ['lamina_rubi', 'Lâmina de Rubi', 2500, 24], ['excalibur', 'Excalibur', 8000, 45],
    ['foice_abismo', 'Foice do Abismo', 18000, 70, 1], ['lanca_celestial', 'Lança Celestial', 50000, 100, 3], ['lamina_monarcas', 'Lâmina dos Monarcas', 150000, 140, 5]
]
export const ARMADURAS = [
    ['trapos', 'Trapos', 0, 0], ['couro', 'Armadura de Couro', 250, 4], ['malha', 'Cota de Malha', 800, 9],
    ['placas', 'Armadura de Placas', 2200, 18], ['dragao', 'Armadura de Dragão', 7500, 34],
    ['manto_abissal', 'Manto Abissal', 16000, 50, 1], ['armadura_celestial', 'Armadura Celestial', 45000, 72, 3], ['couraca_monarcas', 'Couraça dos Monarcas', 130000, 100, 5]
]
// Raridade de cada posição na lista da Ferreira
const RARIDADE_FERREIRA = ['comum', 'comum', 'comum', 'raro', 'raro', 'epico', 'epico', 'epico']

// Acessórios antigos (saem dos baús). Valores = o que eles davam antes, na qualidade média.
export const ACESSORIOS = {
    anel_cobre: { nome: 'Anel de Cobre', raridade: 'comum', slot: 'anel', atkPct: 0.03 },
    colar_osso: { nome: 'Colar de Osso', raridade: 'comum', slot: 'amuleto', defPct: 0.04 },
    anel_prata: { nome: 'Anel de Prata', raridade: 'raro', slot: 'anel', atkPct: 0.06, hpPct: 0.03 },
    amuleto_sorte: { nome: 'Amuleto da Sorte', raridade: 'raro', slot: 'amuleto', crit: 0.06 },
    olho_dragao: { nome: 'Olho de Dragão', raridade: 'epico', slot: 'amuleto', atkPct: 0.10, crit: 0.03 },
    manto_sombras: { nome: 'Manto das Sombras', raridade: 'epico', slot: 'capa', defPct: 0.10, hpPct: 0.06 },
    coroa_monarca: { nome: 'Coroa do Monarca', raridade: 'lendario', slot: 'cabeca', atkPct: 0.15, hpPct: 0.12 },
    asas_monarca: { nome: 'Asas da Monarca', raridade: 'lendario', slot: 'capa', defPct: 0.14, crit: 0.08 }
}

// ---- bases ----
// { nome, slot, atr: { chave: valor base }, extra?: { chave: valor } (a partir do Lendário), raridade? (fixa: loja e
//   baús), set?, boss?, preco?, renascer?, nivel (nível de quem usa) }
export const BASES = {}
for (const [lista, slot, chave] of [[ARMAS, 'arma', 'atk'], [ARMADURAS, 'armadura', 'def']]) {
    lista.forEach(([id, nome, preco, bonus, renascer = 0], i) => {
        const raridade = RARIDADE_FERREIRA[i]
        BASES[id] = { nome, slot, raridade, loja: true, preco, renascer, atr: { [chave]: bonus / meioDaFaixa(raridade) } }
    })
}
for (const [id, a] of Object.entries(ACESSORIOS)) {
    const atr = Object.fromEntries(Object.entries(a).filter(([k]) => ATRIBUTOS[k]).map(([k, v]) => [k, v / meioDaFaixa(a.raridade)]))
    BASES[id] = { nome: a.nome, slot: a.slot, raridade: a.raridade, bau: true, atr }
}

// Peças dos bosses. Os valores são da base (Comum ×1,0–1,15; Lendário ×1,6–1,9; Secreto até ×2,7).
const peca = (id, nome, slot, atr, { set, boss, extra, sprite } = {}) => { BASES[id] = { nome, slot, atr, set, boss, extra, sprite } }

// Ent Ancião (nível 8, Floresta)
peca('casca_carvalho', 'Casca de Carvalho', 'armadura', { def: 8, hpPct: 0.04 }, { set: 'bosque', boss: 'ent', extra: { esquiva: 0.02 } })
peca('coroa_galhos', 'Coroa de Galhos', 'cabeca', { hpPct: 0.05, def: 3 }, { set: 'bosque', boss: 'ent', extra: { defPct: 0.03 } })
peca('manto_musgo', 'Manto de Musgo', 'capa', { esquiva: 0.03, defPct: 0.03 }, { set: 'bosque', boss: 'ent', extra: { hpPct: 0.03 } })
peca('seiva_viva', 'Seiva Viva', 'amuleto', { hpPct: 0.05, roubo: 0.02 }, { set: 'bosque', boss: 'ent', extra: { def: 3 } })
peca('lamina_espinho', 'Lâmina de Espinho', 'arma', { atk: 10, crit: 0.045 }, { set: 'cacador', boss: 'ent', extra: { critDano: 0.12 } })
peca('anel_espinhos', 'Anel de Espinhos', 'anel', { crit: 0.045, critDano: 0.12 }, { set: 'cacador', boss: 'ent', extra: { atkPct: 0.02 } })
peca('bracelete_cipo', 'Bracelete de Cipó', 'bracelete', { atkPct: 0.03, crit: 0.03 }, { set: 'cacador', boss: 'ent', extra: { esquiva: 0.02 } })
peca('capuz_cacador', 'Capuz do Caçador', 'cabeca', { crit: 0.045, atkPct: 0.02 }, { set: 'cacador', boss: 'ent', extra: { critDano: 0.09 } })
peca('galho_ancestral', 'Galho Ancestral', 'arma', { atk: 9, habilidade: 0.08 }, { boss: 'ent', extra: { hpPct: 0.03 } })
peca('anel_musgo', 'Anel de Musgo', 'anel', { hpPct: 0.04, defPct: 0.02 }, { boss: 'ent', extra: { roubo: 0.01 } })

// Golem de Cristal (nível 14, Minas)
peca('picareta_cristal', 'Picareta de Cristal', 'arma', { atk: 19, perfuracao: 0.06 }, { set: 'quebraescudos', boss: 'golem', extra: { crit: 0.03 } })
peca('punho_quartzo', 'Punho de Quartzo', 'bracelete', { perfuracao: 0.06, atkPct: 0.03 }, { set: 'quebraescudos', boss: 'golem', extra: { critDano: 0.09 } })
peca('anel_fraturado', 'Anel Fraturado', 'anel', { perfuracao: 0.05, crit: 0.03 }, { set: 'quebraescudos', boss: 'golem', extra: { atkPct: 0.02 } })
peca('elmo_minerio', 'Elmo de Minério', 'cabeca', { def: 6, perfuracao: 0.04 }, { set: 'quebraescudos', boss: 'golem', extra: { hpPct: 0.03 } })
peca('couraca_granito', 'Couraça de Granito', 'armadura', { def: 16, defPct: 0.03 }, { set: 'muralha', boss: 'golem', extra: { hpPct: 0.03 } })
peca('capa_ardosia', 'Capa de Ardósia', 'capa', { defPct: 0.04, hpPct: 0.04 }, { set: 'muralha', boss: 'golem', extra: { esquiva: 0.02 } })
peca('coracao_cristal', 'Coração de Cristal', 'amuleto', { hpPct: 0.06, def: 4 }, { set: 'muralha', boss: 'golem', extra: { roubo: 0.015 } })
peca('bracadeira_ferro', 'Braçadeira de Ferro', 'bracelete', { def: 5, defPct: 0.03 }, { set: 'muralha', boss: 'golem', extra: { atkPct: 0.02 } })
peca('geodo_brilhante', 'Geodo Brilhante', 'amuleto', { crit: 0.045, critDano: 0.15 }, { boss: 'golem', extra: { perfuracao: 0.03 } })
peca('capuz_mineiro', 'Capuz de Mineiro', 'cabeca', { hp: 25, defPct: 0.03 }, { boss: 'golem', extra: { esquiva: 0.02 } })

// ---- sets ----
// bonus[2] e bonus[4]: atributos somados; efeito (só no 4): regras especiais da luta (golpe.js)
export const SETS = {
    bosque: { nome: 'Guardião do Bosque', estilo: 'Tanque que se cura', 2: { hpPct: 0.08 }, 4: { efeito: { regen: 0.03 }, texto: 'Regenera 3% da vida por turno' } },
    cacador: { nome: 'Caçador da Floresta', estilo: 'Crítico', 2: { crit: 0.05 }, 4: { efeito: { critDuplo: 0.5 }, texto: 'Todo crítico bate de novo com 50% do dano' } },
    quebraescudos: { nome: 'Quebra-Escudos', estilo: 'Perfuração', 2: { perfuracao: 0.1 }, 4: { efeito: { atordoar: 0.12 }, texto: '12% de chance de atordoar a cada golpe' } },
    muralha: { nome: 'Muralha de Pedra', estilo: 'Defesa e reflexo', 2: { defPct: 0.1 }, 4: { efeito: { reflexo: 0.15 }, texto: 'Devolve 15% do dano que você recebe' } }
}
export const pecasDoSet = (set) => Object.entries(BASES).filter(([, b]) => b.set === set).map(([id]) => id)
export function textoDoSet(set, n) {
    const s = SETS[set]
    const b2 = Object.entries(s[2]).map(([k, v]) => textoDoAtributo(k, v)).join(', ')
    return [`(2) ${b2}`, `(4) ${s[4].texto}`].map((t, i) => (n >= (i ? 4 : 2) ? `✅ ${t}` : `▫️ ${t}`))
}

// ---- rolagem ----
// Sorteia as qualidades de nascença de uma base numa raridade: { chave: q } (q de 0 a 1)
export function rolar(baseId, raridade, rnd = Math.random) {
    const b = BASES[baseId]
    const chaves = [...Object.keys(b.atr), ...(b.extra && ordemRaridade(raridade) >= ordemRaridade('lendario') ? Object.keys(b.extra) : [])]
    return Object.fromEntries(chaves.map((k) => [k, Math.round(rnd() * 1000) / 1000]))
}
// Atributos finais de um item: { chave: valor }. refino (só arma/armadura) soma 10% por nível no ataque/defesa.
export function atributosDoItem(item) {
    const b = BASES[item.base]
    if (!b) return {}
    const r = item.raridade ?? b.raridade ?? 'comum'
    const todos = { ...b.atr, ...(b.extra && ordemRaridade(r) >= ordemRaridade('lendario') ? b.extra : {}) }
    const q = item.rolagens ?? {}
    const out = {}
    for (const [k, base] of Object.entries(todos)) out[k] = valorDoAtributo(base, r, k, q[k] ?? 0.5)
    const refino = item.refino ?? 0
    if (refino && (b.slot === 'arma' || b.slot === 'armadura')) for (const k of ['atk', 'def']) if (out[k]) out[k] = Math.round(out[k] * (1 + 0.1 * refino))
    return out
}
// Faixa de cada atributo na raridade do item (pro cartão: "+34 (28–40)")
export function faixasDoItem(item) {
    const b = BASES[item.base]
    const r = item.raridade ?? b.raridade
    const todos = { ...b.atr, ...(b.extra && ordemRaridade(r) >= ordemRaridade('lendario') ? b.extra : {}) }
    return Object.fromEntries(Object.entries(todos).map(([k, v]) => [k, faixaDoAtributo(v, r, k)]))
}
// Qualidade geral (média das rolagens), de 0 a 100
export const qualidadeDoItem = (item) => {
    const qs = Object.values(item.rolagens ?? {})
    return qs.length ? Math.round((qs.reduce((a, b) => a + b, 0) / qs.length) * 100) : 50
}
// Código curto de um item: #A3F
export const codigoDoItem = (id) => `#${Number(id).toString(36).toUpperCase()}`
export const idDoCodigo = (texto) => {
    const t = String(texto ?? '').trim().replace(/^#/, '')
    if (!/^[0-9a-z]+$/i.test(t)) return null
    const n = parseInt(t, 36)
    return Number.isFinite(n) && n > 0 ? n : null
}

// Soma de tudo que um conjunto de itens equipados dá: { atr: { chave: total }, sets: [{ set, n }], efeito: { ... } }
export function somarEquipamento(itens) {
    const atr = {}
    const soma = (o) => { for (const [k, v] of Object.entries(o)) atr[k] = (atr[k] ?? 0) + v }
    const contagem = {}
    for (const it of itens) {
        soma(atributosDoItem(it))
        const set = BASES[it.base]?.set
        if (set) contagem[set] = (contagem[set] ?? 0) + 1
    }
    const efeito = {}
    const sets = []
    for (const [set, n] of Object.entries(contagem)) {
        sets.push({ set, n })
        if (n >= 2) soma(SETS[set][2])
        if (n >= 4) for (const [k, v] of Object.entries(SETS[set][4].efeito)) efeito[k] = (efeito[k] ?? 0) + v
    }
    return { atr, sets, efeito }
}

// ---- bosses ----
// Um por região (e os de renascimento depois). Luta por turnos; cada um dropa 2 sets e peças avulsas.
// drops: chance de cada raridade (soma 100%); poeira: [mín, máx] de Poeira Rúnica por vitória;
// valorItem: base do preço de refino das peças dele
export const BOSSES = {
    ent: {
        nome: 'Ent Ancião', emoji: '🌳', nivel: 8, regiao: 'floresta', sets: ['bosque', 'cacador'], valorItem: 2500, poeira: [8, 14],
        texto: 'A árvore mais velha da Floresta Sussurrante acordou. As raízes dela prendem quem chega perto.',
        habilidade: { nome: 'Raízes Esmagadoras', emoji: '🌿', custo: 45, mult: 1.7, atordoar: 0.3 },
        drops: { comum: 0.52, raro: 0.3, epico: 0.13, lendario: 0.04, mitico: 0.009, secreto: 0.001 }
    },
    golem: {
        nome: 'Golem de Cristal', emoji: '💎', nivel: 14, regiao: 'minas', defesa: 3, vida: 0.8, // casca de cristal: perfuração rende muito aqui (e menos vida pra compensar)
        sets: ['quebraescudos', 'muralha'], valorItem: 6000, poeira: [14, 22],
        texto: 'No fundo das Minas de Cobre, o cristal criou vida. Cada golpe nele espalha estilhaços.',
        habilidade: { nome: 'Chuva de Estilhaços', emoji: '💎', custo: 40, mult: 0.75, golpes: 3 },
        drops: { comum: 0.48, raro: 0.31, epico: 0.15, lendario: 0.048, mitico: 0.01, secreto: 0.002 }
    }
}
export const pecasDoBoss = (boss) => Object.entries(BASES).filter(([, b]) => b.boss === boss).map(([id]) => id)
// Sorteia a raridade pela tabela do boss
export function sortearRaridade(drops, rnd = Math.random) {
    let r = rnd()
    for (const raridade of RARIDADES) { if ((r -= drops[raridade] ?? 0) < 0) return raridade }
    return 'comum'
}
// Preço "de tabela" de uma peça (pro custo do refino): o da Ferreira, ou o do boss pela raridade
export const valorDaPeca = (item) => {
    const b = BASES[item.base]
    return b?.preco || Math.round((BOSSES[b?.boss]?.valorItem ?? 2000) * meioDaFaixa(item.raridade ?? 'comum'))
}
