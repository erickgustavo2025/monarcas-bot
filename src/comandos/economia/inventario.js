import { nomeDoItem, infoDoItem, equipadoDe } from '../../itens.js'
import { carregarHeroi } from '../../rpg.js'
import { obterUsuario, listarInventario } from '../../banco.js'
import { cartaoItem } from '../../cartoes.js'
import { formatarMoedas } from '../../util.js'

// O que dá pra fazer com cada item, direto do cartão
function botoesDoItem(info, qtd, p) {
    const vender = info.venda ? [{ id: `${p}vender ${info.id} 1`, texto: `💰 Vender (${formatarMoedas(info.venda)})` }] : []
    if (info.tipo === 'bau') return [{ id: `${p}bau ${info.raridade}`, texto: '🎁 Abrir' }, ...(qtd > 1 ? [{ id: `${p}bau ${info.raridade} todos`, texto: `🎁 Abrir todos (${qtd})` }] : [])]
    if (info.id === 'poeira') return [{ id: `${p}forja`, texto: '🔮 Forja de runas' }, { id: `${p}desmontar`, texto: '✨ Desmontar itens' }]
    if (info.tipo === 'material') return [{ id: `${p}refinar`, texto: '🔨 Refinar' }, ...vender, ...(qtd > 1 ? [{ id: `${p}vender ${info.id} ${qtd}`, texto: `💰 Vender todos (${qtd})` }] : [])]
    if (info.tipo === 'acessorio') return [{ id: `${p}equipar ${info.id}`, texto: '💍 Equipar' }, ...vender]
    if (['energetico', 'elixir', 'pocao', 'pocao_grande', 'pocao_suprema'].includes(info.id)) return [{ id: `${p}usar ${info.id}`, texto: info.id.startsWith('pocao') ? '🧪 Beber' : '⚡ Usar' }, ...vender]
    return [...vender, ...(qtd > 1 && info.venda ? [{ id: `${p}vender ${info.id} ${qtd}`, texto: `💰 Vender todos (${qtd})` }] : [])]
}

export default {
    nome: 'inventario',
    apelidos: ['mochila', 'inv'],
    descricao: 'Mostra os itens que você tem, com botões pra usar, abrir, equipar ou vender',

    async executar(ctx) {
        obterUsuario(ctx.usuarioId, ctx.nome)
        const p = ctx.config.prefixo
        const lista = listarInventario(ctx.usuarioId)
        // o que o herói está usando não fica na mochila: aparece em cima, pra ninguém achar que sumiu
        const h = carregarHeroi(ctx.usuarioId)
        const equipado = h ? `*Usando:* ${equipadoDe(h).filter((x) => !x.vazio).map((x) => `${x.nome}${x.bonus ? ` (${x.bonus})` : ''}`).join(' · ')}\n_Detalhes: *${p}rpg equipamento* · guardados: *${p}arsenal*_` : ''
        if (!lista.length) {
            const vazia = `🎒 Sua mochila está vazia. Veja a *${p}loja*!${equipado ? `\n\n${equipado}` : ''}`
            return h ? ctx.responderComBotoes(vazia, [{ id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }, { id: `${p}arsenal`, texto: '🗃️ Arsenal' }, { id: `${p}loja`, texto: '🧺 Loja' }]) : ctx.responder(vazia)
        }
        const linhas = lista.map(({ item, qtd }) => `│ ${nomeDoItem(item)} × *${qtd}*`)
        const texto = [...(equipado ? [equipado, ''] : []), '╭─❮ 🎒 *MOCHILA* ❯', ...linhas, '╰──────────────────'].join('\n')
        // carrossel: um cartão por item (até 10; o resto aparece só no texto)
        const conhecidos = lista.map(({ item, qtd }) => ({ info: infoDoItem(item), qtd })).filter((x) => x.info)
        const cartoes = await Promise.all(conhecidos.slice(0, 10).map(async ({ info, qtd }) => ({
            imagem: await cartaoItem({ ...info, etiqueta: `× ${qtd}`, corEtiqueta: '#1f2d3d' }),
            titulo: `${info.emoji} ${info.nome} × ${qtd}`,
            texto: info.descricao,
            botoes: botoesDoItem(info, qtd, p)
        })))
        // o que não coube no carrossel vai listado no texto de cima
        const resto = conhecidos.length > 10 ? `\n\n*Também na mochila:*\n${conhecidos.slice(10).map(({ info, qtd }) => `${info.emoji} ${info.nome} × ${qtd}`).join('\n')}` : ''
        await ctx.responderComCarrossel(`🎒 *MOCHILA de ${ctx.nome}*${equipado ? `\n${equipado}` : ''}\n\nArraste pro lado pra usar, abrir, equipar ou vender.${resto}`, cartoes.filter((c) => c.botoes.length), { reserva: texto })
    }
}
