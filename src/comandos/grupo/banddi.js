import { quemEhQuem, emLotes, confirmou, resumoDoLote, numeroDe, lerDdi } from '../../massa.js'

// Remove os membros (não admins) de um país pelo DDI: "!banddi +1" tira os números dos EUA/Canadá.
// Quem aparece só com LID (sem número) não dá pra saber o país, então fica de fora.
export default {
    nome: 'banddi',
    apelidos: ['removerddi', 'ddi'],
    descricao: 'Remove do grupo os membros de um DDI (ex.: +1). Admins ficam',
    uso: 'banddi +DDI',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        const p = ctx.config.prefixo
        const ddi = lerDdi(ctx.args[0])
        if (!ddi) return ctx.responder(`🌍 Diga o DDI: *${p}banddi +1* remove os números que começam com +1 (admins ficam).`)
        const { membros } = quemEhQuem(await ctx.grupo(), ctx.sock, ctx.idsDoUsuario)
        const alvos = membros.filter((x) => numeroDe(x)?.startsWith(ddi))
        const semNumero = membros.filter((x) => !numeroDe(x)).length
        const obs = semNumero ? `\n_${semNumero} ${semNumero === 1 ? 'membro aparece' : 'membros aparecem'} sem número (só LID) e não ${semNumero === 1 ? 'entra' : 'entram'} na conta._` : ''
        if (!alvos.length) return ctx.responder(`🌍 Ninguém com DDI *+${ddi}* pra remover.${obs}`)

        const comando = `${p}banddi +${ddi}`
        const pergunta = `🌍 *Remover ${alvos.length} ${alvos.length === 1 ? 'número' : 'números'} +${ddi}?*\n\n${alvos.slice(0, 10).map((x) => `◦ +${numeroDe(x)}`).join('\n')}${alvos.length > 10 ? `\n...e mais ${alvos.length - 10}` : ''}${obs}`
        if (!(await confirmou(ctx, `banddi_${ddi}`, ctx.args[1], { pergunta, comando }))) return
        await ctx.responder(`🌍 Removendo ${alvos.length}, aos poucos...`)
        const r = await emLotes(ctx.sock, ctx.jid, alvos.map((x) => x.id), 'remove')
        await ctx.responder(`🌍 *DDI +${ddi}*\n${resumoDoLote(r, r.feitos === 1 ? 'removido' : 'removidos')}`)
    }
}
