import { semOBot } from '../../grupo.js'

export default {
    nome: 'marcar',
    apelidos: ['todos', 'everyone', 'tagall'],
    descricao: 'Marca todo mundo do grupo, com uma mensagem opcional',
    uso: 'marcar [mensagem]',
    soAdmin: true,

    async executar(ctx) {
        const meta = await ctx.grupo()
        const jids = semOBot(ctx.sock, meta).map((p) => p.id)
        const aviso = ctx.args.join(' ') || 'Atenção, pessoal!'
        const lista = jids.map((j) => `➤ ${ctx.textoMencao(j)}`).join('\n')
        await ctx.enviar({ text: `📢 *${aviso}*\n\n${lista}`, mentions: jids })
    }
}
