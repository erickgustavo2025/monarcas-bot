import { buscarBuffer } from '../../http.js'

export default {
    nome: 'imagine',
    apelidos: ['imagem-ia', 'gerarimagem', 'ia-img'],
    descricao: 'Gera uma imagem por inteligência artificial a partir de um texto (pode demorar até 40s). Em inglês costuma sair melhor',
    uso: 'imagine um gato astronauta',
    cooldown: 30,
    async executar(ctx) {
        const prompt = ctx.texto.replace(/^\S+\s*/, '').trim()
        if (!prompt) return ctx.responder(`🎨 Descreva a imagem: *${ctx.config.prefixo}imagine um gato astronauta na lua*`)
        if (prompt.length > 200) return ctx.responder('🎨 Descrição grande demais (máx. 200 caracteres).')
        await ctx.reagir('🎨')
        try {
            const { buffer, tipo } = await buscarBuffer(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&nologo=true&seed=${Math.floor(Math.random() * 1e6)}`, { timeout: 45_000 })
            if (!tipo.startsWith('image/')) throw new Error('resposta não é imagem')
            await ctx.responder({ image: buffer, caption: `🎨 _${prompt}_` })
        } catch {
            await ctx.responder('🎨 O gerador de imagens não respondeu agora. Tenta de novo daqui a pouco.')
        }
    }
}
