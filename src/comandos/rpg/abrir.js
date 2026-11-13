import { BAUS, abrirBau } from '../../baus.js'
import { listarInventario } from '../../banco.js'

const ORDEM = ['bau_comum', 'bau_raro', 'bau_epico', 'bau_lendario']
const APELIDOS = { comum: 'bau_comum', raro: 'bau_raro', epico: 'bau_epico', épico: 'bau_epico', lendario: 'bau_lendario', lendário: 'bau_lendario' }

export default {
    nome: 'bau',
    apelidos: ['abrirbau', 'baus', 'baú', 'chest'],
    descricao: 'Abre um baú da mochila (comum, raro, épico ou lendário). Sem dizer qual, abre o mais simples',
    uso: 'bau [raro]',
    cooldown: 1,
    async executar(ctx) {
        const meus = Object.fromEntries(listarInventario(ctx.usuarioId).filter((i) => BAUS[i.item]).map((i) => [i.item, i.qtd]))
        const pedido = ctx.args[0]?.toLowerCase()
        const tipo = pedido ? (APELIDOS[pedido] ?? pedido) : ORDEM.find((t) => meus[t])
        if (!tipo || !meus[tipo]) {
            const lista = ORDEM.map((t) => `${BAUS[t].emoji} ${BAUS[t].nome}: *${meus[t] ?? 0}*`).join('\n')
            return ctx.responder(`🎁 *Seus baús*\n\n${lista}\n\n_Baús vêm dos chefes da história, das missões diárias e do daily._${Object.keys(meus).length ? `\nAbra com *${ctx.config.prefixo}bau raro*` : ''}`)
        }
        const linhas = abrirBau(ctx.usuarioId, tipo)
        if (!linhas) return ctx.responder('🎁 Você não tem esse baú.')
        await ctx.responder(`${BAUS[tipo].emoji} *${BAUS[tipo].nome.toUpperCase()} ABERTO!*\n\n${linhas.join('\n')}`)
        await ctx.progredir('bau')
    }
}
