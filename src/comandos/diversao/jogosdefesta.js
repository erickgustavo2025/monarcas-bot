// verdade, desafio, eununca, charada... conteúdo em listas
import { escolher } from '../../util.js'

const VERDADES = [
    'Qual foi a maior mentira que você já contou?', 'Qual seu maior medo?', 'Quem do grupo você acha mais bonito(a)?',
    'Qual a coisa mais vergonhosa que já te aconteceu?', 'Já fingiu estar doente pra faltar em algum lugar?', 'Qual foi o último lugar em que você chorou?',
    'Qual seu maior arrependimento?', 'Já deu mancada com algum amigo e nunca contou?', 'Qual foi sua pior nota na escola?',
    'Qual apelido você mais odeia?', 'Você já stalkeou alguém? Quem?', 'O que você faria com 1 milhão agora?',
    'Qual é o seu talento mais inútil?', 'Já gostou de alguém que era do grupo?', 'Qual seu guilty pleasure (gosto que dá vergonha)?'
]
const DESAFIOS = [
    'Manda um áudio cantando o refrão de uma música.', 'Muda seu nome no grupo pra "Calango Voador" por 10 minutos.', 'Manda uma selfie fazendo careta.',
    'Escreve uma mensagem de elogio pra última pessoa que falou.', 'Fala só em rimas pelas próximas 5 mensagens.', 'Manda um áudio imitando um animal.',
    'Conta uma piada. Se ninguém rir, paga mico!', 'Manda a 5ª foto da sua galeria (sem escolher).', 'Escreve sua mensagem de trás pra frente.',
    'Dá um apelido carinhoso pra 3 pessoas do grupo.', 'Fica 10 minutos sem usar a letra "a" ao escrever.', 'Manda um áudio dizendo um trava-língua.'
]
const NUNCA = [
    'Eu nunca colei em uma prova.', 'Eu nunca dormi em sala de aula.', 'Eu nunca mandei mensagem pra pessoa errada.',
    'Eu nunca comi comida que caiu no chão.', 'Eu nunca li as mensagens e fingi que não vi.', 'Eu nunca me perdi num lugar que eu conhecia.',
    'Eu nunca cantei no chuveiro.', 'Eu nunca me atrasei de propósito.', 'Eu nunca stalkeei ex no Instagram.', 'Eu nunca falei "tô chegando" ainda em casa.'
]
const CHARADAS = [
    ['O que é, o que é? Quanto mais se tira, maior fica.', 'O buraco.'],
    ['O que é, o que é? Anda com os pés na cabeça.', 'O piolho.'],
    ['O que é, o que é? Tem cidades sem casas, rios sem água e florestas sem árvores.', 'O mapa.'],
    ['O que é, o que é? Quanto mais seca, mais molhada fica.', 'A toalha.'],
    ['O que é, o que é? Tem asa mas não voa, tem bico mas não bica.', 'O bule.'],
    ['O que é, o que é? Vive no chão, mas não é bicho; sobe no ar, mas não é pássaro.', 'A poeira.'],
    ['O que é, o que é? Passa diante do sol e não faz sombra.', 'O vento.'],
    ['O que é, o que é? Tem dentes mas não morde.', 'O alho (e o pente).'],
    ['O que é, o que é? Tem pescoço mas não tem cabeça.', 'A garrafa.'],
    ['O que é, o que é? Sempre vem, mas nunca chega.', 'O amanhã.']
]
const TRAVA = [
    'O rato roeu a roupa do rei de Roma.', 'Três pratos de trigo para três tigres tristes.', 'O doce perguntou pro doce qual é o doce mais doce.',
    'A aranha arranha a rã. A rã arranha a aranha.', 'Num ninho de mafagafos há sete mafagafinhos.', 'Pedro Paulo Pereira Pinto, pobre pintor português, pinta portas por Portugal.'
]
const ultimaCharada = new Map() // chat -> resposta

const DESCRICOES = { verdade: 'Sorteia uma pergunta de verdade', desafio: 'Sorteia um desafio', eununca: 'Sorteia um "eu nunca"', travalingua: 'Manda um trava-língua' }

const lista = (nome, apelidos, emoji, titulo, itens) => ({
    nome, apelidos, descricao: `${emoji} ${DESCRICOES[nome] ?? titulo}`,
    async executar(ctx) { await ctx.responder(`${emoji} *${titulo.toUpperCase()}*\n\n${escolher(itens)}`) }
})

const charada = {
    nome: 'charada', apelidos: ['adivinha'], descricao: '🧩 Manda uma charada. Use !resposta pra ver a resposta',
    async executar(ctx) {
        const [pergunta, resposta] = escolher(CHARADAS)
        ultimaCharada.set(ctx.jid, resposta)
        await ctx.responder(`🧩 *CHARADA*\n\n${pergunta}\n\n_Digite *${ctx.config.prefixo}resposta* pra ver a resposta._`)
    }
}
const resposta = {
    nome: 'resposta', apelidos: ['gabarito'], descricao: '🧩 Mostra a resposta da última charada',
    async executar(ctx) {
        const r = ultimaCharada.get(ctx.jid)
        await ctx.responder(r ? `🧩 *Resposta:* ${r}` : `🧩 Peça uma charada antes: *${ctx.config.prefixo}charada*`)
        ultimaCharada.delete(ctx.jid)
    }
}

export default lista('verdade', ['truth', 'vdd'], '🤫', 'Verdade', VERDADES)
export const extras = [
    lista('desafio', ['dare'], '😈', 'Desafio', DESAFIOS),
    lista('eununca', ['nunca'], '🙈', 'Eu nunca', NUNCA),
    lista('travalingua', ['trava'], '👅', 'Trava-língua', TRAVA),
    charada, resposta
]
