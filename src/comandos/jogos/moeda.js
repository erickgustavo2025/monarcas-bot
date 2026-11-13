export default {
    nome: 'moeda',
    apelidos: ['caraoucoroa', 'cc'],
    descricao: 'Cara ou coroa',
    cooldown: 3,

    async executar(ctx) {
        const cara = Math.random() < 0.5
        await ctx.responder(cara ? '🪙 Deu *CARA*!' : '🪙 Deu *COROA*!')
    }
}
