import { obterUsuario } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'banco',
    apelidos: ['extrato', 'saldobanco'],
    descricao: 'Mostra sua carteira e o que está guardado no banco (o banco não pode ser roubado)',
    cooldown: 3,
    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        await ctx.responder([
            `╭━━━〔 🏦 *BANCO MONARCAS* 〕━━━⬣`,
            `┃ 👤 *${u.nome}*`,
            `┃ 👛 Carteira: ${formatarMoedas(u.moedas)}`,
            `┃ 🏦 No banco: ${formatarMoedas(u.banco)}`,
            `┃ 💰 Total: ${formatarMoedas(u.moedas + u.banco)}`,
            '┃',
            `┃ 💡 *${ctx.config.prefixo}depositar*, *${ctx.config.prefixo}sacar*, *${ctx.config.prefixo}rendimento*, *${ctx.config.prefixo}investir*`,
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'))
    }
}
