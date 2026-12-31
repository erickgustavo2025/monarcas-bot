import { adicionarNaLista, removerDaLista, lerLista } from '../../listas.js'
import { invalidarPermissaoGrupo } from '../../privacidade-ia.js'
import { esquecerConversa } from '../../conversa.js'

export default {
    nome: 'silenciar',
    apelidos: ['mute', 'calar'],
    descricao: 'Silencia alguém: o bot apaga todas as mensagens da pessoa até você usar !desilenciar',
    uso: 'silenciar @pessoa',
    soAdmin: true,
    botAdmin: true,
    async executar(ctx) {
        const alvos = (await ctx.alvos()).filter((a) => !a.admin)
        if (!alvos.length) return ctx.responder(`🔇 Marca (ou responde) quem vai ser silenciado: *${ctx.config.prefixo}silenciar @pessoa* (admins não podem).`)
        for (const a of alvos) adicionarNaLista(ctx.jid, 'silenciados', a.usuarioId, 100)
        invalidarPermissaoGrupo(ctx.jid);esquecerConversa(ctx.jid)
        await ctx.responder({ text: `🔇 Silenciado(s): ${alvos.map((a) => ctx.textoMencao(a.jid)).join(', ')}`, mentions: alvos.map((a) => a.jid) })
    }
}

export const extras = [
    {
        nome: 'desilenciar',
        apelidos: ['unmute', 'falar'],
        descricao: 'Tira o silêncio de alguém',
        uso: 'desilenciar @pessoa',
        soAdmin: true,
        async executar(ctx) {
            const alvos = await ctx.alvos()
            if (!alvos.length) return ctx.responder(`🔊 Marca (ou responde) quem pode falar de novo: *${ctx.config.prefixo}desilenciar @pessoa*`)
            const tirados = alvos.filter((a) => removerDaLista(ctx.jid, 'silenciados', a.usuarioId))
            if(tirados.length){invalidarPermissaoGrupo(ctx.jid);esquecerConversa(ctx.jid)}
            await ctx.responder(tirados.length ? { text: `🔊 Pode falar: ${tirados.map((a) => ctx.textoMencao(a.jid)).join(', ')}`, mentions: tirados.map((a) => a.jid) } : '🤷 Essa pessoa não estava silenciada.')
        }
    },
    {
        nome: 'silenciados',
        descricao: 'Mostra quantas pessoas estão silenciadas no grupo',
        soAdmin: true,
        async executar(ctx) {
            const lista = lerLista(ctx.jid, 'silenciados')
            await ctx.responder(lista.length ? { text: `🔇 *Silenciados* (${lista.length})\n\n${lista.map((id) => ctx.textoMencao(id)).join(', ')}`, mentions: lista } : '🔇 Ninguém está silenciado.')
        }
    }
]
