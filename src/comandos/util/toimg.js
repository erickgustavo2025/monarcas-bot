import { figurinhaParaPng } from '../../figurinha.js'

export default {
    nome: 'toimg',
    apelidos: ['paraimagem', 'foto', 'img'],
    descricao: 'Transforma uma figurinha em foto. Responde a figurinha com !toimg',
    cooldown: 5,

    async executar(ctx) {
        const alvo = ctx.localizarMidia(['stickerMessage'])
        if (!alvo) {
            return ctx.responder(`🖼️ Responde uma figurinha com *${ctx.config.prefixo}toimg*.`)
        }

        const figurinha = await ctx.baixar(alvo)
        const png = await figurinhaParaPng(figurinha)
        const aviso = alvo.conteudo.isAnimated ? '\n_(era animada, saiu só o primeiro quadro)_' : ''
        await ctx.responder({ image: png, caption: `🖼️ Aqui está!${aviso}` })
    }
}
