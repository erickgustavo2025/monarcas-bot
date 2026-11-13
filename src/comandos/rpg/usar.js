import { carregarHeroi, guardar, ENERGIA_MAX } from '../../rpg.js'
import { tirarItem, quantidadeDoItem } from '../../banco.js'

export default {
    nome: 'usar',
    apelidos: ['consumir'],
    descricao: 'Usa um item da mochila. Por enquanto: energético (+5 de energia). Poções se usam durante a luta (!pocao)',
    uso: 'usar energetico',
    cooldown: 3,
    async executar(ctx) {
        const item = ctx.args[0]?.toLowerCase().replace('é', 'e')
        if (item === 'pocao' || item === 'poção') return ctx.responder('🧪 Poções são usadas durante as lutas por turnos: *!pocao*')
        if (item !== 'energetico') return ctx.responder(`🎒 Use: *${ctx.config.prefixo}usar energetico*`)
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpgcriar*.`)
        if (h.energia >= ENERGIA_MAX * 2) return ctx.responder('⚡ Sua energia já está no máximo acumulável.')
        if (quantidadeDoItem(ctx.usuarioId, 'energetico') < 1 || !tirarItem(ctx.usuarioId, 'energetico', 1)) return ctx.responder(`⚡ Você não tem energético. Compre na *${ctx.config.prefixo}loja*.`)
        h.energia = Math.min(ENERGIA_MAX * 2, h.energia + 5)
        guardar(h)
        await ctx.responder(`⚡ Glub glub! Energia agora: *${h.energia}/${ENERGIA_MAX}*`)
    }
}
