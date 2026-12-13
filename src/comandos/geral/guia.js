export default {
    nome: 'guia',
    apelidos: ['tutorial', 'comecar', 'começar'],
    descricao: 'Guia rápido de como jogar: economia, RPG, PvP, clãs e apostas',
    async executar(ctx) {
        const p = ctx.config.prefixo
        await ctx.responderComBotoes([
            '╭━━━〔 🗺️ *GUIA DO MONARCAS* 〕━━━⬣',
            '┃ *1. Dinheiro*',
            `┃ ${p}daily todo dia (dias seguidos rendem mais) · ${p}trabalhar · ${p}missoes`,
            `┃ Guarde no ${p}banco (não pode ser roubado) e rende com ${p}rendimento`,
            '┃',
            '┃ *2. RPG* (tudo pelos botões)',
            `┃ ${p}rpg — crie seu herói e o Ancião te ensina, com prêmios`,
            '┃ Cace monstros, faça as missões e vença o chefe de cada região',
            `┃ ⚡ Energia recupera sozinha · 🧪 poções na ${p}loja · ⚒️ armas no ${p}lojarpg`,
            '┃',
            '┃ *3. Chefes e baús*',
            '┃ O chefe é por turnos: atacar, defender, habilidade, poção ou automático',
            `┃ Chefes dão baús: ${p}bau · acessórios: ${p}equipar`,
            '┃',
            '┃ *4. PvP e apostas*',
            `┃ ${p}pvp @pessoa [aposta] · ${p}rankpvp`,
            `┃ ${p}apostar @pessoa 500 (cara ou coroa) · ${p}rinha 200 · ${p}blackjack · ${p}crash`,
            '┃',
            '┃ *5. Clãs*',
            `┃ ${p}clan criar TAG Nome · ${p}clan convidar @pessoa · ${p}clans`,
            '┃ Clã com nível alto dá até +18% de moedas e XP',
            '┃',
            `┃ 🏅 ${p}perfil · ${p}conquistas · ${p}menu pra ver tudo`,
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'), [
            { id: `${p}daily`, texto: '💰 Daily' },
            { id: `${p}rpg`, texto: '🐉 RPG' },
            { id: `${p}missoes`, texto: '🎯 Missões' },
            { id: `${p}menu`, texto: '📂 Menu' }
        ])
    }
}
