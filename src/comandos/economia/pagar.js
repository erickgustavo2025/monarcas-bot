import { obterUsuario, garantirUsuario, transferir } from '../../banco.js'
import { formatarMoedas, lerQuantia } from '../../util.js'

export default {
    nome: 'pagar',
    apelidos: ['pay', 'transferir', 'doar'],
    descricao: 'Manda moedas pra outra pessoa do grupo',
    uso: 'pagar @pessoa valor',
    soGrupo: true,
    cooldown: 5,

    async executar(ctx) {
        const [alvo] = await ctx.alvos()
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const valor = lerQuantia(ctx.args.find((a) => !a.startsWith('@')), u.moedas)

        if (!alvo || !(valor > 0)) return ctx.responder(`💸 Use: *${ctx.config.prefixo}pagar @pessoa 100*`)
        if (alvo.usuarioId === ctx.usuarioId) return ctx.responder('🤨 Pagar pra você mesmo não rende nada.')
        if (valor > u.moedas) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)

        garantirUsuario(alvo.usuarioId)
        if (!transferir(ctx.usuarioId, alvo.usuarioId, valor)) return ctx.responder('💸 Não deu pra transferir.')
        await ctx.responder({ text: `💸 Você enviou ${formatarMoedas(valor)} pra ${ctx.textoMencao(alvo.jid)}!\n💰 Seu saldo: ${formatarMoedas(u.moedas - valor)}`, mentions: [alvo.jid] })
    }
}
