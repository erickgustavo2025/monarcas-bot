import { obterUsuario, depositar } from '../../banco.js'
import { formatarMoedas, lerQuantia } from '../../util.js'

export default {
    nome: 'depositar',
    apelidos: ['dep', 'guardar'],
    descricao: 'Guarda moedas no banco, protegidas de roubo',
    uso: 'depositar valor|tudo',
    cooldown: 3,
    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const valor = lerQuantia(ctx.args[0], u.moedas)
        if (!(valor > 0)) return ctx.responder(`🏦 Use: *${ctx.config.prefixo}depositar 500* (ou *tudo*).`)
        if (valor > u.moedas) return ctx.responder(`💸 Na carteira você só tem ${formatarMoedas(u.moedas)}.`)
        depositar(ctx.usuarioId, valor)
        await ctx.responder(`🏦 Depositou ${formatarMoedas(valor)}.\n👛 Carteira: ${formatarMoedas(u.moedas - valor)} · 🏦 Banco: ${formatarMoedas(u.banco + valor)}`)
    }
}
