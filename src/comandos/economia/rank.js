import { topo } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

const MEDALHAS = ['🥇', '🥈', '🥉']

export default {
    nome: 'rank',
    apelidos: ['top', 'ranking'],
    descricao: 'Os 10 mais ricos do bot',
    cooldown: 5,

    async executar(ctx) {
        const lista = topo(10)
        if (lista.length === 0) return ctx.responder('Ninguém no ranking ainda. Seja o primeiro com *!daily*!')

        const linhas = ['╭─❮ 🏆 *RANKING* ❯', '│']
        lista.forEach((u, i) => {
            linhas.push(`│ ${MEDALHAS[i] ?? `*${i + 1}º*`} ${u.nome}`)
            linhas.push(`│     ${formatarMoedas(u.moedas)}`)
        })
        linhas.push('╰──────────────────')
        await ctx.responder(linhas.join('\n'))
    }
}
