import { itens } from '../../itens.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'loja',
    apelidos: ['shop', 'mercado'],
    descricao: 'Mostra os itens à venda',
    cooldown: 3,

    async executar(ctx) {
        const linhas = ['╭─❮ 🏪 *LOJA* ❯']
        for (const [id, i] of Object.entries(itens)) {
            linhas.push('│', `│ ${i.emoji} *${i.nome}* — ${formatarMoedas(i.preco)}`, `│     _${i.descricao}_`, `│     ${ctx.config.prefixo}comprar ${id}`)
        }
        linhas.push('╰──────────────────')
        await ctx.responder(linhas.join('\n'))
    }
}
