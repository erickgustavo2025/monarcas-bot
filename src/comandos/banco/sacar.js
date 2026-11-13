import { obterUsuario, sacar } from '../../banco.js'
import { formatarMoedas, lerQuantia } from '../../util.js'

export default {
    nome: 'sacar',
    apelidos: ['saque', 'retirar'],
    descricao: 'Tira moedas do banco para a carteira',
    uso: 'sacar valor|tudo',
    cooldown: 3,
    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const valor = lerQuantia(ctx.args[0], u.banco)
        if (!(valor > 0)) return ctx.responder(`🏦 Use: *${ctx.config.prefixo}sacar 500* (ou *tudo*).`)
        if (valor > u.banco) return ctx.responder(`💸 No banco você só tem ${formatarMoedas(u.banco)}.`)
        sacar(ctx.usuarioId, valor)
        await ctx.responder(`🏦 Sacou ${formatarMoedas(valor)}.\n👛 Carteira: ${formatarMoedas(u.moedas + valor)} · 🏦 Banco: ${formatarMoedas(u.banco - valor)}`)
    }
}
