import { comMetadados, lerMetadados } from '../../figurinha.js'

export default {
    nome: 'rename',
    apelidos: ['pacote', 'take', 'swm'],
    descricao: 'Troca o nome do pacote e do autor de uma figurinha. Responde a figurinha com !rename pacote | autor',
    uso: 'rename pacote | autor',
    cooldown: 5,
    async executar(ctx) {
        const alvo = ctx.localizarMidia(['stickerMessage'])
        if (!alvo) return ctx.responder(`🏷️ Responde uma figurinha com *${ctx.config.prefixo}rename Meu Pacote | Meu Nome*`)
        const [pacote, autor] = ctx.texto.replace(/^\S+\s*/, '').split('|').map((t) => t.trim())
        if (!pacote) return ctx.responder(`🏷️ Use: *${ctx.config.prefixo}rename Meu Pacote | Meu Nome* (o autor é opcional)`)
        if (pacote.length > 40 || (autor ?? '').length > 40) return ctx.responder('🏷️ Máximo de 40 caracteres em cada campo.')

        const original = await ctx.baixar(alvo)
        const anterior = lerMetadados(original)
        await ctx.responder({ sticker: comMetadados(original, pacote, autor || ctx.config.autorFigurinha) })
        if (anterior?.['sticker-pack-name']) await ctx.reagir('✅')
    }
}
