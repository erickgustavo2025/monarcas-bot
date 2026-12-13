// Feira: os jogadores vendem itens uns pros outros. O item fica guardado no anúncio até alguém comprar
// (as moedas vão direto pro vendedor) ou o dono retirar (o item volta pra mochila).
import { infoDoItem, acharNaMochila } from '../../itens.js'
import { obterUsuario, quantidadeDoItem, anunciosDaFeira, anunciosDe, anunciarNaFeira, comprarDaFeira, retirarDaFeira } from '../../banco.js'
import { cartaoItem } from '../../cartoes.js'
import { formatarMoedas } from '../../util.js'

const MAX_ANUNCIOS = 5 // por pessoa
const PRECO_MAX = 10_000_000

const descrever = (a) => { const i = infoDoItem(a.item); return `${i?.emoji ?? '📦'} ${i?.nome ?? a.item} × ${a.qtd}` }

const feira = {
    nome: 'feira',
    apelidos: ['leilao', 'mercadinho', 'anuncios'],
    descricao: 'Mostra os itens que os jogadores estão vendendo. Venda os seus com !anunciar',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const lista = anunciosDaFeira(10)
        const ajuda = `_Pra vender: *${p}anunciar item quantidade preço* (ex: *${p}anunciar pocao 3 400*)_`
        if (!lista.length) return ctx.responder(`🏕️ *FEIRA*\n\nNinguém está vendendo nada agora.\n${ajuda}`)
        const texto = ['🏕️ *FEIRA*', '', ...lista.map((a) => `*#${a.id}* ${descrever(a)} — ${formatarMoedas(a.preco)} (${a.nome})\n   ${p}comprarfeira ${a.id}`), '', ajuda].join('\n')
        const cartoes = await Promise.all(lista.map(async (a) => {
            const i = infoDoItem(a.item) ?? { emoji: '📦', nome: a.item, descricao: '' }
            const meu = a.vendedor === ctx.usuarioId
            return {
                imagem: await cartaoItem({ ...i, preco: a.preco, etiqueta: `× ${a.qtd}`, corEtiqueta: '#1f2d3d' }),
                titulo: `#${a.id} ${i.emoji} ${i.nome} × ${a.qtd}`,
                texto: `${formatarMoedas(a.preco)} · vendido por ${a.nome}`,
                botoes: meu ? [{ id: `${p}desanunciar ${a.id}`, texto: '↩️ Retirar' }] : [{ id: `${p}comprarfeira ${a.id}`, texto: '🛒 Comprar' }]
            }
        }))
        await ctx.responderComCarrossel(`🏕️ *FEIRA*\nItens à venda pelos jogadores. Arraste pro lado e toque em *Comprar*.\n${ajuda}`, cartoes, { reserva: texto })
    }
}

const anunciar = {
    nome: 'anunciar',
    apelidos: ['vendernafeira'],
    descricao: 'Põe um item da sua mochila à venda na feira (o preço é pelo lote todo)',
    uso: 'anunciar item quantidade preço',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const args = [...ctx.args]
        const preco = Number(args.pop())
        const qtd = Number(args.pop())
        const id = acharNaMochila(args.join(' '))
        if (!id || !Number.isInteger(qtd) || !Number.isInteger(preco)) return ctx.responder(`🏕️ Use: *${p}anunciar item quantidade preço*\nEx: *${p}anunciar pocao 3 400* (3 poções por 400 moedas)`)
        if (qtd < 1 || preco < 1 || preco > PRECO_MAX) return ctx.responder(`🏕️ A quantidade e o preço precisam ser maiores que zero (preço até ${formatarMoedas(PRECO_MAX)}).`)
        const info = infoDoItem(id)
        if (quantidadeDoItem(ctx.usuarioId, id) < qtd) return ctx.responder(`🎒 Você não tem ${qtd}x ${info.emoji} ${info.nome}.`)
        if (anunciosDe(ctx.usuarioId).length >= MAX_ANUNCIOS) return ctx.responder(`🏕️ Você já tem ${MAX_ANUNCIOS} anúncios. Retire algum com *${p}desanunciar número*.`)
        obterUsuario(ctx.usuarioId, ctx.nome)
        const numero = anunciarNaFeira(ctx.usuarioId, ctx.nome, id, qtd, preco)
        if (!numero) return ctx.responder('🏕️ Não deu pra anunciar.')
        await ctx.responderComBotoes(`🏕️ Anúncio *#${numero}*: ${qtd}x ${info.emoji} *${info.nome}* por ${formatarMoedas(preco)}.\nQuando alguém comprar, as moedas caem direto na sua conta.`, [
            { id: `${p}feira`, texto: '🏕️ Ver a feira' },
            { id: `${p}desanunciar ${numero}`, texto: '↩️ Retirar' }
        ])
    }
}

const comprarfeira = {
    nome: 'comprarfeira',
    apelidos: ['comprarnafeira'],
    descricao: 'Compra um anúncio da feira pelo número',
    uso: 'comprarfeira número',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const id = ctx.args[0] ? Number(ctx.args[0].replace('#', '')) : NaN
        if (!Number.isInteger(id)) return ctx.responder(`🏕️ Qual anúncio? Veja os números em *${p}feira*.`)
        obterUsuario(ctx.usuarioId, ctx.nome)
        const r = comprarDaFeira(id, ctx.usuarioId)
        if (r.erro === 'sumiu') return ctx.responder('🏕️ Esse anúncio não existe mais (alguém comprou ou o dono retirou).')
        if (r.erro === 'seu') return ctx.responder(`🏕️ Esse anúncio é seu. Pra tirar da feira: *${p}desanunciar ${id}*`)
        if (r.erro === 'moedas') return ctx.responder(`💸 Custa ${formatarMoedas(r.anuncio.preco)} e você não tem tudo isso.`)
        const a = r.anuncio
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        await ctx.responder({
            text: `🛒 Você comprou ${descrever(a)} de ${ctx.textoMencao(a.vendedor)} por ${formatarMoedas(a.preco)}!\n💰 Seu saldo: ${formatarMoedas(u.moedas)}`,
            mentions: [a.vendedor]
        })
    }
}

const desanunciar = {
    nome: 'desanunciar',
    apelidos: ['tirardafeira', 'cancelaranuncio'],
    descricao: 'Tira um anúncio seu da feira (o item volta pra mochila)',
    uso: 'desanunciar número',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const id = ctx.args[0] ? Number(ctx.args[0].replace('#', '')) : NaN
        if (!Number.isInteger(id)) {
            const meus = anunciosDe(ctx.usuarioId)
            if (!meus.length) return ctx.responder('🏕️ Você não tem nada na feira.')
            return ctx.responderComBotoes(`🏕️ *Seus anúncios*\n\n${meus.map((a) => `*#${a.id}* ${descrever(a)} — ${formatarMoedas(a.preco)}`).join('\n')}\n\nQual retirar?`,
                meus.map((a) => ({ id: `${p}desanunciar ${a.id}`, texto: `↩️ #${a.id}` })))
        }
        const r = retirarDaFeira(id, ctx.usuarioId)
        if (r.erro === 'sumiu') return ctx.responder('🏕️ Esse anúncio não existe mais.')
        if (r.erro === 'outro') return ctx.responder('🏕️ Esse anúncio não é seu.')
        await ctx.responder(`↩️ Anúncio *#${id}* retirado: ${descrever(r.anuncio)} voltou pra sua mochila.`)
    }
}

export default feira
export const extras = [anunciar, comprarfeira, desanunciar]
