import { itens, acharItem } from '../../itens.js'
import { obterUsuario, comprarItem, definirEscudo, tirarItem } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'comprar',
    apelidos: ['buy'],
    descricao: 'Compra um item da loja',
    uso: 'comprar item [quantidade]',

    async executar(ctx) {
        // "comprar pocao grande 3": o número no fim é a quantidade, o resto é o nome
        const args = [...ctx.args]
        const qtdTexto = /^\d+$/.test(args.at(-1) ?? '') ? args.pop() : null
        const id = acharItem(args.join(' '))
        if (!id) return ctx.responder(`🛒 Qual item? Veja a lista com *${ctx.config.prefixo}loja*.`)
        const qtd = Math.max(1, Math.min(Number(qtdTexto) || 1, 99))
        const item = itens[id]
        const preco = item.preco * qtd

        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        if (u.moedas < preco) return ctx.responder(`💸 Você precisa de ${formatarMoedas(preco)}, mas tem só ${formatarMoedas(u.moedas)}.`)
        if (!comprarItem(ctx.usuarioId, id, qtd, preco)) return ctx.responder('💸 Não deu pra concluir a compra.')

        let extra = ''
        if (item.duracaoMs) {
            // escudo é consumido na hora e vale por 24h (empilha tempo se comprar mais)
            const base = Math.max(Date.now(), u.escudo_ate)
            definirEscudo(ctx.usuarioId, base + item.duracaoMs * qtd)
            tirarItem(ctx.usuarioId, id, qtd)
            extra = '\n🛡️ Escudo ativado!'
        }
        await ctx.responder(`✅ Comprou ${qtd}x ${item.emoji} *${item.nome}* por ${formatarMoedas(preco)}.${extra}\n💰 Saldo: ${formatarMoedas(u.moedas - preco)}`)
    }
}
