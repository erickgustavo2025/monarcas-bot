export default {
    nome: 'marcar',
    apelidos: ['todos', 'everyone', 'tagall'],
    descricao: 'Marca todo mundo do grupo, com uma mensagem opcional',
    uso: 'marcar [mensagem]',
    soAdmin: true,
    cooldown: 60,

    async executar(ctx) {
        const meta = await ctx.grupo()
        const jids = meta.participants.map((p) => p.id)
        const aviso = ctx.args.join(' ') || 'Atenção, pessoal!'
        const lista = jids.map((j) => `➤ ${ctx.textoMencao(j)}`).join('\n')
        await ctx.enviar({ text: `📢 *${aviso}*\n\n${lista}`, mentions: jids })
    }
}
