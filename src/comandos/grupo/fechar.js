import { salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'
import { lerDuracao } from '../util/lembrar.js'
import { formatarTempo } from '../../util.js'

const MAXIMO = 7 * 86_400_000

export default {
    nome: 'fechar',
    apelidos: ['close', 'silenciargrupo'],
    descricao: 'Fecha o grupo: só admins podem mandar mensagem. Com tempo (30m, 2h, 1d), reabre sozinho',
    uso: 'fechar [tempo]',
    soAdmin: true,
    botAdmin: true,

    async executar(ctx) {
        const ms = ctx.args[0] ? lerDuracao(ctx.args[0]) : 0
        if (Number.isNaN(ms) || ms > MAXIMO || (ms && ms < 60_000)) return ctx.responder(`🔒 Use *${ctx.config.prefixo}fechar* ou com tempo pra reabrir sozinho: *${ctx.config.prefixo}fechar 30m* (de 1m até 7d).`)
        await ctx.sock.groupSettingUpdate(ctx.jid, 'announcement')
        ctx.esquecerGrupo()
        if (!ms) {
            apagarConfigGrupo(ctx.jid, 'reabrir_em')
            return ctx.responder('🔒 Grupo *fechado*. Só admins falam agora.')
        }
        const reabre = Date.now() + ms
        salvarConfigGrupo(ctx.jid, 'reabrir_em', reabre)
        const hora = new Date(reabre).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit', ...(ms > 86_400_000 / 2 ? { day: '2-digit', month: '2-digit' } : {}), timeZone: 'America/Sao_Paulo' })
        await ctx.responder(`🔒 Grupo *fechado* por ${formatarTempo(Math.round(ms / 1000))}. Reabre sozinho às *${hora}*.\n_Pra abrir antes: *${ctx.config.prefixo}abrir*_`)
    }
}
