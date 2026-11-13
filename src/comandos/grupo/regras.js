import { lerConfigGrupo } from '../../banco.js'

export default {
    nome: 'regras',
    apelidos: ['rules'],
    descricao: 'Mostra as regras do grupo',
    soGrupo: true,
    cooldown: 10,

    async executar(ctx) {
        const regras = lerConfigGrupo(ctx.jid, 'regras')
        if (!regras) return ctx.responder(`📜 Esse grupo ainda não tem regras. Admin, use *${ctx.config.prefixo}setregras texto*.`)
        await ctx.responder(`📜 *REGRAS DO GRUPO*\n\n${regras}`)
    }
}
