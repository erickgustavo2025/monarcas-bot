import { numeroDe, lerDdi } from '../../massa.js'

const MOSTRAR = 30
const LOTE = 10
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
const pausa = () => Number(process.env.MONARCAS_PAUSA_LOTE_MS ?? 3000)

// Pedidos pra entrar no grupo (quando o grupo exige aprovação). Aprova ou recusa todos, ou só de um DDI.
export default {
    nome: 'solicitacoes',
    apelidos: ['solicitações', 'pedidosentrada', 'entradas', 'fila'],
    descricao: 'Mostra quem pediu pra entrar no grupo; aprova ou recusa todos de uma vez (ou só de um DDI)',
    uso: 'solicitacoes [aprovar|recusar] [+DDI]',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        const p = ctx.config.prefixo
        const acao = { aprovar: 'approve', aceitar: 'approve', recusar: 'reject', rejeitar: 'reject' }[ctx.args[0]?.toLowerCase()]
        const ddi = lerDdi(ctx.args[1])
        let pedidos
        try { pedidos = await ctx.sock.groupRequestParticipantsList(ctx.jid) } catch (erro) { return ctx.responder(`❌ Não consegui ver os pedidos: ${erro.message}`) }
        if (ddi) pedidos = pedidos.filter((x) => numeroDe(x)?.startsWith(ddi))
        if (!pedidos.length) return ctx.responder(`🚪 Nenhum pedido pra entrar${ddi ? ` com DDI +${ddi}` : ''}.${ctx.args[0] ? '' : `\n_Pra pedirem, ligue a aprovação: *${p}grupo aprovacao on*_`}`)

        if (!acao) {
            const linhas = pedidos.slice(0, MOSTRAR).map((x, i) => `${i + 1}. ${numeroDe(x) ? `+${numeroDe(x)}` : 'número escondido'}${x.request_time ? ` — ${new Date(Number(x.request_time) * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}` : ''}`)
            return ctx.responderComBotoes([
                `🚪 *PEDIDOS PRA ENTRAR* — ${pedidos.length}`, '',
                ...linhas, ...(pedidos.length > MOSTRAR ? [`...e mais ${pedidos.length - MOSTRAR}`] : []), '',
                `_*${p}solicitacoes aprovar* ou *recusar* (todos). Só de um país: *${p}solicitacoes recusar +1*_`
            ].join('\n'), [{ id: `${p}solicitacoes aprovar`, texto: '✅ Aprovar todos' }, { id: `${p}solicitacoes recusar`, texto: '❌ Recusar todos' }])
        }

        const jids = pedidos.map((x) => x.jid)
        let feitos = 0
        for (let i = 0; i < jids.length; i += LOTE) {
            if (i > 0) await dormir(pausa())
            try {
                const res = await ctx.sock.groupRequestParticipantsUpdate(ctx.jid, jids.slice(i, i + LOTE), acao)
                feitos += Array.isArray(res) ? res.filter((r) => String(r.status) === '200').length : Math.min(LOTE, jids.length - i)
            } catch { /* segue pro próximo lote */ }
        }
        ctx.esquecerGrupo()
        const falhas = jids.length - feitos
        await ctx.responder(`${acao === 'approve' ? '✅ Aprovados' : '❌ Recusados'}: *${feitos}*${ddi ? ` (DDI +${ddi})` : ''}${falhas ? ` · ⚠️ ${falhas} não deu` : ''}`)
    }
}
