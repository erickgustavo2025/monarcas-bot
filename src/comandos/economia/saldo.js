import { obterUsuario, posicaoNoRank, totalDeUsuarios } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'saldo',
    apelidos: ['carteira', 'bal', 'moedas'],
    descricao: 'Mostra carteira, banco e posição no ranking de patrimônio',

    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const posicao = posicaoNoRank(u.moedas + u.banco)
        await ctx.responder([
            '╭─❮ 👛 *CARTEIRA* ❯',
            `│ 👤 *${u.nome}*`,
            `│ 💰 Carteira: ${formatarMoedas(u.moedas)}`,
            `│ 🏦 Banco: ${formatarMoedas(u.banco)} · Total: ${formatarMoedas(u.moedas + u.banco)}`,
            `│ 🏆 ${posicao}º de ${totalDeUsuarios()} no ranking`,
            '╰──────────────────',
            '',
            `💡 *${ctx.config.prefixo}daily* e *${ctx.config.prefixo}trabalhar* rendem mais moedas`
        ].join('\n'))
    }
}
