import { obterUsuario, mudarMoedas } from '../../banco.js'
import { embaralhar, escolher, formatarMoedas } from '../../util.js'
import { jogoAtivo, ocupar, liberar } from '../../jogoAtivo.js'

const PERGUNTAS = [
    ['Qual é a capital da Austrália?', 'Canberra', ['Sydney', 'Melbourne', 'Perth']],
    ['Qual é o maior planeta do Sistema Solar?', 'Júpiter', ['Saturno', 'Netuno', 'Terra']],
    ['Quem pintou a Mona Lisa?', 'Leonardo da Vinci', ['Michelangelo', 'Picasso', 'Van Gogh']],
    ['Quantos estados tem o Brasil (sem contar o Distrito Federal)?', '26', ['24', '27', '25']],
    ['Qual é o símbolo químico do ouro?', 'Au', ['Ag', 'Or', 'Go']],
    ['Em que ano o Brasil foi descoberto pelos portugueses?', '1500', ['1492', '1822', '1555']],
    ['Qual é o maior oceano do mundo?', 'Pacífico', ['Atlântico', 'Índico', 'Ártico']],
    ['Quantos jogadores de cada time ficam em campo no futebol?', '11', ['10', '12', '9']],
    ['Qual é o rio mais extenso do Brasil?', 'Amazonas', ['São Francisco', 'Paraná', 'Tocantins']],
    ['Quem escreveu "Dom Casmurro"?', 'Machado de Assis', ['José de Alencar', 'Monteiro Lobato', 'Graciliano Ramos']],
    ['Quantos lados tem um hexágono?', '6', ['5', '7', '8']],
    ['Qual planeta é conhecido como "Planeta Vermelho"?', 'Marte', ['Vênus', 'Mercúrio', 'Júpiter']],
    ['Qual é a capital do Canadá?', 'Ottawa', ['Toronto', 'Vancouver', 'Montreal']],
    ['Qual país tem o formato de uma bota?', 'Itália', ['Grécia', 'Espanha', 'Chile']],
    ['A fórmula H₂O representa o quê?', 'Água', ['Oxigênio', 'Hidrogênio', 'Sal']],
    ['Quantos segundos tem uma hora?', '3600', ['360', '6000', '1200']],
    ['Qual é a moeda do Japão?', 'Iene', ['Won', 'Yuan', 'Rupia']],
    ['Quem foi o primeiro homem a pisar na Lua?', 'Neil Armstrong', ['Buzz Aldrin', 'Yuri Gagarin', 'Alan Shepard']],
    ['Qual é o animal terrestre mais rápido do mundo?', 'Guepardo', ['Leão', 'Cavalo', 'Antílope']],
    ['Qual é o maior deserto quente do mundo?', 'Saara', ['Gobi', 'Atacama', 'Kalahari']],
    ['Qual é o osso mais longo do corpo humano?', 'Fêmur', ['Tíbia', 'Úmero', 'Rádio']],
    ['Quem formulou a lei da gravitação universal?', 'Isaac Newton', ['Albert Einstein', 'Galileu', 'Nikola Tesla']],
    ['Quantas cores tem o arco-íris?', '7', ['5', '6', '8']],
    ['Qual é a capital da Argentina?', 'Buenos Aires', ['Montevidéu', 'Santiago', 'Lima']],
    ['Qual é o maior mamífero do mundo?', 'Baleia-azul', ['Elefante-africano', 'Tubarão-baleia', 'Girafa']],
    ['Em qual continente fica o Egito?', 'África', ['Ásia', 'Europa', 'Oceania']],
    ['Quantas Copas do Mundo masculinas o Brasil conquistou?', '5', ['4', '6', '3']],
    ['Qual gás as plantas absorvem na fotossíntese?', 'Gás carbônico', ['Oxigênio', 'Nitrogênio', 'Hélio']],
    ['Qual é a raiz quadrada de 144?', '12', ['14', '11', '16']],
    ['Qual é a língua mais falada do mundo como língua nativa?', 'Mandarim', ['Inglês', 'Espanhol', 'Hindi']],
    ['Quem pintou "A Noite Estrelada"?', 'Van Gogh', ['Monet', 'Dalí', 'Rembrandt']],
    ['Qual é a capital de Portugal?', 'Lisboa', ['Porto', 'Coimbra', 'Faro']],
    ['Quantos planetas tem o Sistema Solar?', '8', ['9', '7', '10']],
    ['Qual instrumento musical tem 88 teclas?', 'Piano', ['Órgão', 'Acordeão', 'Violino']],
    ['Qual é o elemento químico mais abundante do universo?', 'Hidrogênio', ['Oxigênio', 'Carbono', 'Hélio']],
    ['Em que país fica a Torre Eiffel?', 'França', ['Itália', 'Bélgica', 'Inglaterra']],
    ['Quem foi o primeiro presidente do Brasil?', 'Deodoro da Fonseca', ['Getúlio Vargas', 'Floriano Peixoto', 'Dom Pedro II']],
    ['Qual é o maior país do mundo em área?', 'Rússia', ['Canadá', 'China', 'Estados Unidos']],
    ['Qual é o menor país do mundo?', 'Vaticano', ['Mônaco', 'Malta', 'San Marino']]
]
const LETRAS = ['A', 'B', 'C', 'D']
const RECOMPENSA = 100
const TEMPO = 30_000

const rodadas = new Map() // jid -> { correta, resposta, timer, tentou:Set }

export default {
    nome: 'quiz',
    apelidos: ['pergunta', 'trivia'],
    descricao: `Pergunta de conhecimentos gerais. Responde com A, B, C ou D em até 30s: o primeiro a acertar ganha ${RECOMPENSA} moedas`,

    async executar(ctx) {
        if (rodadas.has(ctx.jid)) return ctx.responder('❓ Já tem uma pergunta rolando! Responde com A, B, C ou D.')
        const outro = jogoAtivo(ctx.jid)
        if (outro) return ctx.responder(`🎮 Já tem uma partida de *${outro}* rolando nesse grupo. Termine ela primeiro.`)

        const [pergunta, certa, erradas] = escolher(PERGUNTAS)
        const opcoes = embaralhar([certa, ...erradas])
        const indice = opcoes.indexOf(certa)

        const timer = setTimeout(() => {
            if (rodadas.get(ctx.jid)?.correta !== indice) return
            rodadas.delete(ctx.jid); liberar(ctx.jid, 'quiz')
            ctx.enviar(`⏰ *Acabou o tempo!* A resposta era *${LETRAS[indice]}) ${certa}*.`).catch(() => {})
        }, TEMPO)
        rodadas.set(ctx.jid, { correta: indice, resposta: certa, timer, tentou: new Set() })
        ocupar(ctx.jid, 'quiz')

        // botões A–D: tocar manda a letra, igual a digitar
        await ctx.responderComBotoes(`❓ *QUIZ!* (30s)\n\n${pergunta}\n\n${opcoes.map((o, i) => `*${LETRAS[i]})* ${o}`).join('\n')}\n\n_Manda só a letra (ou toca no botão). Cada um tem uma tentativa._`,
            opcoes.map((o, i) => ({ id: LETRAS[i], texto: `${LETRAS[i]}) ${o}` })))
    },

    async escutar(ctx) {
        const r = rodadas.get(ctx.jid)
        if (!r || !/^[a-dA-D]$/.test(ctx.texto)) return false
        if (r.tentou.has(ctx.usuarioId)) return false
        r.tentou.add(ctx.usuarioId)

        if (ctx.texto.toUpperCase() !== LETRAS[r.correta]) { await ctx.reagir('❌'); return true }

        clearTimeout(r.timer)
        rodadas.delete(ctx.jid); liberar(ctx.jid, 'quiz')
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        mudarMoedas(ctx.usuarioId, RECOMPENSA)
        await ctx.responderComBotoes(`✅ *${ctx.nome} acertou!* A resposta era *${LETRAS[r.correta]}) ${r.resposta}*\n+${formatarMoedas(RECOMPENSA)} · Saldo: ${formatarMoedas(u.moedas + RECOMPENSA)}`, [{ id: `${ctx.config.prefixo}quiz`, texto: '❓ Outra pergunta' }])
        return true
    }
}
