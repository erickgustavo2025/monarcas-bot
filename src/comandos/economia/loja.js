import { itens, infoDoItem } from '../../itens.js'
import { obterUsuario } from '../../banco.js'
import { cartaoItem } from '../../cartoes.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'loja',
    apelidos: ['shop', 'mercado'],
    descricao: 'Mostra os itens à venda',

    async executar(ctx) {
        const p = ctx.config.prefixo
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const linhas = ['╭─❮ 🏪 *LOJA* ❯']
        for (const [id, i] of Object.entries(itens)) {
            linhas.push('│', `│ ${i.emoji} *${i.nome}* — ${formatarMoedas(i.preco)}`, `│     _${i.descricao}_`, `│     ${p}comprar ${id}`)
        }
        linhas.push('╰──────────────────', `💰 Você tem ${formatarMoedas(u.moedas)}`)
        // carrossel: um cartão por item, com Comprar 1 e Comprar 5 (o mesmo que "!comprar item 5")
        const cartoes = await Promise.all(Object.keys(itens).map(async (id) => {
            const i = infoDoItem(id)
            return {
                imagem: await cartaoItem({ ...i, raridade: undefined, etiqueta: u.moedas >= i.preco ? undefined : 'SEM MOEDAS', corEtiqueta: '#922b21' }),
                titulo: `${i.emoji} ${i.nome}`,
                texto: `${formatarMoedas(i.preco)}\n${i.descricao}`,
                botoes: [{ id: `${p}comprar ${id} 1`, texto: '🛒 Comprar 1' }, { id: `${p}comprar ${id} 5`, texto: '🛒 Comprar 5' }]
            }
        }))
        await ctx.responderComCarrossel(`🏪 *LOJA*\n💰 Você tem ${formatarMoedas(u.moedas)}\n\nArraste pro lado e toque em *Comprar*.`, cartoes, { reserva: linhas.join('\n') })
    }
}
