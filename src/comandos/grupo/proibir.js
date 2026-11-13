import { lerLista, adicionarNaLista, removerDaLista, semAcento } from '../../listas.js'

const limpar = (t) => semAcento(t).replace(/[^a-z0-9]/g, '')

export default {
    nome: 'proibir',
    apelidos: ['banirpalavra', 'addpalavra'],
    descricao: 'Proíbe uma palavra no grupo: quem usar tem a mensagem apagada e leva aviso (3 = removido)',
    uso: 'proibir palavra',
    soAdmin: true,
    botAdmin: true,
    async executar(ctx) {
        const palavra = limpar(ctx.args[0] ?? '')
        if (palavra.length < 3) return ctx.responder(`🚫 Use: *${ctx.config.prefixo}proibir palavra* (mínimo 3 letras).`)
        if (!adicionarNaLista(ctx.jid, 'palavras', palavra, 100)) return ctx.responder('🚫 Essa palavra já está na lista (ou a lista está cheia: máx. 100).')
        await ctx.responder(`🚫 A palavra *${palavra}* agora é proibida neste grupo.`)
    }
}

export const extras = [
    {
        nome: 'liberar',
        apelidos: ['tirarpalavra', 'rmpalavra'],
        descricao: 'Libera uma palavra que estava proibida',
        uso: 'liberar palavra',
        soAdmin: true,
        async executar(ctx) {
            const palavra = limpar(ctx.args[0] ?? '')
            if (!palavra) return ctx.responder(`✅ Use: *${ctx.config.prefixo}liberar palavra*`)
            await ctx.responder(removerDaLista(ctx.jid, 'palavras', palavra) ? `✅ A palavra *${palavra}* foi liberada.` : '🤷 Essa palavra não estava na lista.')
        }
    },
    {
        nome: 'proibidas',
        apelidos: ['palavrasproibidas'],
        descricao: 'Lista as palavras proibidas do grupo',
        soAdmin: true,
        async executar(ctx) {
            const lista = lerLista(ctx.jid, 'palavras')
            await ctx.responder(lista.length ? `🚫 *Palavras proibidas* (${lista.length})\n\n${lista.join(', ')}` : '🚫 Nenhuma palavra proibida.')
        }
    }
]
