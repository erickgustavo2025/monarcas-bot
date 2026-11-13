import { escolher } from '../../util.js'

export default {
    nome: 'quem',
    apelidos: ['quemseria', 'who'],
    descricao: 'Escolhe quem do grupo mais combina com a frase (zoeira)',
    uso: 'quem é o mais atrasado?',
    soGrupo: true,
    cooldown: 5,

    async executar(ctx) {
        const frase = ctx.args.join(' ').replace(/\?+$/, '')
        if (!frase) return ctx.responder(`🔮 Faz a pergunta: *${ctx.config.prefixo}quem é o mais atrasado?*`)
        const escolhido = escolher(await ctx.membros()).id
        await ctx.responder({ text: `🔮 *Quem ${frase}?*\n\nTodas as evidências apontam pra ${ctx.textoMencao(escolhido)}!`, mentions: [escolhido] })
    }
}
