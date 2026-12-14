import { carregarHeroi, guardar, statsDe, energiaMax, energiaAcumulavel, POCOES } from '../../rpg.js'
import { tirarItem, quantidadeDoItem } from '../../banco.js'
import { acharNaMochila, infoDoItem } from '../../itens.js'
import { sessaoDe } from '../../turnos.js'

const USAVEIS = ['pocao', 'pocao_grande', 'pocao_suprema', 'energetico', 'elixir']

export default {
    nome: 'usar',
    apelidos: ['consumir', 'beber'],
    descricao: 'Usa um item da mochila: poções curam a vida (35%, 65% ou tudo), energético dá +10 de energia e o elixir enche a energia',
    uso: 'usar pocao | pocao grande | pocao suprema | energetico | elixir',
    async executar(ctx) {
        const p = ctx.config.prefixo
        // "!usar pocao" sem tamanho: a menor que der conta (fica a cargo da escolha abaixo)
        const id = acharNaMochila(ctx.args.join(' ')) ?? (/^(pocao|poção)$/i.test(ctx.args[0] ?? '') ? 'pocao' : null)
        if (!USAVEIS.includes(id)) return ctx.responder(`🎒 Dá pra usar: *${p}usar pocao* (ou pocao grande, pocao suprema), *${p}usar energetico* e *${p}usar elixir*.`)
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${p}rpg*.`)
        const info = infoDoItem(id)
        if (quantidadeDoItem(ctx.usuarioId, id) < 1) return ctx.responderComBotoes(`🎒 Você não tem ${info.nome}. Tem na loja.`, [{ id: `${p}loja`, texto: '🧺 Loja' }])

        if (POCOES[id]) {
            if (sessaoDe(ctx.usuarioId)) return ctx.responder(`⚔️ Você está numa luta por turnos: lá a poção é *${p}pocao*.`)
            const { hpMax } = statsDe(h)
            if (h.hp >= hpMax) return ctx.responder('❤️ Sua vida já está cheia.')
            if (!tirarItem(ctx.usuarioId, id, 1)) return ctx.responder(`🎒 Você não tem ${info.nome}.`)
            const cura = Math.min(hpMax - h.hp, Math.round(hpMax * POCOES[id]))
            h.hp += cura
            guardar(h)
            return ctx.responderComBotoes(`🧪 Você bebeu ${info.nome} e recuperou *${cura}* de vida.\n❤️ ${h.hp}/${hpMax}`, [{ id: `${p}rpg`, texto: '▶️ Continuar' }])
        }

        const max = energiaMax(h)
        if (id === 'elixir' && h.energia >= max) return ctx.responder('⚡ Sua energia já está cheia: guarde o elixir pra quando acabar.')
        if (id === 'energetico' && h.energia >= energiaAcumulavel(h)) return ctx.responder(`⚡ Sua energia já está no máximo acumulável (${energiaAcumulavel(h)}).`)
        if (!tirarItem(ctx.usuarioId, id, 1)) return ctx.responder(`🎒 Você não tem ${info.nome}.`)
        h.energia = id === 'elixir' ? max : Math.min(energiaAcumulavel(h), h.energia + 10)
        guardar(h)
        await ctx.responderComBotoes(`⚡ Glub glub! Energia agora: *${h.energia}/${max}*`, [{ id: `${p}rpg`, texto: '▶️ Continuar' }])
    }
}
