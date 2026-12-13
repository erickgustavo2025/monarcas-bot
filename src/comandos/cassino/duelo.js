import { obterUsuario, garantirUsuario, buscarUsuario, transferir, mudarMoedas } from '../../banco.js'
import { formatarMoedas, lerQuantia } from '../../util.js'
import { criarPedido, temPedido, botoesDoPedido } from '../../pedidos.js'

export default {
    nome: 'duelo',
    apelidos: ['duel', 'x1', 'apostar', 'coinflip', 'cf'],
    descricao: 'Aposta moedas contra alguém no cara ou coroa (estilo Loritta). A pessoa aceita com !aceitar e o vencedor leva tudo, menos 5% de taxa',
    uso: 'duelo @pessoa valor',
    soGrupo: true,
    cooldown: 15,
    async executar(ctx) {
        const [alvo] = await ctx.alvos()
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const valor = lerQuantia(ctx.args.find((a) => !a.startsWith('@')), u.moedas)
        if (!alvo || !(valor >= 10)) return ctx.responder(`⚔️ Use: *${ctx.config.prefixo}duelo @pessoa 100* (mínimo 10 🪙).`)
        if (alvo.usuarioId === ctx.usuarioId) return ctx.responder('🤨 Duelar contra si mesmo?')
        if (valor > u.moedas) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)
        if (temPedido(alvo.usuarioId)) return ctx.responder('⏳ Essa pessoa já tem um pedido pendente.')

        garantirUsuario(alvo.usuarioId)
        const eu = ctx.m.key.participant; const meuId = ctx.usuarioId
        criarPedido(alvo.usuarioId, {
            async aoAceitar(c) {
                if (buscarUsuario(meuId).moedas < valor) return c.responder('💸 O desafiante não tem mais moedas suficientes.')
                if (buscarUsuario(alvo.usuarioId).moedas < valor) return c.responder(`💸 Você precisa de ${formatarMoedas(valor)} pra aceitar.`)
                const euGanho = Math.random() < 0.5
                const [ganhador, perdedor] = euGanho ? [meuId, alvo.usuarioId] : [alvo.usuarioId, meuId]
                const taxa = Math.ceil(valor * 0.05) // a casa fica com 5% do prêmio: segura a inflação
                transferir(perdedor, ganhador, valor)
                mudarMoedas(ganhador, -taxa)
                const [gj, pj] = euGanho ? [eu, alvo.jid] : [alvo.jid, eu]
                c.progredir('aposta').catch(() => {})
                await c.responder({ text: `🪙 *COINFLIP!*\n\n${c.textoMencao(gj)} venceu ${c.textoMencao(pj)} e levou ${formatarMoedas(valor - taxa)}! 🏆 _(taxa ${formatarMoedas(taxa)})_`, mentions: [gj, pj] })
            },
            async aoRecusar(c) {
                await c.responder({ text: `🐔 ${c.textoMencao(alvo.jid)} amarelou do duelo de ${c.textoMencao(eu)}.`, mentions: [eu, alvo.jid] })
            }
        })
        await ctx.responderComBotoes(`🪙 ${ctx.textoMencao(eu)} desafiou ${ctx.textoMencao(alvo.jid)} num *cara ou coroa* valendo ${formatarMoedas(valor)}!\n\n${ctx.textoMencao(alvo.jid)}: *${ctx.config.prefixo}aceitar* ou *${ctx.config.prefixo}recusar* (2 min).`, botoesDoPedido(ctx.config.prefixo), { mencoes: [eu, alvo.jid] })
    }
}
