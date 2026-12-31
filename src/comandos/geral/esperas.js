import { esperaDe, buscarUsuario } from '../../banco.js'
import { INTERVALO_DAILY } from '../economia/daily.js'
import { formatarTempo } from '../../util.js'

const COMANDOS = ['trabalhar', 'minerar', 'pescar', 'roubar', 'investir', 'daily']

export default {
    nome: 'esperas',
    apelidos: ['cooldowns'],
    descricao: 'Mostra as próximas liberações de trabalho, mineração, pesca, roubo, investimento e daily',
    async executar(ctx) {
        const agora = Date.now()
        const u = buscarUsuario(ctx.usuarioId)
        const linhas = COMANDOS.map(comando => {
            const ate = comando === 'daily'
                ? (u?.ultimo_daily ? u.ultimo_daily + INTERVALO_DAILY : 0)
                : esperaDe(ctx.usuarioId, comando)
            const falta = Math.max(0, Math.ceil((ate - agora) / 1000))
            return `• *${ctx.config.prefixo}${comando}*: ${falta ? '⏳ ' + formatarTempo(falta) : '✅ Disponível'}`
        })
        await ctx.responder('⏳ *Suas esperas*\n\n' + linhas.join('\n'))
    }
}
