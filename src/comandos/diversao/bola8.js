import { escolher } from '../../util.js'

const RESPOSTAS = [
    '🟢 Com certeza!', '🟢 Sem dúvida nenhuma.', '🟢 Pode apostar que sim.', '🟢 Tudo indica que sim.', '🟢 Sim!',
    '🟡 Talvez... pergunta de novo mais tarde.', '🟡 Não consigo prever agora.', '🟡 Concentre-se e pergunte outra vez.',
    '🔴 Não conte com isso.', '🔴 Minha resposta é não.', '🔴 Muito duvidoso.', '🔴 Nem pensar!'
]

export default {
    nome: 'bola8',
    apelidos: ['8ball', 'pergunta8', 'oraculo'],
    descricao: 'Faz uma pergunta de sim ou não pra bola 8 mágica',
    uso: 'bola8 sua pergunta?',
    cooldown: 4,

    async executar(ctx) {
        const pergunta = ctx.args.join(' ')
        if (!pergunta) return ctx.responder(`🎱 Faz uma pergunta: *${ctx.config.prefixo}bola8 vou passar na prova?*`)
        await ctx.responder(`🎱 *${pergunta}*\n\n${escolher(RESPOSTAS)}`)
    }
}
