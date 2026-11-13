import { obterUsuario, posicaoNoRank, nivelDoXp, xpDoNivel, listarInventario } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

const barra = (parte, total, tamanho = 10) => {
    const cheio = Math.max(0, Math.min(tamanho, Math.round((parte / total) * tamanho)))
    return '█'.repeat(cheio) + '░'.repeat(tamanho - cheio)
}

export default {
    nome: 'perfil',
    apelidos: ['profile', 'nivel', 'xp', 'eu'],
    descricao: 'Seu perfil: nível, XP, moedas e posição no ranking',
    cooldown: 5,

    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const nivel = nivelDoXp(u.xp)
        const base = xpDoNivel(nivel)
        const proximo = xpDoNivel(nivel + 1)
        const itens = listarInventario(ctx.usuarioId).reduce((s, i) => s + i.qtd, 0)
        const escudo = u.escudo_ate > Date.now() ? '🛡️ protegido' : '—'

        await ctx.responder([
            '╭─❮ 🪪 *PERFIL* ❯',
            `│ 👤 *${u.nome}*`,
            ...(u.bio ? [`│ 💭 _${u.bio}_`] : []),
            '│',
            `│ ⭐ Nível *${nivel}*`,
            `│ ${barra(u.xp - base, proximo - base)} ${u.xp - base}/${proximo - base} XP`,
            `│ 💰 ${formatarMoedas(u.moedas)}`,
            `│ 🏆 ${posicaoNoRank(u.moedas)}º no ranking de moedas`,
            `│ 🎒 ${itens} ${itens === 1 ? 'item' : 'itens'} · ${escudo}`,
            '╰──────────────────'
        ].join('\n'))
    }
}
