import { buscarJson } from '../../http.js'

export default {
    nome: 'wiki',
    apelidos: ['wikipedia', 'quemfoi', 'oqueé'],
    descricao: 'Resumo de um assunto na Wikipédia em português',
    uso: 'wiki santos dumont',
    cooldown: 8,
    async executar(ctx) {
        const assunto = ctx.args.join(' ').trim()
        if (!assunto) return ctx.responder(`📚 Use: *${ctx.config.prefixo}wiki Santos Dumont*`)
        try {
            const busca = await buscarJson(`https://pt.wikipedia.org/w/rest.php/v1/search/title?q=${encodeURIComponent(assunto)}&limit=1`)
            const titulo = busca.pages?.[0]?.key
            if (!titulo) return ctx.responder('📚 Não achei nada sobre isso na Wikipédia.')
            const r = await buscarJson(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titulo)}`)
            const resumo = (r.extract ?? '').slice(0, 900)
            await ctx.responder(`📚 *${r.title}*\n${r.description ? `_${r.description}_\n` : ''}\n${resumo}${(r.extract ?? '').length > 900 ? '...' : ''}\n\n🔗 ${r.content_urls?.desktop?.page ?? ''}`.trim())
        } catch { await ctx.responder('📚 Não consegui consultar a Wikipédia agora.') }
    }
}
