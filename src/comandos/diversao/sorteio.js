import { escolher } from '../../util.js'

export default {
    nome: 'sorteio',
    apelidos: ['sortear', 'rifa'],
    descricao: 'Sorteia alguém do grupo',
    uso: 'sorteio [motivo]',
    soGrupo: true,
    cooldown: 5,

    async executar(ctx) {
        const ganhador = escolher(await ctx.membros()).id
        const motivo = ctx.args.join(' ')
        await ctx.responder({ text: `🎉 *SORTEIO*${motivo ? `\n_${motivo}_` : ''}\n\n🏆 O sorteado foi ${ctx.textoMencao(ganhador)}!`, mentions: [ganhador] })
    }
}
