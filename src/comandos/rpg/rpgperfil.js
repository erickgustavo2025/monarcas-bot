import { CLASSES, carregarHeroi, statsDe, xpParaProximo, ARMAS, ARMADURAS, descreverAcessorio, guardar, ENERGIA_MAX, nivelDoClan } from '../../rpg.js'
import { HABILIDADES } from '../../combate.js'
import { CAPITULOS } from '../../historia.js'
import { clanDe } from '../../banco.js'
import { pocoesDe } from '../../rpg.js'

const barra = (parte, total, n = 10) => '█'.repeat(Math.max(0, Math.min(n, Math.round((parte / total) * n)))).padEnd(n, '░')

export default {
    nome: 'rpgperfil',
    apelidos: ['perfilrpg', 'heroi'],
    descricao: 'Ficha completa do seu herói: atributos, equipamentos, habilidade, história, PvP e energia',
    cooldown: 3,
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Você ainda não tem herói. Use *${ctx.config.prefixo}rpgcriar*.`)
        guardar(h)
        const s = statsDe(h); const c = CLASSES[h.classe]; const hab = HABILIDADES[h.classe]
        const clan = clanDe(ctx.usuarioId)
        await ctx.responder([
            `╭━━━〔 ${c.emoji} *HERÓI* 〕━━━⬣`,
            `┃ 👤 ${ctx.nome} — ${h.classe}${clan ? ` [${clan.tag}]` : ''}`,
            `┃ ⭐ Nível *${h.nivel}*  ${barra(h.xp, xpParaProximo(h.nivel))} ${h.xp}/${xpParaProximo(h.nivel)}`,
            `┃ ❤️ ${h.hp}/${s.hpMax}  ${barra(h.hp, s.hpMax)}`,
            `┃ ⚔️ Ataque ${s.atk} · 🛡️ Defesa ${s.def} · 💥 Crítico ${Math.round(s.crit * 100)}%`,
            `┃ ⚡ Energia ${h.energia}/${ENERGIA_MAX} · 🧪 ${pocoesDe(ctx.usuarioId)} poções`,
            '┃',
            `┃ 🗡️ ${ARMAS.find((a) => a[0] === h.arma)[1]}`,
            `┃ 🥋 ${ARMADURAS.find((a) => a[0] === h.armadura)[1]}`,
            `┃ 💍 ${h.acessorio ? descreverAcessorio(h.acessorio) : 'sem acessório'}`,
            `┃ ${hab.emoji} *${hab.nome}* (${hab.custo} mana): ${hab.desc}`,
            '┃',
            `┃ 📖 História: cap. ${h.capitulo} (${CAPITULOS[h.capitulo - 1].titulo}), fase ${h.fase}/5${h.ciclo ? ` · NG+${h.ciclo}` : ''}`,
            `┃ 🤺 PvP: *${h.rating}* de rating (${h.pvp_v}V/${h.pvp_d}D)`,
            `┃ 🏆 PvE: ${h.vitorias} vitórias · ${h.derrotas} derrotas`,
            ...(clan ? [`┃ 🛡️ Clã ${clan.nome} nv ${nivelDoClan(clan.xp)}`] : []),
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'))
    }
}
