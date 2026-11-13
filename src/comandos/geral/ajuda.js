import { formatarTempo } from '../../util.js'

export default {
    nome: 'ajuda',
    apelidos: ['help', 'como', 'comando'],
    descricao: 'Explica um comando: o que faz, como usar e apelidos',
    uso: 'ajuda comando',
    cooldown: 2,

    async executar(ctx) {
        const nome = ctx.args[0]?.toLowerCase().replace(/^[!-]/, '')
        if (!nome) return ctx.responder(`🔎 Qual comando? Ex: *${ctx.config.prefixo}ajuda s*\nVeja a lista com *${ctx.config.prefixo}menu*.`)
        const cmd = ctx.registro.comandos.get(nome)
        if (!cmd) return ctx.responder(`🤔 Não existe o comando *${nome}*. Veja a lista com *${ctx.config.prefixo}menu*.`)

        const p = ctx.config.prefixo
        const cat = ctx.categorias[cmd.categoria]
        const exige = [cmd.soAdmin && '👮 só admins do grupo', cmd.botAdmin && '🤖 o bot precisa ser admin', cmd.soGrupo && !cmd.soAdmin && '👥 só em grupo'].filter(Boolean)
        await ctx.responder([
            `╭━━━〔 🔎 *${p}${cmd.nome.toUpperCase()}* 〕━━━⬣`,
            `┃ ${cat?.emoji ?? ''} Categoria: ${cat?.nome ?? cmd.categoria}`,
            `┃ 📝 ${cmd.descricao}`,
            `┃ ⌨️ Uso: *${p}${cmd.uso ?? cmd.nome}*`,
            ...(cmd.apelidos.length ? [`┃ 🔁 Apelidos: ${cmd.apelidos.map((a) => p + a).join(', ')}`] : []),
            ...(cmd.cooldown ? [`┃ ⏳ Espera: ${formatarTempo(cmd.cooldown)}`] : []),
            ...exige.map((e) => `┃ ${e}`),
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'))
    }
}
