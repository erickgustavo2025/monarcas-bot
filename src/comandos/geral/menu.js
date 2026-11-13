const NUMEROS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟']
const numero = (i) => NUMEROS[i] ?? `*${i + 1}.*`
const SEM_ACENTO = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function saudacao() {
    const hora = Number(new Date().toLocaleString('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }))
    if (hora < 5) return 'Boa madrugada'
    if (hora < 12) return 'Bom dia'
    if (hora < 18) return 'Boa tarde'
    return 'Boa noite'
}

function menuPrincipal(ctx, visiveis) {
    const { config, nome } = ctx
    const total = visiveis.reduce((s, c) => s + c.cmds.length, 0)
    const linhas = [
        `╭━━━〔 👑 *${config.nomeBot.toUpperCase()}* 〕━━━⬣`,
        `┃ 👋 ${saudacao()}, *${nome}*!`,
        `┃ 🧩 ${total} comandos disponíveis`,
        '┃',
        '┃ 📂 *Categorias disponíveis*',
        '┃'
    ]
    visiveis.forEach(({ info, cmds }, i) => linhas.push(`┃ ${numero(i)} ${info.emoji} ${info.nome} (${cmds.length})`))
    linhas.push(
        '┃',
        `┃ 💡 Responda com o *número* ou use *${config.prefixo}menu <categoria>*`,
        `┃ 🔎 *${config.prefixo}ajuda <comando>* mostra os detalhes`,
        '╰━━━━━━━━━━━━━━━━⬣'
    )
    return linhas.join('\n')
}

function menuCategoria(ctx, { info, cmds }) {
    return [
        `╭━━━〔 ${info.emoji} *${info.nome.toUpperCase()}* 〕━━━⬣`,
        '┃ 📜 *Comandos disponíveis*',
        '┃',
        ...cmds.map((c) => `┃ 🔥 ${c.nome}`),
        '┃',
        `┃ 💀 Use o prefixo *${ctx.config.prefixo}* antes do comando`,
        `┃ 🔎 *${ctx.config.prefixo}ajuda <comando>* explica cada um`,
        `┃ ↩️ *${ctx.config.prefixo}menu* volta pro início`,
        '╰━━━━━━━━━━━━━━━━⬣'
    ].join('\n')
}

export default {
    nome: 'menu',
    apelidos: ['comandos', 'start'],
    descricao: 'Mostra as categorias e os comandos do bot',
    uso: 'menu [categoria]',

    async executar(ctx) {
        const { registro, categorias, args } = ctx

        // só mostra categoria que tem comando
        const visiveis = Object.entries(categorias)
            .map(([id, info]) => ({ id, info, cmds: registro.lista.filter((c) => c.categoria === id) }))
            .filter((c) => c.cmds.length > 0)

        const pedido = args.join(' ').toLowerCase().trim()
        if (!pedido) {
            ctx.esperarNumeroDoMenu()
            return ctx.responder(menuPrincipal(ctx, visiveis))
        }

        const chave = SEM_ACENTO(pedido)
        const escolhida = /^\d+$/.test(pedido)
            ? visiveis[Number(pedido) - 1]
            : visiveis.find((c) => c.id === chave || SEM_ACENTO(c.info.nome) === chave || SEM_ACENTO(c.info.nome).startsWith(chave))

        if (!escolhida) {
            ctx.esperarNumeroDoMenu()
            return ctx.responder(`🤔 Não achei essa categoria. Manda *${ctx.config.prefixo}menu* pra ver as opções.`)
        }

        ctx.pararDeEsperarMenu()
        return ctx.responder(menuCategoria(ctx, escolhida))
    }
}
