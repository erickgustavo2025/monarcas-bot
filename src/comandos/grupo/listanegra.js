import { lerLista, adicionarNaLista, removerDaLista } from '../../listas.js'

export default {
    nome: 'listanegra',
    apelidos: ['blacklist', 'bloqueados'],
    descricao: 'Lista negra do grupo: números que são removidos automaticamente se tentarem entrar. Use add, rem ou lista',
    uso: 'listanegra add 5511999999999',
    soAdmin: true,
    async executar(ctx) {
        const acao = ctx.args[0]?.toLowerCase()
        const numero = (ctx.args[1] ?? '').replace(/\D/g, '')
        if (acao === 'add' || acao === 'rem') {
            if (numero.length < 10) return ctx.responder(`⛔ Use: *${ctx.config.prefixo}listanegra ${acao} 5511999999999* (com DDI e DDD).`)
            if (acao === 'add') return ctx.responder(adicionarNaLista(ctx.jid, 'listanegra', numero, 100) ? `⛔ *${numero}* entrou na lista negra.` : '⛔ Já está na lista (ou a lista está cheia).')
            return ctx.responder(removerDaLista(ctx.jid, 'listanegra', numero) ? `✅ *${numero}* saiu da lista negra.` : '🤷 Esse número não estava na lista.')
        }
        const lista = lerLista(ctx.jid, 'listanegra')
        await ctx.responder(lista.length ? `⛔ *Lista negra* (${lista.length})\n\n${lista.join('\n')}` : `⛔ Lista negra vazia.\nUse *${ctx.config.prefixo}listanegra add 5511999999999*`)
    }
}
