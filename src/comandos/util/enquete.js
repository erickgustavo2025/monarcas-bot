import { randomBytes } from 'node:crypto'
import { lerDuracao } from './lembrar.js'
import { criarEnquete, buscarEnquete, ultimaEnqueteDoChat } from '../../banco.js'
import { formatarResultado, encerrar } from '../../enquetes.js'
import { contextInfoDe } from '../../mensagem.js'
import { formatarTempo } from '../../util.js'

const MAX_OPCOES = 12 // limite do WhatsApp
const MAX_PERGUNTA = 250
const MAX_OPCAO = 100
const PRAZO_MIN = 60_000
const PRAZO_MAX = 7 * 86_400_000

// "[tempo] [-multi] pergunta | a | b | c" (só a pergunta vira Sim/Não)
export function lerEnquete(texto) {
    let multi = false
    let duracao = null
    let resto = texto.trim()
    // tempo e -multi podem vir no começo, em qualquer ordem
    for (;;) {
        const m = resto.match(/^(\S+)\s*/)
        if (!m) break
        if (/^-(multi|varias|várias)$/i.test(m[1])) multi = true
        else if (duracao === null && !Number.isNaN(lerDuracao(m[1]))) duracao = lerDuracao(m[1])
        else break
        resto = resto.slice(m[0].length)
    }
    if (duracao !== null && duracao < PRAZO_MIN) return { erro: 'o prazo mínimo é 1 minuto' }
    if (duracao !== null && duracao > PRAZO_MAX) return { erro: 'o prazo máximo é 7 dias' }
    const [pergunta, ...opcoes] = resto.split('|').map((p) => p.trim()).filter(Boolean)
    if (!pergunta) return { erro: 'faltou a pergunta' }
    if (pergunta.length > MAX_PERGUNTA) return { erro: `pergunta grande demais (máx. ${MAX_PERGUNTA} caracteres)` }
    const valores = opcoes.length ? opcoes : ['👍 Sim', '👎 Não']
    if (valores.length < 2) return { erro: 'precisa de pelo menos 2 opções' }
    if (valores.length > MAX_OPCOES) return { erro: `no máximo ${MAX_OPCOES} opções` }
    if (valores.some((v) => v.length > MAX_OPCAO)) return { erro: `cada opção pode ter até ${MAX_OPCAO} caracteres` }
    if (new Set(valores.map((v) => v.toLowerCase())).size !== valores.length) return { erro: 'tem opção repetida' }
    return { pergunta, valores, multi, duracao }
}

// A enquete em questão: a que a pessoa respondeu (citou) ou, se não citou, a mais recente do chat
function acharEnquete(ctx) {
    const citada = contextInfoDe(ctx.m.message)?.stanzaId
    if (citada) {
        const e = buscarEnquete(citada)
        if (e) return e.jid === ctx.jid ? e : undefined
    }
    return ultimaEnqueteDoChat(ctx.jid)
}

export default {
    nome: 'enquete',
    apelidos: ['votacao', 'poll', 'votar'],
    descricao: 'Cria uma enquete do WhatsApp. Opções separadas por | (sem opções vira Sim/Não). Com um tempo (30m, 2h, 1d) o bot conta os votos e posta o resultado quando acabar. -multi deixa votar em várias',
    uso: 'enquete 1h Qual pizza? | Calabresa | Mussarela | Portuguesa',

    async executar(ctx) {
        const p = ctx.config.prefixo
        const e = lerEnquete(ctx.texto.replace(/^\S+\s*/, ''))
        if (e.erro) return ctx.responder(`📊 ${e.erro[0].toUpperCase()}${e.erro.slice(1)}.\nUse: *${p}enquete 1h Qual pizza? | Calabresa | Mussarela*\n_O tempo (30m, 2h, 1d) é opcional; só a pergunta vira Sim/Não; *-multi* deixa votar em várias._`)

        const segredo = randomBytes(32)
        const enviada = await ctx.enviar({ poll: { name: e.pergunta, values: e.valores, selectableCount: e.multi ? 0 : 1, messageSecret: segredo } })
        const id = enviada?.key?.id
        if (!id) return
        criarEnquete({ id, jid: ctx.jid, criador: ctx.usuarioId, segredo: segredo.toString('base64'), pergunta: e.pergunta, opcoes: e.valores, multi: e.multi, fim: e.duracao ? Date.now() + e.duracao : null })
        const aviso = e.duracao
            ? `⏳ Vale por *${formatarTempo(Math.round(e.duracao / 1000))}*. Quando acabar eu conto os votos e posto o resultado.\n_Parcial: ${p}resultado · encerrar agora: ${p}encerrar_`
            : `_Quer o placar? ${p}resultado (responda a enquete pra escolher qual)_`
        await ctx.enviar(aviso, { quoted: enviada })
    }
}

const resultado = {
    nome: 'resultado',
    apelidos: ['votos', 'parcial', 'placar'],
    descricao: 'Mostra o placar da enquete (responda a enquete, ou vale a mais recente do chat)',
    uso: 'resultado',

    async executar(ctx) {
        const e = acharEnquete(ctx)
        if (!e) return ctx.responder(`📊 Não tem enquete minha por aqui. Crie uma com *${ctx.config.prefixo}enquete*.`)
        await ctx.responder(formatarResultado(e, { final: Boolean(e.encerrada) }))
    }
}

const comandoEncerrar = {
    nome: 'encerrar',
    apelidos: ['fecharenquete', 'fimdaenquete'],
    descricao: 'Encerra a enquete agora e posta o resultado (quem criou ou admin). Responda a enquete pra escolher qual',
    uso: 'encerrar',

    async executar(ctx) {
        const e = acharEnquete(ctx)
        if (!e) return ctx.responder('📊 Não achei nenhuma enquete minha por aqui.')
        if (e.encerrada) return ctx.responder('📊 Essa enquete já foi encerrada. Use o comando de resultado para ver o placar.')
        if (e.criador !== ctx.usuarioId && !(await ctx.souAdmin())) return ctx.responder('🚫 Só quem criou a enquete (ou um admin) pode encerrar.')
        const estado = await encerrar(ctx.sock, e)
        if (estado !== 'enviado' && estado !== 'concluido') return ctx.responder('📊 Enquete encerrada. O resultado não pôde ser enviado agora.')
    }
}

export const extras = [resultado, comandoEncerrar]
