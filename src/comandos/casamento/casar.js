import { obterUsuario, garantirUsuario, casalDe, casar, divorciar } from '../../banco.js'
import { criarPedido, temPedido, pegarPedido, removerPedido, botoesDoPedido } from '../../pedidos.js'

export default {
    nome: 'casar',
    apelidos: ['propor', 'noivar'],
    descricao: 'Pede alguém em casamento. A pessoa responde com !aceitar ou !recusar',
    uso: 'casar @pessoa',
    soGrupo: true,
    cooldown: 10,
    async executar(ctx) {
        const [alvo] = await ctx.alvos()
        if (!alvo) return ctx.responder(`💍 Marca (ou responde) quem você ama: *${ctx.config.prefixo}casar @pessoa*`)
        if (alvo.usuarioId === ctx.usuarioId) return ctx.responder('🤨 Casar consigo mesmo? Autoestima lá em cima, mas não rola.')
        if (casalDe(ctx.usuarioId)) return ctx.responder(`💔 Você já é casado(a)! Use *${ctx.config.prefixo}divorciar* primeiro.`)
        if (casalDe(alvo.usuarioId)) return ctx.responder('💔 Essa pessoa já é casada.')
        if (temPedido(alvo.usuarioId)) return ctx.responder('⏳ Essa pessoa já tem um pedido pendente. Espera um pouco.')

        obterUsuario(ctx.usuarioId, ctx.nome); garantirUsuario(alvo.usuarioId)
        const eu = ctx.m.key.participant
        const meuId = ctx.usuarioId
        criarPedido(alvo.usuarioId, {
            deJid: eu,
            async aoAceitar(c) {
                if (!casar(meuId, alvo.usuarioId)) return c.responder('💔 Não deu: alguém aí já está casado(a).')
                await c.responder({ text: `💒 *VIVA OS NOIVOS!* 🎉\n${c.textoMencao(eu)} 💍 ${c.textoMencao(alvo.jid)}\n\nAgora são oficialmente casados!`, mentions: [eu, alvo.jid] })
            },
            async aoRecusar(c) {
                await c.responder({ text: `💔 ${c.textoMencao(alvo.jid)} recusou o pedido de ${c.textoMencao(eu)}. Foi mal, campeão(ã).`, mentions: [eu, alvo.jid] })
            }
        })
        await ctx.responderComBotoes(`💍 ${ctx.textoMencao(eu)} pediu ${ctx.textoMencao(alvo.jid)} em casamento!\n\n${ctx.textoMencao(alvo.jid)}, responda *${ctx.config.prefixo}aceitar* ou *${ctx.config.prefixo}recusar* (2 min).`, botoesDoPedido(ctx.config.prefixo), { mencoes: [eu, alvo.jid] })
    }
}

export const extras = [
    {
        nome: 'aceitar',
        apelidos: ['sim', 'accept'],
        descricao: 'Aceita o pedido que você recebeu (casamento, duelo...)',
        cooldown: 2,
        async executar(ctx) {
            const p = pegarPedido(ctx.usuarioId)
            if (!p) return ctx.responder('🤷 Você não tem nenhum pedido pendente.')
            removerPedido(ctx.usuarioId)
            await p.aoAceitar(ctx)
        }
    },
    {
        nome: 'recusar',
        apelidos: ['nao', 'recusa', 'decline'],
        descricao: 'Recusa o pedido que você recebeu',
        cooldown: 2,
        async executar(ctx) {
            const p = pegarPedido(ctx.usuarioId)
            if (!p) return ctx.responder('🤷 Você não tem nenhum pedido pendente.')
            removerPedido(ctx.usuarioId)
            await (p.aoRecusar ? p.aoRecusar(ctx) : ctx.responder('❌ Pedido recusado.'))
        }
    },
    {
        nome: 'divorciar',
        apelidos: ['divorcio', 'terminar'],
        descricao: 'Termina o seu casamento',
        cooldown: 10,
        async executar(ctx) {
            if (!casalDe(ctx.usuarioId)) return ctx.responder('🤷 Você nem está casado(a).')
            divorciar(ctx.usuarioId)
            await ctx.responder('💔 Divórcio concluído. Bola pra frente!')
        }
    },
    {
        nome: 'casamento',
        apelidos: ['parceiro', 'meucasamento'],
        descricao: 'Mostra com quem você é casado(a) e há quanto tempo',
        cooldown: 5,
        async executar(ctx) {
            const c = casalDe(ctx.usuarioId)
            if (!c) return ctx.responder(`💔 Você está solteiro(a). Use *${ctx.config.prefixo}casar @pessoa*!`)
            const dias = Math.max(0, Math.floor((Date.now() - c.desde) / 86_400_000))
            await ctx.responder({ text: `💍 *CASAMENTO*\n\n${ctx.textoMencao(ctx.usuarioId)} ❤️ ${ctx.textoMencao(c.parceiro)}\n📅 Casados há *${dias}* ${dias === 1 ? 'dia' : 'dias'}`, mentions: [ctx.usuarioId, c.parceiro] })
        }
    }
]
