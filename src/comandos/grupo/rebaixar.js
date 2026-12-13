import { quemEhQuem, emLotes, confirmou, resumoDoLote } from '../../massa.js'

// !rebaixar todos: tira o admin de todo mundo, menos do bot, de quem pediu e do criador do grupo (pede confirmação)
async function rebaixarTodos(ctx) {
    const { admins } = quemEhQuem(await ctx.grupo(), ctx.sock, ctx.idsDoUsuario)
    if (!admins.length) return ctx.responder('⬇️ Não tem outro admin pra rebaixar (o criador do grupo, você e eu ficamos).')
    const comando = `${ctx.config.prefixo}rebaixar todos`
    const pergunta = `⬇️ *Rebaixar todos?*\n\n${admins.length} ${admins.length === 1 ? 'admin perde' : 'admins perdem'} o admin. Ficam só você, o criador do grupo e eu.`
    if (!(await confirmou(ctx, 'rebaixar', ctx.args[1], { pergunta, comando }))) return
    await ctx.responder(`⬇️ Rebaixando ${admins.length}, aos poucos...`)
    const r = await emLotes(ctx.sock, ctx.jid, admins.map((p) => p.id), 'demote')
    await ctx.responder(`⬇️ *Rebaixar todos*\n${resumoDoLote(r, r.feitos === 1 ? 'rebaixado' : 'rebaixados')}`)
}

export default {
    nome: 'rebaixar',
    apelidos: ['demote', 'tiraradm'],
    descricao: 'Tira o admin de alguém. Marca ou responde a pessoa; "todos" rebaixa todos os admins',
    uso: 'rebaixar @pessoa | rebaixar todos',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        if (ctx.args[0]?.toLowerCase() === 'todos') return rebaixarTodos(ctx)
        const alvos = (await ctx.alvos()).filter((a) => a.admin)
        if (!alvos.length) return ctx.responder(`⬇️ Marca (ou responde) um admin: *${ctx.config.prefixo}rebaixar @pessoa*`)

        const jids = alvos.map((a) => a.jid)
        await ctx.sock.groupParticipantsUpdate(ctx.jid, jids, 'demote')
        ctx.esquecerGrupo()
        await ctx.responder({ text: `⬇️ Não é mais admin: ${jids.map(ctx.textoMencao).join(', ')}`, mentions: jids })
    }
}

// atalho: !rebaixartodos = !rebaixar todos (fica fora do menu)
export const extras = [{
    nome: 'rebaixartodos',
    apelidos: ['demoteall', 'rebaixarall'],
    descricao: 'O mesmo que !rebaixar todos',
    oculto: true,
    soAdmin: true,
    botAdmin: true,
    executar: (ctx) => { ctx.args = ['todos', ...ctx.args]; return rebaixarTodos(ctx) }
}]
