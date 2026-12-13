// Tutorial do Ancião: 4 passos depois de criar o herói. Cada passo tem uma fala, os botões pra fazer a tarefa,
// como saber que foi cumprido (olhando o herói) e o prêmio. h.tutorial guarda o passo atual (99 = acabou).
import { mudarMoedas, darItem, bestiarioDe } from './banco.js'
import { ARMAS } from './rpg.js'

export const FIM = 99

export const PASSOS = {
    1: {
        objetivo: 'Tutorial: vá à Floresta e cace seu primeiro monstro',
        fala: 'Todo herói começa pequeno. Vá até a Floresta Sussurrante e cace alguma coisa. Um slime serve!',
        botoes: (p) => [{ id: `${p}rpg ir floresta`, texto: '🌲 Ir à Floresta' }],
        cumprido: (h) => Object.keys(bestiarioDe(h.usuario)).length > 0,
        premio: { moedas: 300 },
        parabens: 'Belo golpe! Tome 300 moedas.'
    },
    2: {
        objetivo: 'Tutorial: compre e equipe uma arma na Ferreira (vila)',
        fala: 'Com essas moedas, a Ferreira Brida te vende uma Espada de Ferro. Compre e equipe, depois volte aqui.',
        botoes: (p) => [{ id: `${p}lojarpg`, texto: '⚒️ Ferreira' }, { id: `${p}rpg`, texto: '↩️ Já equipei' }],
        cumprido: (h) => ARMAS.findIndex((a) => a[0] === h.arma) > 0,
        premio: { item: 'pocao', qtd: 2 },
        parabens: 'Agora sim parece um herói! Leve duas poções.'
    },
    3: {
        objetivo: 'Tutorial: faça a primeira missão da Floresta',
        fala: 'Os goblins roubaram as carroças da vila. Vá à Floresta e toque em Missão: é ali que a história anda.',
        botoes: (p) => [{ id: `${p}rpg ir floresta`, texto: '🌲 Ir à Floresta' }],
        cumprido: (h) => h.capitulo > 1 || h.fase > 1 || h.ciclo > 0,
        premio: { moedas: 150 },
        parabens: 'A primeira de muitas! Mais 150 moedas.'
    },
    4: {
        objetivo: 'Tutorial: veja sua jornada',
        fala: 'Por último: em Minha jornada você vê seu progresso, os fragmentos da coroa e o bestiário.',
        botoes: (p) => [{ id: `${p}rpg jornada`, texto: '📈 Minha jornada' }],
        cumprido: (h, { acao }) => acao === 'jornada',
        premio: { item: 'bau_raro', qtd: 1 },
        parabens: 'Você está pronto. Leve este baú raro, e que a coroa volte inteira!'
    }
}

export const emTutorial = (h) => h.tutorial >= 1 && h.tutorial < FIM && Boolean(PASSOS[h.tutorial])

function darPremio(h, premio) {
    if (premio.moedas) mudarMoedas(h.usuario, premio.moedas)
    if (premio.item) darItem(h.usuario, premio.item, premio.qtd ?? 1)
}

// Confere o passo atual; se foi cumprido, dá o prêmio e avança (salve o herói depois).
// Devolve { parabens, proximo (passo novo ou null se acabou) } ou null se nada mudou.
export function avancar(h, contexto = {}) {
    if (!emTutorial(h)) return null
    const passo = PASSOS[h.tutorial]
    if (!passo.cumprido(h, contexto)) return null
    darPremio(h, passo.premio)
    h.tutorial = PASSOS[h.tutorial + 1] ? h.tutorial + 1 : FIM
    return { parabens: passo.parabens, proximo: h.tutorial === FIM ? null : PASSOS[h.tutorial] }
}
