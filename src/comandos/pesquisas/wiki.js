import { buscarJson } from '../../http.js'
import { botoesLigados } from '../../interativo.js'

const ALEATORIO = /^aleat[oó]rio$/i

export default {
    nome: 'wiki',
    apelidos: ['wikipedia', 'quemfoi', 'oqueé'],
    descricao: 'Resumo de um assunto na Wikipédia em português. "aleatorio" traz um artigo qualquer',
    uso: 'wiki santos dumont  |  wiki aleatorio',
    async executar(ctx) {
        const assunto = ctx.args.join(' ').trim()
        if (!assunto) return ctx.responder(`📚 Use: *${ctx.config.prefixo}wiki Santos Dumont*`)
        try {
            let r
            if (ALEATORIO.test(assunto)) r = await buscarJson('https://pt.wikipedia.org/api/rest_v1/page/random/summary')
            else {
                const busca = await buscarJson(`https://pt.wikipedia.org/w/rest.php/v1/search/title?q=${encodeURIComponent(assunto)}&limit=1`)
                const titulo = busca.pages?.[0]?.key
                if (!titulo) return ctx.responder('📚 Não achei nada sobre isso na Wikipédia.')
                r = await buscarJson(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titulo)}`)
            }
            const resumo = (r.extract ?? '').slice(0, 900)
            const link = r.content_urls?.mobile?.page ?? r.content_urls?.desktop?.page ?? ''
            const texto = `📚 *${r.title}*\n${r.description ? `_${r.description}_\n` : ''}\n${resumo}${(r.extract ?? '').length > 900 ? '...' : ''}`.trim()
            if (!botoesLigados(ctx.jid)) return ctx.responder(`${texto}\n\n🔗 ${link}`.trim())
            // a imagem do artigo em cima (se tiver), link pra ler tudo e um artigo aleatório
            const imagem = r.thumbnail?.source ? { url: r.thumbnail.source } : undefined
            await ctx.responderComBotoes(texto, [
                ...(link ? [{ url: link, texto: '📖 Ler na Wikipédia' }] : []),
                { id: `${ctx.config.prefixo}wiki aleatorio`, texto: '🎲 Outro artigo' }
            ], { imagem })
        } catch { await ctx.responder('📚 Não consegui consultar a Wikipédia agora.') }
    }
}
