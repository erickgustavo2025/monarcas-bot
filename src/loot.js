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

// Bosses seguintes: os valores percentuais crescem com o tier (fator); os planos (ataque, defesa, vida) já vêm escalados.
const pecasDe = (boss, fator, lista) => {
    const escalar = (atr) => atr && Object.fromEntries(Object.entries(atr).map(([k, v]) => [k, ATRIBUTOS[k].plano ? v : Math.round(v * fator * 1000) / 1000]))
    for (const [id, nome, slot, atr, set, extra] of lista) peca(id, nome, slot, escalar(atr), { set, boss, extra: escalar(extra) })
}

// Rainha Aracnídea (nível 20, Brejo)
pecasDe('rainha', 1.15, [
    ['presa_rainha', 'Presa da Rainha', 'arma', { atk: 28, crit: 0.03 }, 'peconha', { atkPct: 0.03 }],
    ['anel_peconha', 'Anel de Peçonha', 'anel', { atkPct: 0.04, perfuracao: 0.04 }, 'peconha', { crit: 0.03 }],
    ['glandula_venenosa', 'Glândula Venenosa', 'amuleto', { atkPct: 0.04, critDano: 0.1 }, 'peconha', { roubo: 0.015 }],
    ['manoplas_quitina', 'Manoplas de Quitina', 'bracelete', { atkPct: 0.03, def: 7 }, 'peconha', { hpPct: 0.03 }],
    ['veu_teia', 'Véu de Teia', 'capa', { esquiva: 0.04, hpPct: 0.03 }, 'teia', { defPct: 0.03 }],
    ['carapaca_aranha', 'Carapaça Aracnídea', 'armadura', { def: 20, esquiva: 0.02 }, 'teia', { hpPct: 0.03 }],
    ['olhos_rainha', 'Coroa de Oito Olhos', 'cabeca', { esquiva: 0.03, crit: 0.03 }, 'teia', { critDano: 0.08 }],
    ['fio_seda', 'Bracelete de Seda', 'bracelete', { esquiva: 0.03, atkPct: 0.02 }, 'teia', { def: 6 }],
    ['ovo_negro', 'Ovo Negro', 'amuleto', { hpPct: 0.06, roubo: 0.02 }, null, { esquiva: 0.02 }],
    ['ferrao_brejo', 'Ferrão do Brejo', 'arma', { atk: 25, perfuracao: 0.06 }, null, { crit: 0.03 }]
])
// Wyrm de Gelo (nível 28, Picos)
pecasDe('wyrm', 1.3, [
    ['escama_gelida', 'Couraça de Escamas Gélidas', 'armadura', { def: 27, defPct: 0.03 }, 'geada', { hpPct: 0.03 }],
    ['elmo_glacial', 'Elmo Glacial', 'cabeca', { def: 9, hpPct: 0.04 }, 'geada', { defPct: 0.02 }],
    ['manto_nevasca', 'Manto da Nevasca', 'capa', { defPct: 0.04, esquiva: 0.02 }, 'geada', { hpPct: 0.03 }],
    ['coracao_gelo', 'Coração de Gelo', 'amuleto', { hpPct: 0.05, defPct: 0.03 }, 'geada', { roubo: 0.015 }],
    ['presa_wyrm', 'Presa do Wyrm', 'arma', { atk: 38, critDano: 0.1 }, 'presa', { crit: 0.03 }],
    ['anel_estalactite', 'Anel de Estalactite', 'anel', { critDano: 0.12, crit: 0.03 }, 'presa', { atkPct: 0.02 }],
    ['garra_gelo', 'Garra de Gelo', 'bracelete', { crit: 0.04, atkPct: 0.02 }, 'presa', { critDano: 0.08 }],
    ['olho_wyrm', 'Olho do Wyrm', 'cabeca', { crit: 0.03, critDano: 0.1 }, 'presa', { perfuracao: 0.03 }],
    ['lanca_aurora', 'Lança da Aurora', 'arma', { atk: 34, perfuracao: 0.07 }, null, { hpPct: 0.03 }],
    ['anel_inverno', 'Anel do Inverno Eterno', 'anel', { hpPct: 0.04, esquiva: 0.03 }, null, { defPct: 0.02 }]
])
// Cavaleiro da Morte (nível 36, Castelo)
pecasDe('cavaleiro', 1.45, [
    ['lamina_carrasco', 'Lâmina do Carrasco', 'arma', { atk: 50, critDano: 0.12 }, 'carrasco', { perfuracao: 0.03 }],
    ['capuz_carrasco', 'Capuz do Carrasco', 'cabeca', { critDano: 0.12, atkPct: 0.02 }, 'carrasco', { crit: 0.03 }],
    ['anel_sentenca', 'Anel da Sentença', 'anel', { crit: 0.03, critDano: 0.1 }, 'carrasco', { atkPct: 0.02 }],
    ['grilhao_negro', 'Grilhão Negro', 'bracelete', { atkPct: 0.03, perfuracao: 0.04 }, 'carrasco', { critDano: 0.08 }],
    ['armadura_rubra', 'Armadura Rubra', 'armadura', { def: 36, roubo: 0.02 }, 'rubro', { hpPct: 0.03 }],
    ['capa_sangue', 'Capa de Sangue', 'capa', { roubo: 0.02, hpPct: 0.03 }, 'rubro', { esquiva: 0.02 }],
    ['calice_rubro', 'Cálice Rubro', 'amuleto', { roubo: 0.02, crit: 0.03 }, 'rubro', { hpPct: 0.03 }],
    ['anel_conde', 'Anel do Conde', 'anel', { roubo: 0.015, atkPct: 0.03 }, 'rubro', { critDano: 0.08 }],
    ['escudo_mortalha', 'Mortalha do Cavaleiro', 'capa', { defPct: 0.04, hpPct: 0.04 }, null, { roubo: 0.015 }],
    ['espadao_morte', 'Espadão da Morte', 'arma', { atk: 46, atkPct: 0.03 }, null, { crit: 0.03 }]
])
// Senhor do Abismo (nível 45, ★1)
pecasDe('abismo', 1.6, [
    ['foice_pacto', 'Foice do Pacto', 'arma', { atk: 58, atkPct: 0.03 }, 'pacto', { roubo: 0.015 }],
    ['coroa_chifres', 'Coroa de Chifres', 'cabeca', { atkPct: 0.04, hpPct: 0.03 }, 'pacto', { crit: 0.03 }],
    ['anel_pacto', 'Anel do Pacto', 'anel', { atkPct: 0.04, roubo: 0.015 }, 'pacto', { critDano: 0.08 }],
    ['couraca_abissal', 'Couraça Abissal', 'armadura', { def: 48, hpPct: 0.03 }, 'pacto', { defPct: 0.02 }],
    ['cetro_vazio', 'Cetro do Vazio', 'arma', { atk: 52, habilidade: 0.1 }, 'arquimago', { crit: 0.03 }],
    ['chapeu_arquimago', 'Chapéu do Arquimago', 'cabeca', { habilidade: 0.1, hpPct: 0.03 }, 'arquimago', { atkPct: 0.02 }],
    ['tomo_proibido', 'Tomo Proibido', 'amuleto', { habilidade: 0.1, atkPct: 0.03 }, 'arquimago', { critDano: 0.08 }],
    ['bracelete_runico', 'Bracelete Rúnico', 'bracelete', { habilidade: 0.08, perfuracao: 0.04 }, 'arquimago', { hpPct: 0.03 }],
    ['capa_abismo', 'Capa do Abismo', 'capa', { esquiva: 0.03, atkPct: 0.03 }, null, { roubo: 0.015 }],
    ['olho_abismo', 'Olho do Abismo', 'amuleto', { crit: 0.04, perfuracao: 0.05 }, null, { critDano: 0.08 }]
])
// Arcanjo Caído (nível 55, ★3)
pecasDe('arcanjo', 1.75, [
    ['armadura_juizo', 'Armadura do Juízo', 'armadura', { def: 62, defPct: 0.03 }, 'luz', { hpPct: 0.03 }],
    ['aureola_partida', 'Auréola Partida', 'cabeca', { hpPct: 0.05, def: 18 }, 'luz', { defPct: 0.02 }],
    ['asas_cinzas', 'Asas de Cinzas', 'capa', { defPct: 0.04, esquiva: 0.02 }, 'luz', { hpPct: 0.03 }],
    ['pena_sagrada', 'Pena Sagrada', 'amuleto', { hpPct: 0.05, roubo: 0.015 }, 'luz', { defPct: 0.02 }],
    ['espada_celeste', 'Espada Celeste', 'arma', { atk: 80, crit: 0.03 }, 'celestial', { critDano: 0.08 }],
    ['anel_estrela', 'Anel da Estrela Caída', 'anel', { crit: 0.04, critDano: 0.1 }, 'celestial', { atkPct: 0.02 }],
    ['bracelete_luz', 'Bracelete de Luz', 'bracelete', { crit: 0.03, atkPct: 0.03 }, 'celestial', { perfuracao: 0.03 }],
    ['elmo_serafim', 'Elmo do Serafim', 'cabeca', { crit: 0.03, critDano: 0.1 }, 'celestial', { hpPct: 0.03 }],
    ['lanca_juizo', 'Lança do Juízo Final', 'arma', { atk: 74, perfuracao: 0.07 }, null, { crit: 0.03 }],
    ['anel_halo', 'Anel do Halo', 'anel', { hpPct: 0.04, habilidade: 0.08 }, null, { esquiva: 0.02 }]
])
// Devorador de Mundos (nível 70, ★5)
pecasDe('devorador', 1.95, [
    ['bocarra_vazio', 'Bocarra do Vazio', 'arma', { atk: 110, roubo: 0.015 }, 'vazio', { atkPct: 0.02 }],
    ['manto_estrelas_mortas', 'Manto das Estrelas Mortas', 'capa', { roubo: 0.02, esquiva: 0.02 }, 'vazio', { hpPct: 0.03 }],
    ['anel_fome', 'Anel da Fome', 'anel', { roubo: 0.015, atkPct: 0.03 }, 'vazio', { crit: 0.03 }],
    ['nucleo_vazio', 'Núcleo do Vazio', 'amuleto', { atkPct: 0.03, perfuracao: 0.04 }, 'vazio', { roubo: 0.015 }],
    ['couraca_fim', 'Couraça do Fim', 'armadura', { def: 85, atkPct: 0.02 }, 'fim', { hpPct: 0.03 }],
    ['coroa_fim', 'Coroa do Fim dos Tempos', 'cabeca', { atkPct: 0.04, critDano: 0.1 }, 'fim', { crit: 0.03 }],
    ['grilhao_eras', 'Grilhão das Eras', 'bracelete', { atkPct: 0.04, crit: 0.03 }, 'fim', { perfuracao: 0.03 }],
    ['anel_ultimo', 'Anel do Último Dia', 'anel', { critDano: 0.12, atkPct: 0.02 }, 'fim', { hpPct: 0.03 }],
    ['fragmento_mundo', 'Fragmento de Mundo', 'amuleto', { hpPct: 0.06, defPct: 0.03 }, null, { roubo: 0.015 }],
    ['garra_devoradora', 'Garra Devoradora', 'bracelete', { perfuracao: 0.06, critDano: 0.1 }, null, { atkPct: 0.02 }]
])

// ---- sets ----
// bonus[2] e bonus[4]: atributos somados; efeito (só no 4): regras especiais da luta (golpe.js)
export const SETS = {
    bosque: { nome: 'Guardião do Bosque', estilo: 'Tanque que se cura', 2: { hpPct: 0.08 }, 4: { efeito: { regen: 0.03 }, texto: 'Regenera 3% da vida por turno' } },
    cacador: { nome: 'Caçador da Floresta', estilo: 'Crítico', 2: { crit: 0.05 }, 4: { efeito: { critDuplo: 0.5 }, texto: 'Todo crítico bate de novo com 50% do dano' } },
    quebraescudos: { nome: 'Quebra-Escudos', estilo: 'Perfuração', 2: { perfuracao: 0.1 }, 4: { efeito: { atordoar: 0.12 }, texto: '12% de chance de atordoar a cada golpe' } },
    muralha: { nome: 'Muralha de Pedra', estilo: 'Defesa e reflexo', 2: { defPct: 0.1 }, 4: { efeito: { reflexo: 0.15 }, texto: 'Devolve 15% do dano que você recebe' } },
    peconha: { nome: 'Peçonha', estilo: 'Veneno', 2: { atkPct: 0.08 }, 4: { efeito: { veneno: 0.2 }, texto: 'Cada golpe envenena: +20% do ataque, ignora defesa' } },
    teia: { nome: 'Teia Sombria', estilo: 'Esquiva e contra-ataque', 2: { esquiva: 0.06 }, 4: { efeito: { contra: 0.6 }, texto: 'Ao esquivar, contra-ataca com 60% do dano' } },
    geada: { nome: 'Coração de Gelo', estilo: 'Tanque que congela', 2: { defPct: 0.12 }, 4: { efeito: { atordoar: 0.18 }, texto: '18% de chance de congelar (o inimigo perde a vez)' } },
    presa: { nome: 'Presa Glacial', estilo: 'Abrir com tudo', 2: { critDano: 0.25 }, 4: { efeito: { primeiroGolpe: 1 }, texto: 'O primeiro golpe da luta é crítico e dá +100% de dano' } },
    carrasco: { nome: 'Carrasco', estilo: 'Dano crítico e execução', 2: { critDano: 0.3 }, 4: { efeito: { executar: 0.5 }, texto: '+50% de dano em quem está abaixo de 35% da vida' } },
    rubro: { nome: 'Conde Rubro', estilo: 'Vampírico', 2: { roubo: 0.06 }, 4: { efeito: { curaCritico: 0.06 }, texto: 'Cada crítico cura 6% da sua vida' } },
    pacto: { nome: 'Pacto Abissal', estilo: 'Ataque e segunda chance', 2: { atkPct: 0.12 }, 4: { efeito: { suspiro: 0.3 }, texto: 'Uma vez por luta, um golpe fatal te deixa com 30% da vida' } },
    arquimago: { nome: 'Arquimago', estilo: 'Habilidade', 2: { habilidade: 0.2 }, 4: { efeito: { custoHab: 0.35 }, texto: 'A habilidade custa 35% menos mana (na luta por turnos)' } },
    luz: { nome: 'Luz Caída', estilo: 'Tanque que devolve', 2: { hpPct: 0.12 }, 4: { efeito: { reflexo: 0.3 }, texto: 'Devolve 30% do dano que você recebe' } },
    celestial: { nome: 'Lâmina Celestial', estilo: 'Crítico supremo', 2: { crit: 0.08 }, 4: { efeito: { critDuplo: 0.8 }, texto: 'Todo crítico bate de novo com 80% do dano' } },
    vazio: { nome: 'Vazio Faminto', estilo: 'Veneno e roubo', 2: { roubo: 0.08 }, 4: { efeito: { veneno: 0.45 }, texto: 'Cada golpe corrói: +45% do ataque, ignora defesa' } },
    fim: { nome: 'Fim dos Tempos', estilo: 'Execução', 2: { atkPct: 0.15 }, 4: { efeito: { executar: 0.9 }, texto: '+90% de dano em quem está abaixo de 35% da vida' } }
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
    },
    rainha: {
        nome: 'Rainha Aracnídea', emoji: '🕷️', nivel: 20, regiao: 'brejo', vida: 0.9, sets: ['peconha', 'teia'], valorItem: 12000, poeira: [20, 30],
        texto: 'Debaixo do Brejo das Almas, uma teia do tamanho de uma vila. A rainha dela nunca deixa ninguém sair.',
        habilidade: { nome: 'Picada Paralisante', emoji: '🕷️', custo: 40, mult: 1.4, atordoar: 0.35 },
        drops: { comum: 0.45, raro: 0.31, epico: 0.17, lendario: 0.055, mitico: 0.012, secreto: 0.003 }
    },
    wyrm: {
        nome: 'Wyrm de Gelo', emoji: '🐉', nivel: 28, regiao: 'picos', defesa: 1.5, ataque: 1.12, sets: ['geada', 'presa'], valorItem: 22000, poeira: [28, 40],
        texto: 'No topo dos Picos Gelados dorme um dragão sem asas. O sopro dele congela o sangue.',
        habilidade: { nome: 'Sopro Glacial', emoji: '❄️', custo: 45, mult: 1.6, ignorarDef: true },
        drops: { comum: 0.42, raro: 0.31, epico: 0.18, lendario: 0.068, mitico: 0.018, secreto: 0.004 }
    },
    cavaleiro: {
        nome: 'Cavaleiro da Morte', emoji: '💀', nivel: 36, regiao: 'castelo', ataque: 1.06, sets: ['carrasco', 'rubro'], valorItem: 40000, poeira: [38, 55],
        texto: 'O guarda-costas do rei morto ainda patrulha o Castelo Sombrio. A espada dele nunca errou.',
        habilidade: { nome: 'Golpe Ceifador', emoji: '⚔️', custo: 45, mult: 1.5, critico: true },
        drops: { comum: 0.4, raro: 0.3, epico: 0.2, lendario: 0.075, mitico: 0.02, secreto: 0.005 }
    },
    abismo: {
        nome: 'Senhor do Abismo', emoji: '😈', nivel: 45, renascer: 1, sets: ['pacto', 'arquimago'], valorItem: 70000, poeira: [55, 80],
        texto: 'Quem renasce uma vez ouve um chamado vindo de baixo. O Senhor do Abismo quer a sua alma de volta.',
        habilidade: { nome: 'Chamas do Abismo', emoji: '🔥', custo: 40, mult: 0.7, golpes: 4 },
        drops: { comum: 0.36, raro: 0.31, epico: 0.21, lendario: 0.09, mitico: 0.024, secreto: 0.006 }
    },
    arcanjo: {
        nome: 'Arcanjo Caído', emoji: '👼', nivel: 55, renascer: 3, vida: 1.25, ataque: 1.22, sets: ['luz', 'celestial'], valorItem: 120000, poeira: [80, 115],
        texto: 'Ele caiu do céu tentando proteger os Monarcas. Agora protege só a própria queda.',
        habilidade: { nome: 'Julgamento', emoji: '✨', custo: 45, mult: 1.3, cura: 0.12 },
        drops: { comum: 0.32, raro: 0.3, epico: 0.23, lendario: 0.11, mitico: 0.032, secreto: 0.008 }
    },
    devorador: {
        nome: 'Devorador de Mundos', emoji: '🌌', nivel: 70, renascer: 5, vida: 1.2, sets: ['vazio', 'fim'], valorItem: 220000, poeira: [120, 170],
        texto: 'Já engoliu reinos inteiros. O seu é só o próximo da lista.',
        habilidade: { nome: 'Fome Infinita', emoji: '🌌', custo: 40, mult: 2.0, atordoar: 0.25 },
        drops: { comum: 0.28, raro: 0.29, epico: 0.25, lendario: 0.13, mitico: 0.04, secreto: 0.01 }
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
