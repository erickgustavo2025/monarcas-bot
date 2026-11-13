import { garantirMissoes, textoMissao, TIPOS } from '../../missoes.js'
import { obterUsuario } from '../../banco.js'

export default {
    nome: 'missoes',
    apelidos: ['missões', 'missao', 'diarias', 'tarefas'],
    descricao: '3 missões novas por dia, cada uma dá moedas. Completou as 3: ganha um Baú Raro',
    cooldown: 3,
    async executar(ctx) {
        obterUsuario(ctx.usuarioId, ctx.nome)
        const lista = garantirMissoes(ctx.usuarioId)
        const linhas = lista.map((m) => {
            const [emoji] = TIPOS[m.tipo]
            const barra = '🟩'.repeat(m.progresso) + '⬛'.repeat(m.alvo - m.progresso)
            return `┃ ${m.concluida ? '✅' : emoji} ${textoMissao(m)}\n┃    ${barra} ${m.progresso}/${m.alvo} · ${m.recompensa} 🪙`
        })
        const feitas = lista.filter((m) => m.concluida).length
        await ctx.responder(['╭━━━〔 🎯 *MISSÕES DE HOJE* 〕━━━⬣', ...linhas, '┃', `┃ ${feitas === 3 ? '🏅 Tudo feito! Volte amanhã.' : `🎁 Faça as 3 e ganhe um 🔵 Baú Raro (${feitas}/3)`}`, '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}
