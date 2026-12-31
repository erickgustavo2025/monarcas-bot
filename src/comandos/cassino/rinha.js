// Rinha (estilo "rinha de emoji" da Loritta): todo mundo entra com o mesmo valor, um vencedor leva o pote.
import { obterUsuario, abrirAposta, fecharApostas } from '../../banco.js'
import { formatarMoedas, lerQuantia, embaralhar, escolher } from '../../util.js'

const TEMPO = 60_000
const TAXA = 0.05
const MAX = 20
const EMOJIS = ['🐓', '🐉', '🦊', '🐺', '🦁', '🐸', '🐙', '🦄', '🐢', '🦅', '🐍', '🦈', '🐝', '🦖', '🐧', '🐼', '🦉', '🐊', '🦂', '🐗']
const rinhas = new Map() // chat -> rinha

async function sortearVencedor(jid, enviar) {
    const r = rinhas.get(jid)
    if (!r) return
    rinhas.delete(jid)
    clearTimeout(r.timer)
    if (r.jogadores.length < 2) {
        if (!fecharApostas(r.jogadores.map((j) => j.aposta), r.jogadores.map((j) => [j.id, r.valor]))) return
        return enviar(`🐓 A rinha foi cancelada: precisava de pelo menos 2 jogadores. Moedas devolvidas.`)
    }
    const pote = r.valor * r.jogadores.length
    const premio = Math.floor(pote * (1 - TAXA))
    const vencedor = escolher(r.jogadores)
    if (!fecharApostas(r.jogadores.map((j) => j.aposta), [[vencedor.id, premio]])) return
    await enviar({
        text: `🐓 *RINHA!* ${r.jogadores.length} lutadores, pote de ${formatarMoedas(pote)}\n\n${r.jogadores.map((j) => `${j.emoji} ${j.nome}`).join('\n')}\n\n💥 Poeira sobe... penas voam...\n🏆 *${vencedor.emoji} ${vencedor.nome}* venceu e levou *${formatarMoedas(premio)}*! _(taxa ${TAXA * 100}%)_`,
        mentions: [vencedor.jid]
    })
}

// cobra a entrada; null = sem saldo
const cobrar = (ctx, valor) => abrirAposta({ usuario: ctx.usuarioId, mencao: ctx.m.key.participant, chat: ctx.jid, jogo: 'rinha', valor })

export default {
    nome: 'rinha',
    apelidos: ['emojifight', 'arena-emoji'],
    descricao: 'Rinha de emoji (estilo Loritta): abre uma rodada valendo X; quem quiser entra com !entrar pagando o mesmo valor. Em 60s um vencedor leva o pote (taxa de 5%)',
    uso: 'rinha valor  |  rinha começar',
    soGrupo: true,
    async executar(ctx) {
        const atual = rinhas.get(ctx.jid)
        const arg = ctx.args[0]?.toLowerCase()
        if (arg === 'começar' || arg === 'comecar' || arg === 'iniciar') {
            if (!atual) return ctx.responder('🐓 Não tem rinha aberta neste grupo.')
            if (atual.criador !== ctx.usuarioId) return ctx.responder('🐓 Só quem abriu a rinha pode começar antes do tempo.')
            if (atual.jogadores.length < 2) return ctx.responder('🐓 Precisa de pelo menos 2 jogadores.')
            return sortearVencedor(ctx.jid, ctx.enviar)
        }
        if (atual) return ctx.responder(`🐓 Já tem uma rinha aberta valendo ${formatarMoedas(atual.valor)} (${atual.jogadores.length} jogadores). Entre com *${ctx.config.prefixo}entrar*!`)

        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const valor = lerQuantia(ctx.args[0], u.moedas)
        if (!(valor >= 20)) return ctx.responder(`🐓 Use: *${ctx.config.prefixo}rinha 200* (mínimo 20 🪙)`)
        const aposta = cobrar(ctx, valor)
        if (!aposta) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)

        const emojis = embaralhar(EMOJIS)
        const r = { valor, criador: ctx.usuarioId, emojis, jogadores: [{ id: ctx.usuarioId, jid: ctx.m.key.participant, nome: ctx.nome, emoji: emojis[0], aposta }] }
        r.timer = setTimeout(() => sortearVencedor(ctx.jid, ctx.enviar).catch((e) => console.error('Erro na rinha:', e)), TEMPO)
        r.timer.unref?.()
        rinhas.set(ctx.jid, r)
        await ctx.progredir('aposta')
        await ctx.responder(`🐓 *RINHA ABERTA!* Valendo *${formatarMoedas(valor)}* por lutador.\n\n${r.jogadores[0].emoji} ${ctx.nome} já entrou.\nEntre com *${ctx.config.prefixo}entrar* (60s, até ${MAX} lutadores).`)
    }
}

export const extras = [{
    nome: 'entrar',
    apelidos: ['participar', 'join'],
    descricao: 'Entra na rinha aberta no grupo (paga o mesmo valor de quem abriu)',
    soGrupo: true,
    async executar(ctx) {
        const r = rinhas.get(ctx.jid)
        if (!r) return ctx.responder(`🐓 Não tem rinha aberta. Abra uma: *${ctx.config.prefixo}rinha 200*`)
        if (r.jogadores.some((j) => j.id === ctx.usuarioId)) return ctx.responder('🐓 Você já está na rinha!')
        if (r.jogadores.length >= MAX) return ctx.responder('🐓 A rinha está lotada.')
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const aposta = cobrar(ctx, r.valor)
        if (!aposta) return ctx.responder(`💸 A entrada é ${formatarMoedas(r.valor)} e você tem ${formatarMoedas(u.moedas)}.`)
        const emoji = r.emojis[r.jogadores.length]
        r.jogadores.push({ id: ctx.usuarioId, jid: ctx.m.key.participant, nome: ctx.nome, emoji, aposta })
        await ctx.progredir('aposta')
        await ctx.responder(`${emoji} ${ctx.nome} entrou na rinha! (${r.jogadores.length} lutadores · pote ${formatarMoedas(r.valor * r.jogadores.length)})`)
    }
}]
