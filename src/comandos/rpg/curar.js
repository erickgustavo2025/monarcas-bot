import { carregarHeroi, statsDe, guardar, custoDaCura } from '../../rpg.js'
import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'curar',
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['heal', 'curarse'],
    descricao: 'Paga uma curandeira pra recuperar toda a vida do herói (1 moeda a cada 2 HP perdidos; grátis até o nível 10)',
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpg*.`)
        const s = statsDe(h)
        const falta = s.hpMax - h.hp
        if (falta <= 0) return ctx.responder('❤️ Você já está com a vida cheia!')
        const custo = custoDaCura(h, falta)
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        if (u.moedas < custo) return ctx.responder(`💸 Curar custa ${formatarMoedas(custo)} e você tem ${formatarMoedas(u.moedas)}. Ou espere: a vida volta 1% por minuto.`)
        if (custo) mudarMoedas(ctx.usuarioId, -custo)
        h.hp = s.hpMax
        guardar(h)
        await ctx.responder(`✨ A curandeira te deixou novo em folha!\n❤️ HP: ${h.hp}/${s.hpMax}  ·  ${custo ? `-${formatarMoedas(custo)}` : 'de graça (até o nível 10)'}`)
    }
}
