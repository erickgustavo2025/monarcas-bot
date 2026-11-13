import { obterUsuario, posicaoNoRank, totalDeUsuarios } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'saldo',
    apelidos: ['carteira', 'bal', 'moedas'],
    descricao: 'Mostra quantas moedas você tem e sua posição no ranking',
    cooldown: 3,

    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const posicao = posicaoNoRank(u.moedas)
        await ctx.responder([
            '╭─❮ 👛 *CARTEIRA* ❯',
            `│ 👤 *${u.nome}*`,
            `│ 💰 ${formatarMoedas(u.moedas)}`,
            `│ 🏆 ${posicao}º de ${totalDeUsuarios()} no ranking`,
            '╰──────────────────',
            '',
            `💡 *${ctx.config.prefixo}daily* e *${ctx.config.prefixo}trabalhar* rendem mais moedas`
        ].join('\n'))
    }
}
