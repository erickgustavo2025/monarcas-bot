export default {
    nome: 'rvo',
    apelidos: ['revelar', 'viewonce', 'vu'],
    descricao: 'Comando legado desativado para preservar a privacidade da mídia.',
    uso: 'rvo',
    async executar(ctx) {
        return ctx.recusar('Este comando está desativado. Mídias de visualização única não são reabertas ou reenviadas.')
    }
}
