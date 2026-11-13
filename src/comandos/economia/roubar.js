import { obterUsuario, garantirUsuario, transferir, mudarMoedas } from '../../banco.js'
import { formatarMoedas, sortear } from '../../util.js'

const MIN_ALVO = 300

export default {
    nome: 'roubar',
    apelidos: ['rob', 'assaltar'],
    descricao: 'Tenta roubar moedas de alguém (45% de chance; se falhar, você paga multa). Escudo protege',
    uso: 'roubar @pessoa',
    soGrupo: true,
    cooldown: 2 * 60 * 60,

    async executar(ctx) {
        const [alvoGrupo] = await ctx.alvos()
        if (!alvoGrupo) return ctx.responder(`🦹 Marca (ou responde) a vítima: *${ctx.config.prefixo}roubar @pessoa*`)
        if (alvoGrupo.usuarioId === ctx.usuarioId) return ctx.responder('🤨 Roubar de si mesmo? Não.')

        const eu = obterUsuario(ctx.usuarioId, ctx.nome)
        const alvo = garantirUsuario(alvoGrupo.usuarioId)
        if (eu.moedas < 200) return ctx.responder('🦹 Você precisa de pelo menos 200 🪙 pra pagar a multa se der errado.')
        if (alvo.moedas < MIN_ALVO) return ctx.responder(`🦹 Não vale a pena: a vítima tem menos de ${MIN_ALVO} 🪙.`)

        if (alvo.escudo_ate > Date.now()) {
            const multa = sortear(100, 200)
            mudarMoedas(ctx.usuarioId, -multa)
            return ctx.responder({ text: `🛡️ ${ctx.textoMencao(alvoGrupo.jid)} está protegido por um escudo!\nVocê fugiu mas perdeu ${formatarMoedas(multa)} na correria.`, mentions: [alvoGrupo.jid] })
        }

        if (Math.random() < 0.45) {
            const roubo = Math.min(1000, Math.floor(alvo.moedas * sortear(10, 25) / 100))
            transferir(alvoGrupo.usuarioId, ctx.usuarioId, roubo)
            return ctx.responder({ text: `🦹 *ROUBO BEM-SUCEDIDO!*\nVocê levou ${formatarMoedas(roubo)} de ${ctx.textoMencao(alvoGrupo.jid)}!`, mentions: [alvoGrupo.jid] })
        }
        const multa = sortear(100, 200)
        mudarMoedas(ctx.usuarioId, -multa)
        await ctx.responder({ text: `🚓 *DEU RUIM!* ${ctx.textoMencao(alvoGrupo.jid)} te pegou no flagra.\nMulta de ${formatarMoedas(multa)}.`, mentions: [alvoGrupo.jid] })
    }
}
