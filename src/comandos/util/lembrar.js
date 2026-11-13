import { criarLembrete, lembretesDe, apagarLembretesDe } from '../../banco.js'
import { formatarTempo } from '../../util.js'

const UNIDADES = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }
const MAXIMO = 30 * UNIDADES.d

// "1h30m" -> milissegundos (ou NaN)
export function lerDuracao(texto) {
    if (!/^(\d+[smhd])+$/i.test(texto ?? '')) return NaN
    let total = 0
    for (const [, n, u] of texto.toLowerCase().matchAll(/(\d+)([smhd])/g)) total += Number(n) * UNIDADES[u]
    return total
}

const comandoLembrar = {
    nome: 'lembrar',
    apelidos: ['lembrete', 'remind', 'avisame'],
    descricao: 'Te avisa daqui um tempo (s, m, h, d; ex: 30m, 2h, 1h30m). O aviso chega mesmo se o bot reiniciar',
    uso: 'lembrar 30m tomar água',
    cooldown: 5,

    async executar(ctx) {
        const ms = lerDuracao(ctx.args[0])
        const texto = ctx.args.slice(1).join(' ').trim()
        if (Number.isNaN(ms) || !texto) return ctx.responder(`⏰ Use: *${ctx.config.prefixo}lembrar 30m tomar água*  (tempo: 10s, 30m, 2h, 1d, 1h30m)`)
        if (ms < 10_000) return ctx.responder('⏰ O mínimo é 10 segundos.')
        if (ms > MAXIMO) return ctx.responder('⏰ O máximo é 30 dias.')
        if (texto.length > 300) return ctx.responder('⏰ Lembrete grande demais (máx. 300 caracteres).')
        if (lembretesDe(ctx.usuarioId).length >= 10) return ctx.responder('⏰ Você já tem 10 lembretes ativos. Use *!lembretes limpar*.')

        criarLembrete({ jid: ctx.jid, usuario: ctx.usuarioId, mencao: ctx.m.key.participant ?? ctx.jid, quando: Date.now() + ms, texto })
        await ctx.responder(`⏰ Fechado! Te aviso em *${formatarTempo(Math.round(ms / 1000))}*: ${texto}`)
    }
}

const comandoLista = {
    nome: 'lembretes',
    apelidos: ['meuslembretes'],
    descricao: 'Lista seus lembretes ativos (use "lembretes limpar" pra apagar todos)',
    cooldown: 5,

    async executar(ctx) {
        if (ctx.args[0]?.toLowerCase() === 'limpar') {
            apagarLembretesDe(ctx.usuarioId)
            return ctx.responder('🗑️ Lembretes apagados.')
        }
        const lista = lembretesDe(ctx.usuarioId)
        if (!lista.length) return ctx.responder('⏰ Você não tem lembretes ativos.')
        const linhas = lista.map((l) => `• em *${formatarTempo(Math.max(1, Math.round((l.quando - Date.now()) / 1000)))}* — ${l.texto}`)
        await ctx.responder(`⏰ *Seus lembretes*\n\n${linhas.join('\n')}`)
    }
}

export default comandoLembrar
export const extras = [comandoLista]
