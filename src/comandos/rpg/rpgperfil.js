import { CLASSES, carregarHeroi, statsDe, xpParaProximo, ARMAS, ARMADURAS } from '../../rpg.js'

const barra = (parte, total, n = 10) => '█'.repeat(Math.max(0, Math.min(n, Math.round((parte / total) * n)))).padEnd(n, '░')

export default {
    nome: 'rpgperfil',
    apelidos: ['perfilrpg', 'heroi'],
    descricao: 'Mostra seu herói: nível, vida, ataque, defesa e equipamentos',
    cooldown: 3,
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Você ainda não tem herói. Use *${ctx.config.prefixo}rpgcriar*.`)
        const s = statsDe(h); const c = CLASSES[h.classe]
        const arma = ARMAS.find((a) => a[0] === h.arma)[1]; const arm = ARMADURAS.find((a) => a[0] === h.armadura)[1]
        await ctx.responder([
            `╭━━━〔 ${c.emoji} *HERÓI* 〕━━━⬣`,
            `┃ 👤 ${ctx.nome} — ${h.classe}`,
            `┃ ⭐ Nível *${h.nivel}*  ${barra(h.xp, xpParaProximo(h.nivel))} ${h.xp}/${xpParaProximo(h.nivel)}`,
            `┃ ❤️ ${h.hp}/${s.hpMax}  ${barra(h.hp, s.hpMax)}`,
            `┃ ⚔️ Ataque ${s.atk}   🛡️ Defesa ${s.def}`,
            `┃ 🗡️ ${arma}`,
            `┃ 🥋 ${arm}`,
            `┃ 🏆 ${h.vitorias} vitórias · 💀 ${h.derrotas} derrotas`,
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'))
    }
}
