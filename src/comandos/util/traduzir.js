import { contextInfoDe } from '../../mensagem.js'

export default {
    nome: 'traduzir',
    apelidos: ['tr', 'translate'],
    descricao: 'Traduz um texto pra outro idioma (código de 2 letras: en, es, fr, pt...). Pode responder uma mensagem',
    uso: 'traduzir en texto',
    cooldown: 5,

    async executar(ctx) {
        const alvo = /^[a-z]{2}$/i.test(ctx.args[0] ?? '') ? ctx.args[0].toLowerCase() : 'pt'
        let texto = (/^[a-z]{2}$/i.test(ctx.args[0] ?? '') ? ctx.args.slice(1) : ctx.args).join(' ')
        if (!texto) {
            const citada = contextInfoDe(ctx.m.message)?.quotedMessage
            texto = citada?.conversation || citada?.extendedTextMessage?.text || ''
        }
        if (!texto) return ctx.responder(`🌍 Use: *${ctx.config.prefixo}traduzir en bom dia* (ou responda uma mensagem).`)
        if (texto.length > 450) return ctx.responder('🌍 Texto grande demais (máx. 450 caracteres).')

        try {
            const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=${encodeURIComponent(`Autodetect|${alvo}`)}`
            const r = await fetch(url, { signal: AbortSignal.timeout(10000) })
            const dados = await r.json()
            const traducao = dados?.responseData?.translatedText
            if (!traducao || dados.responseStatus !== 200) throw new Error('sem tradução')
            await ctx.responder(`🌍 *Tradução (${alvo})*\n\n${traducao}`)
        } catch {
            await ctx.responder('🌍 Não consegui traduzir agora. Confere o idioma e tenta de novo.')
        }
    }
}
