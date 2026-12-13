import { atividadeDoGrupo, rastreandoDesde, topAtivos } from '../../banco.js'
import { participanteEhAdmin, idsDoBot, acharParticipante, botEhAdmin } from '../../grupo.js'
import { normalizar } from '../../identidade.js'

const DIA = 86_400_000
const MOSTRAR = 40
const REMOVER_POR_VEZ = 15
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

// Membros (não admins) sem mensagem há mais de `dias`. Só é confiável depois que o bot observou o grupo por `dias`.
export function listarSiders(meta, atividade, bot, dias) {
    const eu = acharParticipante(meta, bot)
    const limite = Date.now() - dias * DIA
    const quietos = []
    for (const p of meta.participants) {
        if (p === eu || participanteEhAdmin(p)) continue
        const ids = [p.id, p.lid, p.phoneNumber].filter(Boolean).map(normalizar)
        const ultima = Math.max(0, ...ids.map((i) => atividade.get(i)?.ultima ?? 0))
        if (ultima < limite) quietos.push({ jid: p.id, ultima })
    }
    return quietos.sort((a, b) => a.ultima - b.ultima)
}

export default {
    nome: 'sider',
    apelidos: ['inativos', 'fantasmas', 'sumidos'],
    descricao: 'Lista quem não manda mensagem há X dias (padrão 7). Com "confirmar" no fim, remove os inativos (só vale depois do bot observar o grupo por X dias)',
    uso: 'sider [dias] [confirmar]',
    soAdmin: true,
    async executar(ctx) {
        const dias = Math.max(1, Math.min(Number(ctx.args.find((a) => /^\d+$/.test(a))) || 7, 365))
        const confirmar = ctx.args.some((a) => a.toLowerCase() === 'confirmar')
        const desde = rastreandoDesde(ctx.jid)
        if (!desde) return ctx.responder('👻 Ainda não registrei nenhuma atividade neste grupo. Volta depois que o pessoal conversar um pouco.')

        const observado = (Date.now() - desde) / DIA
        const meta = await ctx.grupo()
        const quietos = listarSiders(meta, atividadeDoGrupo(ctx.jid), idsDoBot(ctx.sock), dias)
        if (!quietos.length) return ctx.responder(`✅ Ninguém sumido há mais de ${dias} dias (observando há ${observado.toFixed(1)} dias).`)

        if (confirmar) {
            if (observado < dias) return ctx.responder(`❌ Só observo este grupo há *${observado.toFixed(1)} dias*, então a lista ainda não é confiável.\nEspere chegar a ${dias} dias antes de remover alguém.`)
            if (!botEhAdmin(ctx.sock, meta)) return ctx.responder('🤖 Preciso ser *admin* do grupo pra remover.')
            const lote = quietos.slice(0, REMOVER_POR_VEZ)
            await ctx.responder(`🧹 Removendo ${lote.length} ${lote.length === 1 ? 'inativo' : 'inativos'} (devagar, pra não dar problema com o WhatsApp)...`)
            let removidos = 0
            for (const { jid } of lote) {
                try { await ctx.sock.groupParticipantsUpdate(ctx.jid, [jid], 'remove'); removidos++ } catch { /* segue */ }
                await dormir(2000)
            }
            ctx.esquecerGrupo()
            return ctx.responder(`✅ ${removidos} ${removidos === 1 ? 'removido' : 'removidos'}.${quietos.length > lote.length ? `\nAinda restam ${quietos.length - lote.length}: rode de novo pra continuar.` : ''}`)
        }

        const linhas = quietos.slice(0, MOSTRAR).map(({ jid, ultima }) =>
            `◦ ${ctx.textoMencao(jid)} — ${ultima ? `sumido há ${Math.floor((Date.now() - ultima) / DIA)} ${Math.floor((Date.now() - ultima) / DIA) === 1 ? 'dia' : 'dias'}` : 'sem nenhuma mensagem'}`)
        await ctx.responder({
            text: [`👻 *SIDERS* — ${quietos.length} ${quietos.length === 1 ? 'inativo' : 'inativos'} há mais de ${dias} ${dias === 1 ? 'dia' : 'dias'}`, '', ...linhas, ...(quietos.length > MOSTRAR ? [`...e mais ${quietos.length - MOSTRAR}`] : []), '',
                `_Observando este grupo há ${observado.toFixed(1)} dias. Pra remover: *${ctx.config.prefixo}sider ${dias} confirmar*_`].join('\n'),
            mentions: quietos.slice(0, MOSTRAR).map((q) => q.jid)
        })
    }
}

export const extras = [{
    nome: 'ativos',
    apelidos: ['topativos', 'rankmsgs'],
    descricao: 'Os 10 que mais falaram no grupo. Conta desde que o bot começou a observar',
    soGrupo: true,
    async executar(ctx) {
        const lista = topAtivos(ctx.jid, 10)
        if (!lista.length) return ctx.responder('📊 Ainda não registrei mensagens neste grupo.')
        const medalhas = ['🥇', '🥈', '🥉']
        await ctx.responder({
            text: ['📊 *MEMBROS MAIS ATIVOS*', '', ...lista.map((u, i) => `${medalhas[i] ?? `${i + 1}º`} ${ctx.textoMencao(u.usuario)} — ${u.total} ${u.total === 1 ? 'mensagem' : 'mensagens'}`), '', `_Desde ${new Date(rastreandoDesde(ctx.jid)).toLocaleDateString('pt-BR')}_`].join('\n'),
            mentions: lista.map((u) => u.usuario)
        })
    }
}]
