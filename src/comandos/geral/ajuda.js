import { formatarTempo } from '../../util.js'

export default {
    nome: 'ajuda',
    apelidos: ['help', 'como', 'comando'],
    descricao: 'Explica um comando: o que faz, como usar e apelidos',
    uso: 'ajuda comando',

    async executar(ctx) {
        const nome = ctx.args[0]?.toLowerCase().replace(/^[!-]/, '')
        const menu = { id: `${ctx.config.prefixo}menu`, texto: '📂 Menu' }
        if (!nome) return ctx.responderComBotoes(`🔎 Qual comando? Ex: *${ctx.config.prefixo}ajuda s*\nVeja a lista com *${ctx.config.prefixo}menu*.`, [menu])
        const cmd = ctx.registro.comandos.get(nome)
        if (!cmd) return ctx.responderComBotoes(`🤔 Não existe o comando *${nome}*. Veja a lista com *${ctx.config.prefixo}menu*.`, [menu])

        const p = ctx.config.prefixo
        const cat = ctx.categorias[cmd.categoria]
        const exige = [cmd.soAdmin && '👮 só admins do grupo', cmd.botAdmin && '🤖 o bot precisa ser admin', cmd.soGrupo && !cmd.soAdmin && '👥 só em grupo'].filter(Boolean)
        // comando que funciona sem nada depois do nome ganha o botão "Usar agora"
        const semArgumento = !cmd.uso || cmd.uso === cmd.nome
        const botoes = [
            ...(semArgumento && !cmd.soAdmin ? [{ id: `${p}${cmd.nome}`, texto: `▶️ Usar ${p}${cmd.nome}` }] : []),
            ...(cat ? [{ id: `${p}menu ${cat.nome}`, texto: `${cat.emoji} Mais de ${cat.nome}` }] : []),
            { id: `${p}menu`, texto: '📂 Menu' }
        ]
        await ctx.responderComBotoes([
            `╭━━━〔 🔎 *${p}${cmd.nome.toUpperCase()}* 〕━━━⬣`,
            `┃ ${cat?.emoji ?? ''} Categoria: ${cat?.nome ?? cmd.categoria}`,
            `┃ 📝 ${cmd.descricao}`,
            `┃ ⌨️ Uso: *${p}${cmd.uso ?? cmd.nome}*`,
            ...(cmd.apelidos.length ? [`┃ 🔁 Apelidos: ${cmd.apelidos.map((a) => p + a).join(', ')}`] : []),
            ...(cmd.cooldown ? [`┃ ⏳ Espera: ${formatarTempo(cmd.cooldown)}`] : []),
            ...exige.map((e) => `┃ ${e}`),
            ...(cmd.oculto && cmd.categoria === 'rpg' ? ['┃', `┃ 🐉 Dica: o RPG agora fica todo em *${p}rpg*, pelos botões`] : []),
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'), cmd.oculto && cmd.categoria === 'rpg' ? [{ id: `${p}rpg`, texto: '🐉 Abrir o !rpg' }, ...botoes].slice(0, 3) : botoes)
    }
}
