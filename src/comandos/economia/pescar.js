import { obterUsuario, mudarMoedas, quantidadeDoItem } from '../../banco.js'
import { formatarMoedas, sortear, escolher } from '../../util.js'

const PEIXES = ['uma sardinha 🐟', 'um tucunaré 🐠', 'um atum 🐟', 'um peixe-espada ⚔️🐟', 'uma tilápia 🐟', 'um salmão 🍣']
const LIXO = ['uma bota velha 🥾', 'uma lata enferrujada 🥫', 'um pneu 🛞']

export default {
    nome: 'pescar',
    apelidos: ['fish', 'pesca'],
    descricao: 'Pesca e ganha moedas (precisa de vara, a cada 15 min). Às vezes só vem lixo',
    cooldown: 15 * 60,

    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        if (quantidadeDoItem(ctx.usuarioId, 'vara') < 1) {
            return ctx.recusar(`🎣 Você precisa de uma *vara de pesca*! Compre com *${ctx.config.prefixo}comprar vara*.`)
        }
        if (Math.random() < 0.2) {
            // Pescar lixo também é uma tentativa válida (não repetir o sorteio em falha de envio).
            ctx.confirmarEfeito()
            await ctx.responder(`🎣 Você pescou ${escolher(LIXO)}... Nada de moedas dessa vez 😅`)
            return ctx.progredir('coleta')
        }
        const ganho = sortear(100, 300)
        if (!mudarMoedas(ctx.usuarioId, ganho)) return ctx.recusar('💸 Não deu pra concluir a pescaria.')
        ctx.confirmarEfeito()
        await ctx.responder(`🎣 *PESCARIA*\n\nVocê pescou ${escolher(PEIXES)}!\n+${formatarMoedas(ganho)}\n💰 Saldo: ${formatarMoedas(u.moedas + ganho)}`)
        await ctx.progredir('coleta')
    }
}
