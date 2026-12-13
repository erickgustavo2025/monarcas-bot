import { infoDoItem, acharNaMochila } from '../../itens.js'
import { obterUsuario, quantidadeDoItem, venderItem } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'vender',
    apelidos: ['sell'],
    descricao: 'Vende um item da mochila pro bot (metade do preço da loja; acessórios pelo valor da raridade). Baús não se vendem: abra com !bau',
    uso: 'vender item [quantidade]',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const args = [...ctx.args]
        const qtdTexto = /^\d+$/.test(args.at(-1) ?? '') ? args.pop() : null
        const id = acharNaMochila(args.join(' '))
        if (!id) return ctx.responder(`💰 O que vender? Ex: *${p}vender pocao 2*. Veja o que você tem em *${p}mochila*.`)
        const info = infoDoItem(id)
        if (!info.venda) return ctx.responder(`🎁 ${info.nome} não se vende: abra com *${p}bau*.`)
        const tem = quantidadeDoItem(ctx.usuarioId, id)
        if (!tem) return ctx.responder(`🎒 Você não tem ${info.emoji} ${info.nome}.`)
        const qtd = Math.min(tem, Math.max(1, Number(qtdTexto) || 1))
        const valor = info.venda * qtd
        obterUsuario(ctx.usuarioId, ctx.nome)
        if (!venderItem(ctx.usuarioId, id, qtd, valor)) return ctx.responder('💸 Não deu pra concluir a venda.')
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        await ctx.responder(`💰 Vendeu ${qtd}x ${info.emoji} *${info.nome}* por ${formatarMoedas(valor)}.\n💰 Saldo: ${formatarMoedas(u.moedas)}`)
    }
}
