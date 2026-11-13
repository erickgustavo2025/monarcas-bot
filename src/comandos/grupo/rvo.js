export default {
    nome: 'rvo',
    apelidos: ['revelar', 'viewonce', 'vu'],
    descricao: 'Revela uma mídia de visualização única: responde a mensagem com !rvo e o bot reenvia como mídia normal. Só admins (uso de moderação)',
    uso: 'rvo (respondendo a mídia)',
    soAdmin: true,
    cooldown: 8,
    async executar(ctx) {
        const alvo = ctx.localizarMidia(['imageMessage', 'videoMessage', 'audioMessage'])
        if (!alvo) return ctx.responder(`👁️ Responde a mensagem de *visualização única* com *${ctx.config.prefixo}rvo*.`)

        let midia
        try {
            midia = await ctx.baixar(alvo)
        } catch {
            return ctx.responder('👁️ Não consegui baixar essa mídia. Ela pode já ter expirado no WhatsApp ou o aparelho não entregou o conteúdo completo.')
        }

        const legenda = `👁️ Mídia revelada por *${ctx.nome}*${alvo.conteudo.caption ? `\n\n${alvo.conteudo.caption}` : ''}`
        if (alvo.tipo === 'imageMessage') return ctx.responder({ image: midia, caption: legenda })
        if (alvo.tipo === 'videoMessage') return ctx.responder({ video: midia, caption: legenda })
        await ctx.responder({ audio: midia, mimetype: 'audio/ogg; codecs=opus', ptt: alvo.conteudo.ptt ?? true })
    }
}
