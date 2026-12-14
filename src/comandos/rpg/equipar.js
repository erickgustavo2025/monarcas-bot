import { acharEquip, carregarHeroi, guardar, statsDe, ARMAS, ARMADURAS, ACESSORIOS, descreverAcessorio } from '../../rpg.js'
import { obterUsuario, mudarMoedas, tirarItem, darItem } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'equipar',
    apelidos: ['comprarrpg', 'equip'],
    descricao: 'Compra e equipa arma/armadura do ferreiro, ou equipa um acessório que você tem na mochila (o antigo volta pra mochila)',
    uso: 'equipar item',
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpg*.`)
        const pedido = ctx.args.join('_').toLowerCase()
        const acessorio = Object.keys(ACESSORIOS).find((id) => id === pedido || ACESSORIOS[id].nome.toLowerCase().replace(/\s+/g, '_') === pedido)
        if (acessorio) {
            if (h.acessorio === acessorio) return ctx.responder('💍 Você já está usando esse acessório.')
            if (!tirarItem(ctx.usuarioId, acessorio, 1)) return ctx.responder('💍 Você não tem esse acessório na mochila. Eles saem dos baús (*!bau*).')
            if (h.acessorio) darItem(ctx.usuarioId, h.acessorio, 1)
            h.acessorio = acessorio
            guardar(h)
            return ctx.responder(`💍 Equipado: ${descreverAcessorio(acessorio)}`)
        }
        const e = acharEquip(ctx.args.join(' '))
        if (!e) return ctx.responder(`⚒️ Não achei esse item. Veja a lista em *${ctx.config.prefixo}lojarpg*.`)

        const lista = e.tipo === 'arma' ? ARMAS : ARMADURAS
        const atual = lista.find((x) => x[0] === h[e.tipo])
        if (atual[0] === e.id) return ctx.responder('⚒️ Você já está usando esse item.')
        if (e.bonus <= atual[3]) return ctx.responder(`⚒️ Seu equipamento atual (${atual[1]}) é igual ou melhor que esse.`)

        // a Ferreira fica com o antigo e paga metade do preço dele (antes ele simplesmente sumia)
        const troca = Math.floor(atual[2] / 2)
        const custo = e.preco - troca
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        if (u.moedas < custo) return ctx.responder(`💸 ${e.nome} custa ${formatarMoedas(e.preco)}${troca ? ` (${formatarMoedas(custo)} dando ${atual[1]} na troca)` : ''} e você tem ${formatarMoedas(u.moedas)}.`)
        const antes = statsDe(h)
        mudarMoedas(ctx.usuarioId, -custo)
        h[e.tipo] = e.id
        guardar(h)
        const depois = statsDe(h)
        const atributo = e.tipo === 'arma' ? `⚔️ Ataque ${antes.atk} → *${depois.atk}*` : `🛡️ Defesa ${antes.def} → *${depois.def}*`
        await ctx.responderComBotoes([`⚒️ Você comprou e equipou *${e.nome}*!`, atributo,
            ...(troca ? [`🔁 A Ferreira ficou com ${atual[1]} e descontou ${formatarMoedas(troca)}.`] : []),
            `💰 Pagou ${formatarMoedas(custo)} · saldo ${formatarMoedas(u.moedas - custo)}`].join('\n'),
        [{ id: `${ctx.config.prefixo}rpg equipamento`, texto: '🧰 Equipamento' }, { id: `${ctx.config.prefixo}lojarpg`, texto: '⚒️ Ferreira' }])
    }
}
