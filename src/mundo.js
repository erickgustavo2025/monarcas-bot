// O mapa do RPG: a vila (segura) e as 5 regiões da história, uma por capítulo. Cada região tem os seus monstros
// pra caçar, um NPC e abre quando o chefe da anterior cai. Os cenários e retratos ficam em src/sprites (lugares/,
// npcs/); sem o arquivo, o cartão mostra um escudo com "?".
import { MONSTROS, montarMonstro, motivoSemRenascer, nivelParaRenascer, RENASCER_MAX } from './rpg.js'
import { semanaAtual } from './torre.js'
import { CAPITULOS, inimigoDaFase, nivelRecomendado, indiceDaFase } from './historia.js'

// npc: { nome, emoji, retrato, falas }. Na vila são vários (cada serviço tem o seu).
export const LUGARES = [
    {
        id: 'vila', nome: 'Vila dos Monarcas', emoji: '🏘️', capitulo: 0, cenario: 'lugares/vila', cor: '#7e5109',
        descricao: 'O último lugar seguro do reino. Aqui você se cura, compra equipamento e enfrenta outros heróis na arena.',
        npc: {
            nome: 'Ancião Tobias', emoji: '🧓', retrato: 'npcs/anciao', falas: [
                'Cinco fragmentos, cinco terras. A coroa só volta inteira nas mãos de quem atravessar todas.',
                'Descanse quando precisar. Um herói morto não salva reino nenhum.',
                'A Ferreira Brida faz milagres com aço. Passe lá antes de cada região nova.',
                'Dizem que quem derrota cada tipo de monstro ao menos uma vez entende o mundo de verdade.'
            ]
        },
        servicos: {
            curandeira: { nome: 'Curandeira Lis', emoji: '👩‍⚕️', retrato: 'npcs/curandeira' },
            ferreira: { nome: 'Ferreira Brida', emoji: '👩‍🏭', retrato: 'npcs/ferreira' },
            mercador: { nome: 'Mercador Zeca', emoji: '🧔', retrato: 'npcs/mercador' }
        }
    },
    {
        id: 'floresta', nome: 'Floresta Sussurrante', emoji: '🌲', capitulo: 1, cenario: 'lugares/floresta', cor: '#1e8449',
        descricao: 'Árvores tão antigas que sussurram. Goblins e lobos rondam as trilhas.',
        monstros: ['Slime', 'Rato Gigante', 'Goblin', 'Lobo Sombrio'],
        npc: {
            nome: 'Caçadora Ayla', emoji: '🏹', retrato: 'npcs/cacadora', falas: [
                'Os slimes são lentos, mas não fique parado perto deles.',
                'O rei goblin se esconde no coração da floresta. Siga as carroças reviradas.',
                'Lobos caçam em bando. Se ouvir um uivo, já são três.'
            ]
        }
    },
    {
        id: 'minas', nome: 'Minas de Cobre', emoji: '⛏️', capitulo: 2, cenario: 'lugares/minas', cor: '#a04000',
        descricao: 'Túneis abandonados onde os mineiros sumiram. O cobre brilha, os ossos também.',
        monstros: ['Goblin', 'Lobo Sombrio', 'Esqueleto', 'Orc'],
        npc: {
            nome: 'Anão Borin', emoji: '🧔‍♂️', retrato: 'npcs/anao', falas: [
                'Meus companheiros viraram cristal. Kryssa vai pagar por isso.',
                'Esqueletos não sentem dor, mas quebram fácil com golpe forte.',
                'Leve luz. Aqui embaixo, quem enxerga primeiro vive.'
            ]
        }
    },
    {
        id: 'brejo', nome: 'Brejo de Morgrath', emoji: '🐸', capitulo: 3, cenario: 'lugares/brejo', cor: '#4a6b2a',
        descricao: 'Um pântano onde nem a luz entra. Trolls dormem na lama e vampiros caçam à noite.',
        monstros: ['Esqueleto', 'Orc', 'Troll', 'Vampiro'],
        npc: {
            nome: 'Bruxa Ondina', emoji: '🧙‍♀️', retrato: 'npcs/bruxa', falas: [
                'Os sussurros do brejo mentem. Não siga nenhuma voz que diga seu nome.',
                'Trolls se regeneram. Termine a luta rápido.',
                'Morgrath já foi um rei. Agora é só fome.'
            ]
        }
    },
    {
        id: 'picos', nome: 'Picos Eternos', emoji: '🏔️', capitulo: 4, cenario: 'lugares/picos', cor: '#2e86c1',
        descricao: 'Montanhas de gelo que nunca derretem. Golens de pedra guardam a Cidadela.',
        monstros: ['Orc', 'Troll', 'Golem de Pedra'],
        npc: {
            nome: 'Monge Kael', emoji: '🧘', retrato: 'npcs/monge', falas: [
                'O frio testa o corpo. A Cidadela testa a alma.',
                'Golens são lentos. Defenda, espere, golpeie.',
                'Daqui de cima dá pra ver o Castelo. Falta pouco, herói.'
            ]
        }
    },
    {
        id: 'castelo', nome: 'Castelo dos Monarcas', emoji: '🏰', capitulo: 5, cenario: 'lugares/castelo', cor: '#5b2c6f',
        descricao: 'O trono vazio espera a coroa. Dragões dormem nas torres e a Hidra guarda o salão.',
        monstros: ['Vampiro', 'Golem de Pedra', 'Dragão'],
        npc: {
            nome: 'Espectro do Rei', emoji: '👻', retrato: 'npcs/espectro', falas: [
                'Eu usei essa coroa um dia. Ela não pesa na cabeça, pesa na alma.',
                'O último fragmento está com quem sentou no meu trono. Tire-o de lá.',
                'Se você chegou até aqui, o reino já tem esperança.'
            ]
        }
    }
]
export const LUGAR = Object.fromEntries(LUGARES.map((l) => [l.id, l]))

// Aceita o id, o nome ou parte do nome, sem acento ("floresta", "Picos Eternos", "castelo")
const semAcento = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
export function acharLugar(texto) {
    const t = semAcento(texto)
    if (!t) return null
    return LUGARES.find((l) => l.id === t || semAcento(l.nome) === t) ?? LUGARES.find((l) => semAcento(l.nome).includes(t)) ?? null
}

export const lugarDoCapitulo = (capitulo) => LUGARES.find((l) => l.capitulo === capitulo)

// Até qual capítulo o herói já chegou (no Novo Jogo+ está tudo aberto)
const capituloAlcancado = (h) => (h.ciclo > 0 ? CAPITULOS.length : h.capitulo)
export const estaAberto = (h, lugar) => lugar.capitulo <= capituloAlcancado(h)
export const lugaresAbertos = (h) => LUGARES.filter((l) => estaAberto(h, l))

// O que falta pra abrir um lugar trancado
export function requisito(lugar) {
    const anterior = lugarDoCapitulo(lugar.capitulo - 1)
    const chefe = CAPITULOS[lugar.capitulo - 2]?.fases[4]
    return anterior && chefe ? `Derrote *${chefe[0]}* em ${anterior.nome}` : ''
}

// Onde o herói está agora (se o lugar salvo sumiu ou trancou, volta pra vila)
export function lugarDoHeroi(h) {
    const l = LUGAR[h.local]
    return l && estaAberto(h, l) ? l : LUGAR.vila
}

// Nível sugerido pra caçar numa região: o da primeira fase do capítulo dela
export const nivelDoLugar = (lugar) => (lugar.capitulo ? nivelRecomendado(indiceDaFase(lugar.capitulo, 1)) : 1)

// Monstro pra caçar na região. Os da região vão do mais fraco ao mais forte; sai o mais forte que combina com o nível
// (do herói ou da região, o maior), às vezes um acima ou um abaixo. Cada monstro da lista geral combina com o nível
// 1 + 2 × a posição dele (Slime 1, Rato 3, Goblin 5...), igual ao !batalhar.
const nivelDoMonstro = (nome) => 1 + 2 * MONSTROS.findIndex((m) => m[0] === nome)
// Até que nível os monstros de uma região crescem: 8 acima de onde a próxima região começa; a última não tem teto
export function tetoDoLugar(lugar) {
    const i = LUGARES.indexOf(lugar)
    const proxima = LUGARES.slice(i + 1).find((l) => l.monstros?.length)
    return proxima ? nivelDoLugar(proxima) + 8 : Infinity
}
export function monstroDoLugar(lugar, nivel, rnd = Math.random) {
    const nomes = lugar.monstros ?? []
    if (!nomes.length) return null
    const alvo = Math.max(nivel, nivelDoLugar(lugar))
    let i = Math.max(0, nomes.findLastIndex((n) => nivelDoMonstro(n) <= alvo))
    const topo = i
    if (rnd() < 0.3) i++
    if (rnd() < 0.25) i--
    i = Math.max(0, Math.min(nomes.length - 1, i))
    const base = MONSTROS.find((m) => m[0] === nomes[i])
    // Um acima ou abaixo do mais forte que combina: o nível dele sobe ou desce 2 junto
    return montarMonstro(base, alvo + 2 * (i - topo), { teto: tetoDoLugar(lugar) })
}

// Próximo passo da história: { texto, lugar, feitas, total } (feitas/total = fases do capítulo atual)
export function proximoObjetivo(h) {
    const cap = CAPITULOS[h.capitulo - 1]
    const lugar = lugarDoCapitulo(h.capitulo)
    const inimigo = inimigoDaFase(h.capitulo, h.fase, h.ciclo)
    const prefixo = h.ciclo ? `🔥 Novo Jogo+ ${h.ciclo} · ` : ''
    const texto = h.fase === 5
        ? `${prefixo}👑 Derrote *${inimigo.nome}* em ${lugar.nome}`
        : `${prefixo}📜 Capítulo ${h.capitulo} (${cap.titulo}): missão ${h.fase}/5 em ${lugar.nome}`
    // Quem já pode renascer vê isso primeiro (senão ia ficar no Novo Jogo+ sem saber que existe)
    if (h.ciclo && h.usuario && !motivoSemRenascer(h)) return { texto: '✨ O altar do Salão dos Heróis te chama: você pode *renascer*!', lugar: LUGAR.vila, feitas: h.fase - 1, total: 5 }
    // Depois de zerar, o fim de jogo vem na frente: a torre da semana e quando dá pra renascer
    if (h.ciclo && h.usuario) {
        const andar = h.torre_semana === semanaAtual() ? h.torre_andar : 1
        const renascer = (h.renascimentos ?? 0) < RENASCER_MAX ? ` · ✨ renascer no nível ${nivelParaRenascer(h)}` : ''
        return { texto: `🗼 Torre: andar ${andar} (recorde ${h.torre_recorde ?? 0})${renascer}`, lugar: LUGAR.castelo, feitas: h.fase - 1, total: 5 }
    }
    return { texto, lugar, feitas: h.fase - 1, total: 5 }
}
