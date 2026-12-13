import { quemEhQuem, emLotes, confirmou, resumoDoLote } from '../../massa.js'

// !promover todos: todo mundo que ainda não é admin vira admin (pede confirmação)
async function promoverTodos(ctx) {
    const { membros } = quemEhQuem(await ctx.grupo(), ctx.sock, ctx.idsDoUsuario)
    if (!membros.length) return ctx.responder('⭐ Todo mundo aqui já é admin.')
    const comando = `${ctx.config.prefixo}promover todos`
    const pergunta = `⭐ *Promover todos?*\n\n${membros.length} ${membros.length === 1 ? 'pessoa vai' : 'pessoas vão'} virar admin. Admin pode remover gente, mudar o grupo e até tirar o seu admin.`
    if (!(await confirmou(ctx, 'promover', ctx.args[1], { pergunta, comando }))) return
    await ctx.responder(`⭐ Promovendo ${membros.length}, aos poucos...`)
    const r = await emLotes(ctx.sock, ctx.jid, membros.map((p) => p.id), 'promote')
    await ctx.responder(`⭐ *Promover todos*\n${resumoDoLote(r, r.feitos === 1 ? 'promovido' : 'promovidos')}`)
}

export default {
    nome: 'promover',
    apelidos: ['promote', 'daradm'],
    descricao: 'Dá admin pra alguém. Marca ou responde a pessoa; "todos" promove o grupo inteiro',
    uso: 'promover @pessoa | promover todos',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        if (ctx.args[0]?.toLowerCase() === 'todos') return promoverTodos(ctx)
        const alvos = (await ctx.alvos()).filter((a) => !a.admin)
        if (!alvos.length) return ctx.responder(`⭐ Marca (ou responde) quem ainda não é admin: *${ctx.config.prefixo}promover @pessoa*`)

        const jids = alvos.map((a) => a.jid)
        await ctx.sock.groupParticipantsUpdate(ctx.jid, jids, 'promote')
        ctx.esquecerGrupo()
        await ctx.responder({ text: `⭐ Agora é admin: ${jids.map(ctx.textoMencao).join(', ')}`, mentions: jids })
    }
}

// atalho: !promovertodos = !promover todos (fica fora do menu)
export const extras = [{
    nome: 'promovertodos',
    apelidos: ['promoteall', 'promoverall'],
    descricao: 'O mesmo que !promover todos',
    oculto: true,
    soAdmin: true,
    botAdmin: true,
    executar: (ctx) => { ctx.args = ['todos', ...ctx.args]; return promoverTodos(ctx) }
}]
