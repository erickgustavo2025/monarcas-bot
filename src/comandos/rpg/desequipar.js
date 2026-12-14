import { carregarHeroi, guardar, descreverAcessorio } from '../../rpg.js'
import { darItem } from '../../banco.js'

// Tira o acessório e devolve pra mochila. Arma e armadura não saem: só se trocam por outras melhores na Ferreira.
export default {
    nome: 'desequipar',
    apelidos: ['tirar', 'unequip'],
    descricao: 'Tira o acessório que você está usando e devolve pra mochila',
    uso: 'desequipar acessorio',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${p}rpg*.`)
        const alvo = (ctx.args[0] ?? 'acessorio').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        if (['arma', 'armadura'].includes(alvo)) return ctx.responderComBotoes('⚒️ Arma e armadura não saem: você troca por uma melhor na Ferreira (ela paga metade da antiga).', [{ id: `${p}lojarpg`, texto: '⚒️ Ferreira' }])
        if (!h.acessorio) return ctx.responderComBotoes('💍 Você não está usando nenhum acessório.', [{ id: `${p}mochila`, texto: '🎒 Mochila' }])
        const id = h.acessorio
        darItem(ctx.usuarioId, id, 1)
        h.acessorio = ''
        guardar(h)
        await ctx.responderComBotoes(`💍 Você tirou ${descreverAcessorio(id)}. Ele voltou pra mochila.`, [{ id: `${p}mochila`, texto: '🎒 Mochila' }, { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }])
    }
}
