import { BAUS } from './baus.js'
import { ACESSORIOS, ARMAS, ARMADURAS, descreverAcessorio, bonusRefinado } from './rpg.js'

const HORA = 60 * 60 * 1000

export const itens = {
    picareta: { emoji: '⛏️', nome: 'Picareta', preco: 600, descricao: 'Libera o comando !minerar' },
    vara: { emoji: '🎣', nome: 'Vara de pesca', preco: 450, descricao: 'Libera o comando !pescar' },
    escudo: { emoji: '🛡️', nome: 'Escudo', preco: 900, descricao: 'Protege você de !roubar por 24h (ativa na hora)', duracaoMs: 24 * HORA },
    pocao: { emoji: '🧪', nome: 'Poção', preco: 150, descricao: 'Cura 35% da vida. Na luta ou fora dela (!usar pocao)' },
    pocao_grande: { emoji: '🧪', nome: 'Poção Grande', preco: 450, descricao: 'Cura 65% da vida. Na luta ou fora dela' },
    pocao_suprema: { emoji: '🧪', nome: 'Poção Suprema', preco: 1200, descricao: 'Cura a vida inteira. Na luta ou fora dela' },
    energetico: { emoji: '⚡', nome: 'Energético', preco: 400, descricao: 'Recupera 10 de energia do herói (!usar energetico)' },
    elixir: { emoji: '🧉', nome: 'Elixir de Vigor', preco: 1500, descricao: 'Enche a energia do herói toda (!usar elixir)' }
}

// Materiais: não se compram, caem das lutas (e se vendem, inclusive na feira)
export const MATERIAIS = {
    essencia: { emoji: '🌑', nome: 'Essência Sombria', descricao: 'Material de refino da Ferreira (!refinar). Cai caçando do nível 20 em diante e no fim da masmorra', venda: 150 }
}

// Nome bonito de qualquer coisa que pode estar na mochila (itens da loja, baús e acessórios)
export function nomeDoItem(id) {
    if (itens[id]) return `${itens[id].emoji} ${itens[id].nome}`
    if (BAUS[id]) return `${BAUS[id].emoji} ${BAUS[id].nome}`
    if (MATERIAIS[id]) return `${MATERIAIS[id].emoji} ${MATERIAIS[id].nome}`
    if (ACESSORIOS[id]) return descreverAcessorio(id)
    return `📦 ${id}`
}

export function acharItem(texto) {
    const t = String(texto ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, '_')
    const semAcento = (n) => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_')
    return Object.entries(itens).find(([id, i]) => id === t || semAcento(i.nome) === t)?.[0]
}

// ---- ficha de qualquer coisa da mochila ou do ferreiro (pros cartões, pra venda e pra feira) ----

const RARIDADE_DO_BAU = { bau_comum: 'comum', bau_raro: 'raro', bau_epico: 'epico', bau_lendario: 'lendario' }
const RARIDADE_DO_NIVEL = [undefined, 'comum', 'raro', 'epico', 'lendario', 'lendario', 'lendario', 'lendario'] // posição na lista do ferreiro
const VENDA_ACESSORIO = { comum: 120, raro: 350, epico: 900, lendario: 2200 }
const EMOJI_ACESSORIO = { anel_cobre: '💍', colar_osso: '📿', anel_prata: '💍', amuleto_sorte: '🍀', olho_dragao: '👁️', manto_sombras: '🧥', coroa_monarca: '👑', asas_monarca: '🪽' }
const EMOJI_EQUIP = { graveto: '🪵', espada_ferro: '🗡️', espada_aco: '⚔️', lamina_rubi: '🔪', excalibur: '🗡️', trapos: '👕', couro: '🥋', malha: '🦺', placas: '🛡️', dragao: '🐉', foice_abismo: '⚰️', lanca_celestial: '🔱', lamina_monarcas: '👑', manto_abissal: '🌑', armadura_celestial: '💠', couraca_monarcas: '👑' }

const bonusDoAcessorio = (a) => [a.atk && `+${Math.round(a.atk * 100)}% ataque`, a.def && `+${Math.round(a.def * 100)}% defesa`, a.hp && `+${Math.round(a.hp * 100)}% vida`, a.crit && `+${Math.round(a.crit * 100)}% crítico`].filter(Boolean).join(', ')

// { id, tipo: 'loja'|'bau'|'acessorio', emoji, sprite, nome, descricao, raridade, preco (na loja, se tiver), venda (quanto o bot paga) }
// sprite: desenho do cartão em src/sprites (se não tiver arquivo, o cartão usa o emoji)
export function infoDoItem(id) {
    const info = infoSemSprite(id)
    return info && { ...info, sprite: `itens/${id}` }
}
function infoSemSprite(id) {
    if (itens[id]) { const i = itens[id]; return { id, tipo: 'loja', emoji: i.emoji, nome: i.nome, descricao: i.descricao, raridade: 'comum', preco: i.preco, venda: Math.floor(i.preco / 2) } }
    if (MATERIAIS[id]) { const m = MATERIAIS[id]; return { id, tipo: 'material', emoji: m.emoji, nome: m.nome, descricao: m.descricao, raridade: 'epico', venda: m.venda } }
    if (BAUS[id]) { const b = BAUS[id]; return { id, tipo: 'bau', emoji: '🎁', nome: b.nome, descricao: `${b.moedas[0]}–${b.moedas[1]} moedas, ${b.pocoes} poção(ões) e chance de acessório`, raridade: RARIDADE_DO_BAU[id], venda: 0 } }
    if (ACESSORIOS[id]) { const a = ACESSORIOS[id]; return { id, tipo: 'acessorio', emoji: EMOJI_ACESSORIO[id] ?? '💍', nome: a.nome, descricao: `Acessório: ${bonusDoAcessorio(a)}`, bonus: bonusDoAcessorio(a), raridade: a.raridade, venda: VENDA_ACESSORIO[a.raridade] } }
    return null
}

// Arma ou armadura do ferreiro: { id, tipo: 'arma'|'armadura', emoji, sprite, nome, preco, bonus, raridade }
export function infoDoEquip(id) {
    for (const [lista, tipo] of [[ARMAS, 'arma'], [ARMADURAS, 'armadura']]) {
        const n = lista.findIndex((e) => e[0] === id)
        if (n >= 0) { const [, nome, preco, bonus, renascer = 0] = lista[n]; return { id, tipo, emoji: EMOJI_EQUIP[id] ?? '⚒️', sprite: `itens/${id}`, nome, preco, bonus, renascer, raridade: RARIDADE_DO_NIVEL[n] ?? 'comum' } }
    }
    return null
}

// O que o herói está usando, slot por slot (pra tela de equipamento e pra mochila)
// [{ slot: 'arma'|'armadura'|'acessorio', rotulo, id, info, nome, bonus, vazio }]
export function equipadoDe(h) {
    const arma = infoDoEquip(h.arma)
    const armadura = infoDoEquip(h.armadura)
    const ac = h.acessorio ? infoDoItem(h.acessorio) : null
    // Com refino: "Excalibur +3" e o bônus já refinado
    const slot = (info, refino, atributo) => ({
        nome: info ? `${info.nome}${refino ? ` +${refino}` : ''}` : '—',
        bonus: info?.bonus ? `+${bonusRefinado(info.bonus, refino)} ${atributo}${refino ? ` (refino +${refino})` : ''}` : ''
    })
    return [
        { slot: 'arma', rotulo: 'Arma', id: h.arma, info: arma, ...slot(arma, h.refino_arma, 'ataque'), refino: h.refino_arma ?? 0, vazio: !arma },
        { slot: 'armadura', rotulo: 'Armadura', id: h.armadura, info: armadura, ...slot(armadura, h.refino_armadura, 'defesa'), refino: h.refino_armadura ?? 0, vazio: !armadura },
        { slot: 'acessorio', rotulo: 'Acessório', id: h.acessorio, info: ac, nome: ac?.nome ?? 'Nenhum', bonus: ac?.bonus ?? '', vazio: !ac }
    ]
}

// Acha um item da mochila pelo id ou pelo nome ("baú raro", "anel de prata", "pocao")
export function acharNaMochila(texto) {
    const t = String(texto ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, '_')
    const ids = [...Object.keys(itens), ...Object.keys(MATERIAIS), ...Object.keys(BAUS), ...Object.keys(ACESSORIOS)]
    return ids.find((id) => id === t || id === `bau_${t}` || infoDoItem(id).nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '_') === t)
}
