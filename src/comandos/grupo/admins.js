import { participanteEhAdmin } from '../../grupo.js'

export default {
    nome: 'admins',
    apelidos: ['adms', 'administradores'],
    descricao: 'Lista e chama os admins do grupo',
    soGrupo: true,
    cooldown: 15,

    async executar(ctx) {
        const meta = await ctx.grupo()
        const jids = meta.participants.filter(participanteEhAdmin).map((p) => p.id)
        const lista = jids.map((j) => `➤ ${ctx.textoMencao(j)}`).join('\n')
        await ctx.enviar({ text: `🛡️ *Admins do grupo* (${jids.length})\n\n${lista}`, mentions: jids })
    }
}
