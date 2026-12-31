import { topo } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

const MEDALHAS = ['🥇', '🥈', '🥉']

export default {
    nome: 'rank',
    apelidos: ['top', 'ranking'],
    descricao: 'Os 10 maiores patrimônios do bot (carteira + banco)',

    async executar(ctx) {
        const lista = topo(10)
        if (lista.length === 0) return ctx.responder('Ninguém no ranking ainda. Seja o primeiro com *!daily*!')

        const linhas = ['╭─❮ 🏆 *RANKING* ❯', '│']
        lista.forEach((u, i) => {
            linhas.push(`│ ${MEDALHAS[i] ?? `*${i + 1}º*`} ${u.nome}`)
            linhas.push(`│     Total: ${formatarMoedas(u.total)} (carteira + banco)`)
        })
        linhas.push('╰──────────────────')
        await ctx.responder(linhas.join('\n'))
    }
}
