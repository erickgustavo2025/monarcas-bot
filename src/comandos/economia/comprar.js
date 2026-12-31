import { itens, acharItem } from '../../itens.js'
import { obterUsuario, comprarItem, definirEscudo, tirarItem } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

const MAXIMO = 99

// "" -> 1, "3" -> 3. NaN se não for um número inteiro de 1 a 99 (2.5, 0, -3, abc, 9999...)
export function lerQuantidade(texto) {
    if (!texto) return 1
    const n = /^\d+$/.test(texto) ? Number(texto) : NaN
    return n >= 1 && n <= MAXIMO ? n : NaN
}

export default {
    nome: 'comprar',
    apelidos: ['buy'],
    descricao: `Compra um item da loja (de 1 a ${MAXIMO} por vez)`,
    uso: 'comprar item [quantidade]',

    async executar(ctx) {
        const id = acharItem(ctx.args[0])
        if (!id) return ctx.responder(`🛒 Qual item? Veja a lista com *${ctx.config.prefixo}loja*.`)
        const qtd = lerQuantidade(ctx.args[1])
        if (!qtd) return ctx.responder(`🛒 A quantidade tem que ser um número inteiro de 1 a ${MAXIMO}. Ex: *${ctx.config.prefixo}comprar ${id} 3*. Nada foi cobrado.`)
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
