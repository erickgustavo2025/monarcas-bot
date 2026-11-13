export default {
    nome: 'ping',
    descricao: 'Testa se o bot está vivo e mostra a velocidade',
    cooldown: 3,

    async executar(ctx) {
        // timestamp da mensagem vem em segundos
        const atraso = Date.now() - Number(ctx.m.messageTimestamp) * 1000
        const velocidade = atraso > 0 && atraso < 60000 ? `\n⚡ ${atraso}ms` : ''
        await ctx.responder(`🏓 *Pong!*${velocidade}`)
    }
}
