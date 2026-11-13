export default {
    nome: 'hidetag',
    apelidos: ['avisar', 'recado'],
    descricao: 'Manda um recado que notifica todo mundo, sem mostrar a lista de marcações',
    uso: 'hidetag mensagem',
    soAdmin: true,
    cooldown: 60,

    async executar(ctx) {
        const texto = ctx.args.join(' ')
        if (!texto) return ctx.responder(`📣 Escreve o recado: *${ctx.config.prefixo}hidetag reunião às 20h*`)
        const meta = await ctx.grupo()
        await ctx.enviar({ text: texto, mentions: meta.participants.map((p) => p.id) })
    }
}
