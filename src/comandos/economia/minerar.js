import { obterUsuario, mudarMoedas, quantidadeDoItem } from '../../banco.js'
import { formatarMoedas, sortear, escolher } from '../../util.js'

const ACHADOS = [
    ['pedaços de carvão', 0.9], ['ferro enferrujado', 1], ['cristais azuis', 1.3], ['uma pepita de ouro', 1.8], ['um diamante bruto', 2.5]
]

export default {
    nome: 'minerar',
    apelidos: ['mine', 'cavar'],
    descricao: 'Minera e ganha de 150 a 400 moedas (precisa de picareta, a cada 20 min)',
    cooldown: 20 * 60,

    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        if (quantidadeDoItem(ctx.usuarioId, 'picareta') < 1) {
            return ctx.recusar(`⛏️ Você precisa de uma *picareta*! Compre com *${ctx.config.prefixo}comprar picareta*.`)
        }
        const [achado, bonus] = escolher(ACHADOS)
        const ganho = Math.round(sortear(150, 400) * bonus / 1.3)
        if (!mudarMoedas(ctx.usuarioId, ganho)) return ctx.recusar('💸 Não deu pra concluir a mineração.')
        ctx.confirmarEfeito()
        await ctx.progredir('coleta')
        await ctx.responder(`⛏️ *MINERAÇÃO*\n\nVocê encontrou ${achado}!\n+${formatarMoedas(ganho)}\n💰 Saldo: ${formatarMoedas(u.moedas + ganho)}`)
    }
}
