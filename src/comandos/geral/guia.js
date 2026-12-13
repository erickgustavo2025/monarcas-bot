export default {
    nome: 'guia',
    apelidos: ['tutorial', 'comecar', 'começar', 'rpg'],
    descricao: 'Guia rápido de como jogar: economia, herói, história, PvP, clãs e apostas',
    cooldown: 5,
    async executar(ctx) {
        const p = ctx.config.prefixo
        await ctx.responderComBotoes([
            '╭━━━〔 🗺️ *GUIA DO MONARCAS* 〕━━━⬣',
            '┃ *1. Dinheiro*',
            `┃ ${p}daily todo dia (dias seguidos rendem mais) · ${p}trabalhar · ${p}missoes`,
            `┃ Guarde no ${p}banco (não pode ser roubado) e rende com ${p}rendimento`,
            '┃',
            '┃ *2. Herói*',
            `┃ ${p}rpgcriar guerreiro|mago|arqueiro|ladino|clerigo`,
            `┃ ${p}batalhar e ${p}treinar pra subir de nível · ${p}lojarpg pra equipamentos`,
            `┃ ⚡ Energia: ${p}energia (recupera sozinha) · 🧪 poções na ${p}loja`,
            '┃',
            '┃ *3. História* (5 capítulos + Novo Jogo+)',
            `┃ ${p}historia · ${p}historia jogar (por turnos) · ${p}historia auto`,
            `┃ Na luta: ${p}atacar ${p}defender ${p}hab ${p}pocao ${p}auto`,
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
            { id: `${p}rpgcriar`, texto: '🐉 Criar herói' },
            { id: `${p}historia`, texto: '📖 História' },
            { id: `${p}missoes`, texto: '🎯 Missões' },
            { id: `${p}menu`, texto: '📂 Menu' }
        ])
    }
}
