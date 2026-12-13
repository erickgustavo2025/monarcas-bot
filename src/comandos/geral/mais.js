// Página seguinte de uma lista longa com botões (menu, comandos de uma categoria...). O botão "➡️ Mais" manda isto.
export default {
    nome: 'mais',
    oculto: true, // é o botão "Mais" das listas; não precisa aparecer no menu
    apelidos: ['proxima', 'próxima'],
    descricao: 'Mostra a próxima página de botões de uma lista longa (o botão "Mais" usa isso)',
    uso: 'mais código página',
    async executar(ctx) {
        const [token, pagina] = ctx.args
        if (!token) return ctx.responder(`➡️ Esse comando é usado pelo botão *Mais* das listas. Pra ver tudo: *${ctx.config.prefixo}menu*`)
        await ctx.responderPagina(token, pagina)
    }
}
