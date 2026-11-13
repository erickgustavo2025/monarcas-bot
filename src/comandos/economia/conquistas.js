import { CONQUISTAS } from '../../conquistas.js'
import { conquistasDe } from '../../banco.js'

export default {
    nome: 'conquistas',
    apelidos: ['achievements', 'trofeus', 'medalhas'],
    descricao: 'Suas conquistas e as que faltam (cada uma dá moedas)',
    cooldown: 5,
    async executar(ctx) {
        const tenho = new Set(conquistasDe(ctx.usuarioId).map((c) => c.id))
        const linhas = CONQUISTAS.map(([id, emoji, nome, como, recompensa]) =>
            tenho.has(id) ? `┃ ${emoji} *${nome}* ✅` : `┃ 🔒 ${nome} — _${como}_ (${recompensa.toLocaleString('pt-BR')} 🪙)`)
        await ctx.responder([`╭━━━〔 🏅 *CONQUISTAS* ${tenho.size}/${CONQUISTAS.length} 〕━━━⬣`, ...linhas, '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}
