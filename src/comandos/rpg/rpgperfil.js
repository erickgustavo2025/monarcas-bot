import { CLASSES, carregarHeroi, statsDe, xpParaProximo, ARMAS, ARMADURAS, descreverAcessorio, guardar, energiaMax, nivelDoClan } from '../../rpg.js'
import { HABILIDADES } from '../../combate.js'
import { CAPITULOS } from '../../historia.js'
import { clanDe } from '../../banco.js'
import { pocoesDe } from '../../rpg.js'
import { cartaoHeroi } from '../../cartoes.js'

const barra = (parte, total, n = 10) => '█'.repeat(Math.max(0, Math.min(n, Math.round((parte / total) * n)))).padEnd(n, '░')

export default {
    nome: 'rpgperfil',
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['perfilrpg', 'heroi'],
    descricao: 'Ficha completa do seu herói: atributos, equipamentos, habilidade, história, PvP e energia',
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Você ainda não tem herói. Use *${ctx.config.prefixo}rpg*.`)
        guardar(h)
        const s = statsDe(h); const c = CLASSES[h.classe]; const hab = HABILIDADES[h.classe]
        const clan = clanDe(ctx.usuarioId)
        const ficha = [
            `╭━━━〔 ⚔️ *HERÓI* 〕━━━⬣`,
            `┃ 👤 ${ctx.nome} — ${h.classe}${clan ? ` [${clan.tag}]` : ''}`,
            `┃ ⭐ Nível *${h.nivel}*${h.renascimentos ? ` · ✨ ★${h.renascimentos}` : ''}  ${barra(h.xp, xpParaProximo(h.nivel))} ${h.xp}/${xpParaProximo(h.nivel)}`,
            `┃ ❤️ ${h.hp}/${s.hpMax}  ${barra(h.hp, s.hpMax)}`,
            `┃ ⚔️ Ataque ${s.atk} · 🛡️ Defesa ${s.def} · 💥 Crítico ${Math.round(s.crit * 100)}%`,
            `┃ ⚡ Energia ${h.energia}/${energiaMax(h)} · 🧪 ${pocoesDe(ctx.usuarioId)} poções`,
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
        ].join('\n')
        // o cartão do herói em cima e atalhos pro que dá pra fazer
        const imagem = await cartaoHeroi({
            nome: ctx.nome, classe: h.classe, emoji: c.emoji, nivel: h.nivel, renascimentos: h.renascimentos ?? 0, hp: h.hp, hpMax: s.hpMax, xp: h.xp, xpMax: xpParaProximo(h.nivel),
            energia: h.energia, energiaMax: energiaMax(h), atk: s.atk, def: s.def, crit: s.crit, clan: clan?.tag,
            arma: ARMAS.find((a) => a[0] === h.arma)[1], armadura: ARMADURAS.find((a) => a[0] === h.armadura)[1],
            acessorio: h.acessorio ? descreverAcessorio(h.acessorio).replace(/^\S+\s/, '').replace(/\s*\(.*\)$/, '') : undefined
        })
        const p = ctx.config.prefixo
        await ctx.responderComBotoes(ficha, [
            { id: `${p}rpg`, texto: '▶️ Jogar' },
            { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' },
            { id: `${p}rpg jornada`, texto: '📈 Jornada' },
            { id: `${p}lojarpg`, texto: '⚒️ Ferreira' },
            { id: `${p}mochila`, texto: '🎒 Mochila' }
        ], { imagem })
    }
}
