// Um comando por "medidor": !gado, !lindo, !corno... Tudo gerado da tabela abaixo.
// O resultado é fixo pra mesma pessoa no mesmo dia (muda amanhã), pra ninguém "rerrolar" até gostar.
import { createHash } from 'node:crypto'

// [nome, emoji, título, adjetivo]
const MEDIDORES = [
    ['gado', '🐂', 'Gadômetro', 'gado'], ['lindo', '😍', 'Beleza', 'lindo(a)'], ['feio', '🦆', 'Feiúra', 'feio(a)'],
    ['inteligente', '🧠', 'Inteligência', 'inteligente'], ['burro', '🥔', 'Burrômetro', 'burro(a)'], ['sortudo', '🍀', 'Sorte', 'sortudo(a)'],
    ['azarado', '🐈‍⬛', 'Azar', 'azarado(a)'], ['corno', '🦌', 'Cornômetro', 'corno(a)'], ['bebado', '🍺', 'Bebedômetro', 'bêbado(a)'],
    ['preguicoso', '🦥', 'Preguiça', 'preguiçoso(a)'], ['fofo', '🧸', 'Fofura', 'fofo(a)'], ['hacker', '💻', 'Hacker', 'hacker'],
    ['rico', '🤑', 'Riqueza', 'rico(a)'], ['pobre', '🪙', 'Pobreza', 'pobre'], ['nerd', '🤓', 'Nerd', 'nerd'],
    ['maluco', '🤪', 'Loucura', 'maluco(a)'], ['famoso', '🌟', 'Fama', 'famoso(a)'], ['educado', '🎩', 'Educação', 'educado(a)'],
    ['romantico', '🌹', 'Romantismo', 'romântico(a)'], ['ciumento', '😒', 'Ciúmes', 'ciumento(a)'], ['mentiroso', '🤥', 'Mentiroso', 'mentiroso(a)'],
    ['fiel', '🐕', 'Fidelidade', 'fiel'], ['cringe', '😬', 'Cringe', 'cringe'], ['estiloso', '😎', 'Estilo', 'estiloso(a)'],
    ['bravo', '😡', 'Estresse', 'estressado(a)'], ['carente', '🥺', 'Carência', 'carente'], ['simpatico', '😊', 'Simpatia', 'simpático(a)'],
    ['valente', '🦁', 'Coragem', 'valente'], ['engracado', '🤡', 'Graça', 'engraçado(a)'], ['gamer', '🎮', 'Gamer', 'gamer'],
    ['pegador', '😏', 'Pegação', 'pegador(a)'], ['fitness', '💪', 'Shape', 'fitness'], ['dorminhoco', '😴', 'Sono', 'dorminhoco(a)'],
    ['fofoqueiro', '🗣️', 'Fofoca', 'fofoqueiro(a)'], ['mito', '🏆', 'Mito', 'mito'], ['atrasado', '⏰', 'Atraso', 'atrasado(a)']
]

const hoje = () => new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
export const porcentagem = (usuarioId, medidor) =>
    createHash('sha256').update(`${usuarioId}|${medidor}|${hoje()}`).digest()[0] % 101

const barra = (pct) => '🟩'.repeat(Math.round(pct / 10)) + '⬜'.repeat(10 - Math.round(pct / 10))
const comentario = (pct) => pct >= 90 ? '🔥 Nível máximo!' : pct >= 70 ? '👏 Bem alto!' : pct >= 40 ? '🙂 Na média.' : pct >= 15 ? '😅 Baixinho...' : '💤 Quase zero.'

export const medidores = MEDIDORES.map(([nome, emoji, titulo, adjetivo]) => ({
    nome,
    descricao: `${emoji} Mede o quanto você (ou quem marcar) é ${adjetivo}. Muda a cada dia`,
    uso: `${nome} [@pessoa]`,
    cooldown: 4,
    async executar(ctx) {
        const [alvo] = ctx.ehGrupo ? await ctx.alvos() : []
        const id = alvo?.usuarioId ?? ctx.usuarioId
        const pct = porcentagem(id, nome)
        const quem = alvo ? ctx.textoMencao(alvo.jid) : `*${ctx.nome}*`
        await ctx.responder({
            text: `${emoji} *${titulo.toUpperCase()}*\n${quem} é *${pct}%* ${adjetivo}\n\n${barra(pct)}\n${comentario(pct)}`,
            mentions: alvo ? [alvo.jid] : []
        })
    }
}))

// !top gado -> os 5 do grupo com maior porcentagem hoje
const comandoTop = {
    nome: 'topgp',
    apelidos: ['rankgp', 'topmembros'],
    descricao: 'Ranking de brincadeira do grupo: quem mais tem determinada característica hoje',
    uso: 'topgp gado',
    soGrupo: true,
    cooldown: 10,
    async executar(ctx) {
        const nome = ctx.args[0]?.toLowerCase()
        const m = MEDIDORES.find((x) => x[0] === nome)
        if (!m) return ctx.responder(`🏅 Qual característica? Ex: *${ctx.config.prefixo}topgp gado*\n\nDisponíveis: ${MEDIDORES.map((x) => x[0]).join(', ')}`)
        const membros = await ctx.membros()
        const ranking = membros.map((p) => ({ jid: p.id, pct: porcentagem(p.lid ?? p.id, nome) })).sort((a, b) => b.pct - a.pct).slice(0, 5)
        const medalhas = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣']
        await ctx.responder({
            text: `${m[1]} *TOP 5 ${m[2].toUpperCase()}* (hoje)\n\n${ranking.map((r, i) => `${medalhas[i]} ${ctx.textoMencao(r.jid)} — ${r.pct}%`).join('\n')}`,
            mentions: ranking.map((r) => r.jid)
        })
    }
}

export default comandoTop
export const extras = medidores
