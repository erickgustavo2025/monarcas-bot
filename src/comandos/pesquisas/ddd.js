import { buscarJson } from '../../http.js'

export default {
    nome: 'ddd',
    apelidos: ['consultaddd'],
    descricao: 'Mostra o estado e algumas cidades de um DDD',
    uso: 'ddd 11',
    cooldown: 5,
    async executar(ctx) {
        const ddd = (ctx.args[0] ?? '').replace(/\D/g, '')
        if (ddd.length !== 2) return ctx.responder(`☎️ Use: *${ctx.config.prefixo}ddd 11*`)
        let d
        try { d = await buscarJson(`https://brasilapi.com.br/api/ddd/v1/${ddd}`) } catch (e) { return ctx.responder(e.status >= 400 && e.status < 500 ? '☎️ DDD não encontrado.' : '☎️ Não consegui consultar agora.') }
        const cidades = d.cities.slice(0, 12).map((c) => c[0] + c.slice(1).toLowerCase()).join(', ')
        await ctx.responder(`☎️ *DDD ${ddd}* — ${d.state}\n\n🏙️ ${d.cities.length} cidades: ${cidades}${d.cities.length > 12 ? '...' : ''}`)
    }
}
