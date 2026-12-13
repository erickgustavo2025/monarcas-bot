// !piada, !fato, !conselho e !cantada
import { escolher } from '../../util.js'

const PIADAS = [
    'Por que o livro de matemática ficou triste? Porque tinha muitos problemas.',
    'O que o pato falou pra pata? Vem quá!',
    'Qual é o cúmulo da paciência? Esperar sentado numa cadeira de rodas e ainda ficar com o pé no freio.',
    'Por que o computador foi ao médico? Porque estava com um vírus.',
    'O que é um pontinho verde no canto da sala? Uma ervilha de castigo.',
    'Qual é o animal mais antigo? A zebra, porque é em preto e branco.',
    'Por que o jacaré tirou o jacarezinho da escola? Porque ele réptil de ano.',
    'O que a Lua disse pro Sol? Cara, tu é muito brilhante!',
    'Por que o fantasma não mente? Porque dá pra ver através dele.',
    'O que o tomate foi fazer no banco? Tirar extrato.'
]
const FATOS = [
    'Os polvos têm três corações e sangue azul. 🐙',
    'O mel nunca estraga: já acharam mel comestível em tumbas egípcias de 3 mil anos. 🍯',
    'Uma nuvem média pode pesar mais de 400 toneladas. ☁️',
    'As bananas são levemente radioativas por causa do potássio. 🍌',
    'O coração do camarão fica na cabeça. 🦐',
    'Os humanos compartilham cerca de 60% do DNA com as bananas. 🧬',
    'Vênus gira ao contrário: lá o Sol nasce no oeste. 🪐',
    'Formigas não têm pulmões: respiram por pequenos furos no corpo. 🐜',
    'O Brasil tem a maior biodiversidade do planeta. 🇧🇷',
    'Um dia em Vênus dura mais que um ano em Vênus. ⏳'
]
const CONSELHOS = [
    'Bebe água. Sério, agora. 💧',
    'Respira fundo três vezes antes de responder aquela mensagem. 🌬️',
    'Faz o simples primeiro; o perfeito vem depois. 🛠️',
    'Dorme bem: metade dos problemas some de manhã. 😴',
    'Quem planta gentileza colhe amigos. 🌱',
    'Não compare o seu capítulo 1 com o capítulo 20 de ninguém. 📖',
    'Anota a ideia agora, a memória não é de confiança. 📝'
]
const CANTADAS = [
    'Você não é o Google, mas tem tudo o que eu procuro. 🔍',
    'Se beleza fosse crime, você pegava prisão perpétua. 🚔',
    'Seu nome é Wi-Fi? Porque eu tô sentindo uma conexão. 📶',
    'Você tem um mapa? Me perdi no seu sorriso. 🗺️',
    'Se você fosse um bot, eu rodava seu código a vida toda. 🤖',
    'Acredita em amor à primeira vista, ou eu passo de novo? 😏'
]

const DESCRICOES = { piada: 'Conta uma piada', fato: 'Conta uma curiosidade (você sabia?)', conselho: 'Dá um conselho', cantada: 'Manda uma cantada' }

function tabela(nome, apelidos, emoji, titulo, lista) {
    return {
        nome, apelidos, descricao: `${emoji} ${DESCRICOES[nome] ?? titulo}`,
        async executar(ctx) { await ctx.responder(`${emoji} *${titulo}*\n\n${escolher(lista)}`) }
    }
}

const todos = [
    tabela('piada', ['joke'], '😂', 'Piada', PIADAS),
    tabela('fato', ['curiosidade'], '🧠', 'Você sabia?', FATOS),
    tabela('conselho', ['dica'], '💡', 'Conselho do dia', CONSELHOS),
    tabela('cantada', ['paquera'], '😘', 'Cantada', CANTADAS)
]
export default todos[0]
export const extras = todos.slice(1)
