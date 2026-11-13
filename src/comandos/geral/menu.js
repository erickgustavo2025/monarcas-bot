const NUMEROS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟']

function saudacao() {
    const hora = Number(new Date().toLocaleString('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }))
    if (hora < 5) return 'Boa madrugada'
    if (hora < 12) return 'Bom dia'
    if (hora < 18) return 'Boa tarde'
    return 'Boa noite'
}

function menuPrincipal(ctx, visiveis) {
    const { config, nome } = ctx
    const linhas = [
        '╭━━━━━━━━━━━━━━━━━━╮',
        `┃  👑 *${config.nomeBot.toUpperCase()}* 👑`,
        '╰━━━━━━━━━━━━━━━━━━╯',
        '',
        `${saudacao()}, *${nome}*! 👋`,
        'Escolhe uma categoria:',
        '',
        '╭─❮ 📂 *CATEGORIAS* ❯'
    ]
    visiveis.forEach(({ info, cmds }, i) => {
        linhas.push('│')
        linhas.push(`│ ${NUMEROS[i]} ${info.emoji} *${info.nome}*`)
        linhas.push(`│     _${info.descricao} · ${cmds.length} ${cmds.length === 1 ? 'comando' : 'comandos'}_`)
    })
    linhas.push('╰──────────────────')
    linhas.push('')
    linhas.push('💬 *Responde com o número* da categoria')
    linhas.push(`📌 ou usa *${config.prefixo}menu jogos*`)
    return linhas.join('\n')
}

function menuCategoria(ctx, { info, cmds }) {
    const { config } = ctx
    const linhas = [
        '╭━━━━━━━━━━━━━━━━━━╮',
        `┃  ${info.emoji} *${info.nome.toUpperCase()}*`,
        '╰━━━━━━━━━━━━━━━━━━╯',
        ''
    ]
    for (const cmd of cmds) {
        const apelidos = cmd.apelidos.length ? ` _(${cmd.apelidos.map((a) => config.prefixo + a).join(', ')})_` : ''
        linhas.push(`➤ *${config.prefixo}${cmd.uso || cmd.nome}*${apelidos}`)
        linhas.push(`   ${cmd.descricao}`)
        linhas.push('')
    }
    linhas.push(`↩️ *${config.prefixo}menu* pra voltar`)
    return linhas.join('\n')
}

export default {
    nome: 'menu',
    apelidos: ['help', 'ajuda', 'comandos'],
    descricao: 'Mostra todas as categorias e comandos',
    uso: 'menu [categoria]',

    async executar(ctx) {
        const { registro, categorias, args } = ctx

        // só mostra categoria que tem comando
        const visiveis = Object.entries(categorias)
            .map(([id, info]) => ({ id, info, cmds: registro.lista.filter((c) => c.categoria === id) }))
            .filter((c) => c.cmds.length > 0)

        const pedido = args[0]?.toLowerCase()
        if (!pedido) {
            ctx.esperarNumeroDoMenu()
            return ctx.responder(menuPrincipal(ctx, visiveis))
        }

        const escolhida = /^\d+$/.test(pedido)
            ? visiveis[Number(pedido) - 1]
            : visiveis.find((c) => c.id === pedido || c.info.nome.toLowerCase() === pedido)

        if (!escolhida) {
            ctx.esperarNumeroDoMenu()
            return ctx.responder(`🤔 Não achei essa categoria. Manda *${ctx.config.prefixo}menu* pra ver as opções.`)
        }

        ctx.pararDeEsperarMenu()
        return ctx.responder(menuCategoria(ctx, escolhida))
    }
}
