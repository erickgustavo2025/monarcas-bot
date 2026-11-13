// Modo história: "A Coroa dos Monarcas". 5 capítulos x 5 fases (a 5ª é sempre um chefe).
// Depois de zerar, começa o Novo Jogo+ (ciclo), com inimigos mais fortes e recompensas maiores.

export const PROLOGO = {
    guerreiro: 'Você empunha a espada do seu pai, último cavaleiro da Guarda Real.',
    mago: 'Você carrega o grimório que a Ordem dos Magos jurou proteger.',
    arqueiro: 'Você é a melhor arqueira das Florestas do Norte, e ninguém escapa da sua mira.',
    ladino: 'Você cresceu nas vielas da capital, onde ninguém percebe uma sombra a mais.',
    clerigo: 'Você ouviu o chamado do Templo da Aurora numa noite sem estrelas.'
}

// fase: [nome, emoji, texto]. A habilidade dos inimigos é gerada pelo tipo (normal/chefe).
export const CAPITULOS = [
    {
        titulo: 'A Coroa Partida', lugar: 'Floresta Sussurrante', bau: 'bau_raro',
        abertura: 'A Coroa dos Monarcas foi despedaçada e o reino caiu nas sombras. Cinco fragmentos se espalharam pelo mundo, e você parte em busca do primeiro.',
        fases: [
            ['Lobo Faminto', '🐺', 'Uivos cortam a névoa. Algo te seguia desde a estrada.'],
            ['Goblin Saqueador', '👺', 'Uma carroça revirada e risadas agudas entre as árvores.'],
            ['Aranha da Névoa', '🕷️', 'Teias brilham entre os galhos. Você caminhou direto pra armadilha.'],
            ['Bandido da Estrada', '🗡️', '"Passa tudo que tem, viajante!" — ele não está sozinho por muito tempo.'],
            ['Gorgath, o Rei Goblin', '👑', 'No coração da floresta, um goblin gigante usa o primeiro fragmento como coroa.']
        ],
        final: 'Gorgath cai, e o primeiro fragmento pulsa com uma luz dourada na sua mão.'
    },
    {
        titulo: 'As Minas Esquecidas', lugar: 'Minas de Cobre', bau: 'bau_raro',
        abertura: 'O fragmento aponta para as montanhas. Mineiros desapareceram nas minas abandonadas.',
        fases: [
            ['Morcego Vampiro', '🦇', 'A escuridão bate asas. Centenas delas.'],
            ['Golem de Cobre', '🗿', 'As paredes se movem. Não são paredes.'],
            ['Mineiro Amaldiçoado', '⛏️', 'Um dos mineiros perdidos... mas seus olhos brilham verde.'],
            ['Verme das Rochas', '🪱', 'O chão treme e se abre debaixo dos seus pés.'],
            ['Kryssa, Senhora das Gemas', '💎', 'Ela cristalizou os mineiros. O segundo fragmento brilha no seu cetro.']
        ],
        final: 'O cetro de Kryssa se estilhaça. Os mineiros voltam a respirar.'
    },
    {
        titulo: 'O Pântano dos Sussurros', lugar: 'Brejo de Morgrath', bau: 'bau_epico',
        abertura: 'Os dois fragmentos sussurram juntos. A voz vem de um pântano onde nem a luz entra.',
        fases: [
            ['Sapo Venenoso', '🐸', 'Ele é do tamanho de uma carroça. E está com fome.'],
            ['Bruxa do Brejo', '🧙', '"Mais um herói pro meu caldeirão..."'],
            ['Hidra Jovem', '🐍', 'Você corta uma cabeça. Nascem duas.'],
            ['Espírito Afogado', '👻', 'Um lamento sobe da água negra.'],
            ['Morgrath, a Mãe-Lodo', '🌫️', 'O próprio pântano se ergue. O terceiro fragmento é o coração dela.']
        ],
        final: 'O lodo seca e o pântano finalmente fica em silêncio.'
    },
    {
        titulo: 'A Cidadela de Gelo', lugar: 'Picos Eternos', bau: 'bau_epico',
        abertura: 'O frio corta como lâmina. No alto dos picos, uma imperatriz congelou o próprio tempo.',
        fases: [
            ['Lobo Glacial', '❄️', 'Pegadas na neve... que acabam de repente atrás de você.'],
            ['Cavaleiro Congelado', '🛡️', 'Ele guarda o portão há cem anos. E não sabe que a guerra acabou.'],
            ['Elemental de Neve', '☃️', 'A nevasca toma forma e grita.'],
            ['Wyvern Branca', '🐉', 'Uma sombra enorme cobre o sol.'],
            ['Ysolde, a Imperatriz Glacial', '👸', 'No trono de gelo, ela segura o quarto fragmento contra o peito.']
        ],
        final: 'O gelo derrete. Ysolde sorri pela primeira vez em um século antes de virar neve.'
    },
    {
        titulo: 'O Trono Sem Coroa', lugar: 'Castelo dos Monarcas', bau: 'bau_lendario',
        abertura: 'Quatro fragmentos. Falta um. Ele está com quem quebrou a coroa: o antigo rei.',
        fases: [
            ['Guarda Real Corrompido', '⚔️', 'Seus antigos irmãos de armas. Agora servem às sombras.'],
            ['Mago do Vazio', '🔮', 'Ele abre um rasgo no ar. Do outro lado, nada.'],
            ['Quimera', '🦁', 'Leão, bode e serpente. Três rugidos ao mesmo tempo.'],
            ['Sombra do Rei', '🌑', 'Ela imita cada movimento seu... um segundo antes.'],
            ['O Rei Sem Coroa', '💀', 'Ele quebrou a coroa pra viver para sempre. Hoje isso acaba.']
        ],
        final: 'A Coroa dos Monarcas se refaz nas suas mãos. O reino respira. Mas outras sombras despertam... (Novo Jogo+ liberado!)'
    }
]

export const TOTAL_FASES = CAPITULOS.length * 5

// índice 0..24 de uma posição da história
export const indiceDaFase = (capitulo, fase) => (capitulo - 1) * 5 + (fase - 1)
export const nivelRecomendado = (indice, ciclo = 0) => Math.round(1 + indice * 0.8) + ciclo * 20

// Monta o inimigo de uma fase, com força baseada no nível recomendado e no ciclo (Novo Jogo+)
export function inimigoDaFase(capitulo, fase, ciclo = 0) {
    const [nome, emoji] = CAPITULOS[capitulo - 1].fases[fase - 1]
    const indice = indiceDaFase(capitulo, fase)
    // acima do nível 20 os inimigos crescem mais devagar (senão os ciclos altos ficam impossíveis)
    const bruto = nivelRecomendado(indice, ciclo) - 1
    const n = bruto <= 20 ? bruto : 20 + (bruto - 20) * 0.75
    const chefe = fase === 5
    const forca = 1 + ciclo * 0.08
    const base = {
        hp: (80 + 19.5 * n) * forca * (chefe ? 1.5 : 1),
        atk: (12 + 2.8 * n) * forca * (chefe ? 0.92 : 1),
        def: (4 + 1.25 * n) * forca * (chefe ? 1.1 : 1)
    }
    return {
        nome: ciclo ? `${nome} +${ciclo}` : nome, emoji, chefe,
        hp: Math.round(base.hp), atk: Math.round(base.atk), def: Math.round(base.def), crit: chefe ? 0.1 : 0.06,
        habilidade: chefe
            ? { nome: 'Fúria do Chefe', emoji: '☄️', custo: 45, mult: 1.9 }
            : { nome: 'Golpe Selvagem', emoji: '💢', custo: 50, mult: 1.5 }
    }
}

export function recompensaDaFase(capitulo, fase, ciclo = 0) {
    const indice = indiceDaFase(capitulo, fase)
    const mult = (fase === 5 ? 3 : 1) * (1 + ciclo * 0.5)
    return {
        xp: Math.round((22 + 10 * indice) * mult),
        moedas: Math.round((30 + 9 * indice) * mult),
        bau: fase === 5 ? CAPITULOS[capitulo - 1].bau : (Math.random() < 0.2 ? 'bau_comum' : null)
    }
}
