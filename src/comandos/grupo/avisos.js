import { avisosDe } from '../../banco.js'

export default {
    nome: 'avisos',
    apelidos: ['warns'],
    descricao: 'Mostra quantos avisos alguém tem (sem marcar, mostra os seus)',
    uso: 'avisos [@pessoa]',
    soGrupo: true,
    cooldown: 3,

    async executar(ctx) {
        const [alvo] = await ctx.alvos()
        const id = alvo?.usuarioId ?? ctx.usuarioId
        const jid = alvo?.jid ?? ctx.m.key.participant
        await ctx.responder({ text: `⚠️ ${ctx.textoMencao(jid)} tem *${avisosDe(ctx.jid, id)}/3* avisos.`, mentions: [jid] })
    }
}
