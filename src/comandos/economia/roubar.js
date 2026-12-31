import { obterUsuario, garantirUsuario, transferir, nivelDoXp, clanDe, marcarAssaltado } from '../../banco.js'
import { formatarMoedas, formatarTempo, sortear } from '../../util.js'

const MIN_ALVO = 300
const PROTECAO = 60 * 60 * 1000 // depois de ser roubado, 1h de proteção
const limitar = (x, min, max) => Math.max(min, Math.min(max, x))

export default {
    nome: 'roubar',
    apelidos: ['rob', 'assaltar'],
    descricao: 'Tenta roubar a carteira de alguém. Chance de 20% a 60% (depende dos níveis). Falhou: paga multa pra vítima. Banco, escudo e clã protegem',
    uso: 'roubar @pessoa',
    soGrupo: true,
    cooldown: 2 * 60 * 60,
    async executar(ctx) {
        const [alvoGrupo] = await ctx.alvos()
        if (!alvoGrupo) return ctx.recusar(`🦹 Marca (ou responde) a vítima: *${ctx.config.prefixo}roubar @pessoa*`)
        if (alvoGrupo.usuarioId === ctx.usuarioId) return ctx.recusar('🤨 Roubar de si mesmo? Não.')

        const eu = obterUsuario(ctx.usuarioId, ctx.nome)
        const alvo = garantirUsuario(alvoGrupo.usuarioId)
        const meuClan = clanDe(ctx.usuarioId)
        const mencao = { mentions: [alvoGrupo.jid] }
        if (meuClan && clanDe(alvoGrupo.usuarioId)?.id === meuClan.id) return ctx.recusar('🛡️ Vocês são do mesmo clã! Nada de roubar os irmãos.')
        if (eu.moedas < 200) return ctx.recusar('🦹 Você precisa de pelo menos 200 🪙 na carteira pra pagar a multa se der errado.')
        if (alvo.moedas < MIN_ALVO) return ctx.recusar(`🦹 Não vale a pena: a carteira da vítima tem menos de ${MIN_ALVO} 🪙 (o banco não pode ser roubado).`)
        if (Date.now() - alvo.assaltado_em < PROTECAO) {
            return ctx.recusar({ text: `🚨 ${ctx.textoMencao(alvoGrupo.jid)} foi roubado há pouco e está sob proteção por mais ${formatarTempo(Math.ceil((alvo.assaltado_em + PROTECAO - Date.now()) / 1000))}.`, ...mencao })
        }

        const multa = limitar(Math.round(eu.moedas * 0.1), 100, 600)
        if (alvo.escudo_ate > Date.now()) {
            if (!transferir(ctx.usuarioId, alvoGrupo.usuarioId, multa)) return ctx.recusar('💸 Não deu pra concluir a tentativa.')
            ctx.confirmarEfeito()
            return ctx.responder({ text: `🛡️ ${ctx.textoMencao(alvoGrupo.jid)} está com escudo! Você tropeçou e deixou ${formatarMoedas(multa)} pra trás (foram pra vítima).`, ...mencao })
        }

        // a chance depende da diferença de nível (economia): mais experiente rouba melhor
        const chance = limitar(0.4 + 0.03 * (nivelDoXp(eu.xp) - nivelDoXp(alvo.xp)), 0.2, 0.6)
        if (Math.random() < chance) {
            const roubo = Math.min(1500, Math.floor(alvo.moedas * sortear(8, 20) / 100))
            if (!transferir(alvoGrupo.usuarioId, ctx.usuarioId, roubo)) return ctx.recusar('💸 Não deu pra concluir a tentativa.')
            ctx.confirmarEfeito()
            marcarAssaltado(alvoGrupo.usuarioId)
            return ctx.responder({ text: `🦹 *ROUBO BEM-SUCEDIDO!* (chance ${Math.round(chance * 100)}%)\nVocê levou ${formatarMoedas(roubo)} de ${ctx.textoMencao(alvoGrupo.jid)}!\n_Dica pra vítima: guarde no !banco ou compre um escudo._`, ...mencao })
        }
        if (!transferir(ctx.usuarioId, alvoGrupo.usuarioId, multa)) return ctx.recusar('💸 Não deu pra concluir a tentativa.')
        ctx.confirmarEfeito()
        await ctx.responder({ text: `🚓 *DEU RUIM!* (chance era ${Math.round(chance * 100)}%) ${ctx.textoMencao(alvoGrupo.jid)} te pegou no flagra.\nVocê pagou ${formatarMoedas(multa)} de indenização pra vítima.`, ...mencao })
    }
}
