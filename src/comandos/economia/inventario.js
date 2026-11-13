import { itens } from '../../itens.js'
import { obterUsuario, listarInventario } from '../../banco.js'

export default {
    nome: 'inventario',
    apelidos: ['mochila', 'inv'],
    descricao: 'Mostra os itens que você tem',
    cooldown: 3,

    async executar(ctx) {
        obterUsuario(ctx.usuarioId, ctx.nome)
        const lista = listarInventario(ctx.usuarioId)
        if (!lista.length) return ctx.responder(`🎒 Sua mochila está vazia. Veja a *${ctx.config.prefixo}loja*!`)
        const linhas = lista.map(({ item, qtd }) => `│ ${itens[item]?.emoji ?? '📦'} ${itens[item]?.nome ?? item} × *${qtd}*`)
        await ctx.responder(['╭─❮ 🎒 *MOCHILA* ❯', ...linhas, '╰──────────────────'].join('\n'))
    }
}
