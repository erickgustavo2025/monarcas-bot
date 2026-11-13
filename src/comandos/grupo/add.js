export default {
    nome: 'add',
    apelidos: ['adicionar'],
    descricao: 'Adiciona um número ao grupo (com DDI e DDD, só números)',
    uso: 'add 5511999999999',
    soAdmin: true,
    botAdmin: true,
    cooldown: 10,

    async executar(ctx) {
        const numeros = ctx.args.map((a) => a.replace(/\D/g, '')).filter((n) => n.length >= 10 && n.length <= 15)
        if (!numeros.length) return ctx.responder(`➕ Manda o número completo, só dígitos:\n*${ctx.config.prefixo}add 5511999999999*`)

        const resultado = await ctx.sock.groupParticipantsUpdate(ctx.jid, numeros.map((n) => `${n}@s.whatsapp.net`), 'add')
        ctx.esquecerGrupo()
        const linhas = resultado.map((r) => {
            const numero = String(r.jid ?? r.content?.attrs?.jid ?? '').split('@')[0]
            if (String(r.status) === '200') return `✅ ${numero} adicionado`
            if (String(r.status) === '403') return `📨 ${numero}: privacidade bloqueia, mandei convite`
            if (String(r.status) === '409') return `ℹ️ ${numero} já está no grupo`
            return `❌ ${numero}: não consegui (código ${r.status})`
        })
        await ctx.responder(linhas.join('\n') || '✅ Pronto.')
    }
}
