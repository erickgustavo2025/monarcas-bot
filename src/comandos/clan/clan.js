import { clanDe, buscarClan, membrosDoClan, criarClan, entrarNoClan, sairDoClan, dissolverClan, passarLideranca, depositarNoClan, sacarDoClan, obterUsuario, topClans, garantirUsuario } from '../../banco.js'
import { nivelDoClan } from '../../rpg.js'
import { criarPedido, temPedido, botoesDoPedido } from '../../pedidos.js'
import { formatarMoedas, lerQuantia } from '../../util.js'

const CUSTO = 5000
const MAX_MEMBROS = 20
const xpDoNivel = (n) => (n - 1) ** 2 * 150

function painel(ctx, clan) {
    const membros = membrosDoClan(clan.id)
    const nivel = nivelDoClan(clan.xp)
    const prox = nivel >= 10 ? null : xpDoNivel(nivel + 1)
    return {
        text: [
            `╭━━━〔 🛡️ *[${clan.tag}] ${clan.nome}* 〕━━━⬣`,
            `┃ ⭐ Nível *${nivel}*${prox ? ` (${clan.xp}/${prox} XP)` : ' (máximo)'}`,
            `┃ 🎁 Bônus de moedas e XP nas lutas: *+${(nivel - 1) * 2}%*`,
            `┃ 👑 Líder: ${ctx.textoMencao(clan.dono)}`,
            `┃ 👥 Membros: ${membros.length}/${MAX_MEMBROS}`,
            `┃ 🏦 Banco do clã: ${formatarMoedas(clan.banco)}`,
            `┃ 📅 Fundado em ${new Date(clan.criado_em).toLocaleDateString('pt-BR')}`,
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'),
        mentions: [clan.dono]
    }
}

const AJUDA = (p) => `🛡️ *CLÃS*\n\n• *${p}clan criar TAG Nome do Clã* (custa ${CUSTO.toLocaleString('pt-BR')} 🪙)\n• *${p}clan* — seu clã\n• *${p}clan info TAG* — outro clã\n• *${p}clan convidar @pessoa* (líder)\n• *${p}clan membros*\n• *${p}clan depositar 500*\n• *${p}clan sacar 500* (líder)\n• *${p}clan expulsar @pessoa* (líder)\n• *${p}clan lider @pessoa* (passa a liderança)\n• *${p}clan sair*\n• *${p}clan dissolver* (líder)\n• *${p}clans* — ranking\n\n_O clã sobe de nível com as vitórias dos membros (história, batalhas, PvP) e dá até +18% de bônus._`

export default {
    nome: 'clan',
    apelidos: ['cla', 'clã', 'guilda'],
    descricao: 'Clãs: crie, convide amigos, junte moedas no banco do clã e suba de nível pra ganhar bônus nas lutas',
    uso: 'clan [criar|info|convidar|membros|depositar|sacar|expulsar|lider|sair|dissolver]',
    cooldown: 3,
    async executar(ctx) {
        const p = ctx.config.prefixo
        const sub = ctx.args[0]?.toLowerCase()
        const meu = clanDe(ctx.usuarioId)
        const souLider = meu?.dono === ctx.usuarioId

        if (!sub) return ctx.responder(meu ? painel(ctx, meu) : AJUDA(p))
        if (sub === 'ajuda') return ctx.responder(AJUDA(p))

        if (sub === 'criar') {
            if (meu) return ctx.responder(`🛡️ Você já está no clã *${meu.nome}*. Saia antes (*${p}clan sair*).`)
            const tag = (ctx.args[1] ?? '').toUpperCase()
            const nome = ctx.args.slice(2).join(' ').trim()
            if (!/^[A-Z0-9]{2,5}$/.test(tag) || nome.length < 3 || nome.length > 24) return ctx.responder(`🛡️ Use: *${p}clan criar TAG Nome do Clã*\n_TAG: 2 a 5 letras/números. Nome: 3 a 24 caracteres._`)
            if (buscarClan(tag) || buscarClan(nome)) return ctx.responder('🛡️ Já existe um clã com esse nome ou TAG.')
            const u = obterUsuario(ctx.usuarioId, ctx.nome)
            if (u.moedas < CUSTO) return ctx.responder(`💸 Criar um clã custa ${formatarMoedas(CUSTO)} e você tem ${formatarMoedas(u.moedas)}.`)
            if (!criarClan(ctx.usuarioId, nome, tag, CUSTO)) return ctx.responder('🛡️ Não deu pra criar o clã.')
            return ctx.responder(`🛡️ Clã *[${tag}] ${nome}* fundado! Você é o líder.\nChame a galera: *${p}clan convidar @pessoa*`)
        }

        if (sub === 'info') {
            const clan = buscarClan(ctx.args.slice(1).join(' ').trim())
            return ctx.responder(clan ? painel(ctx, clan) : '🛡️ Clã não encontrado. Veja os maiores em *!clans*.')
        }

        if (!meu) return ctx.responder(`🛡️ Você não está em nenhum clã.\n${AJUDA(p)}`)

        if (sub === 'membros') {
            const membros = membrosDoClan(meu.id)
            return ctx.responder({ text: `👥 *Membros de [${meu.tag}] ${meu.nome}* (${membros.length}/${MAX_MEMBROS})\n\n${membros.map((m) => `${m.usuario === meu.dono ? '👑' : '◦'} ${ctx.textoMencao(m.usuario)}${m.nome ? ` — ${m.nome}` : ''}`).join('\n')}`, mentions: membros.map((m) => m.usuario) })
        }

        if (sub === 'depositar') {
            const u = obterUsuario(ctx.usuarioId, ctx.nome)
            const valor = lerQuantia(ctx.args[1], u.moedas)
            if (!(valor > 0)) return ctx.responder(`🏦 Use: *${p}clan depositar 500*`)
            if (!depositarNoClan(ctx.usuarioId, meu.id, valor)) return ctx.responder(`💸 Você só tem ${formatarMoedas(u.moedas)}.`)
            return ctx.responder(`🏦 Depositou ${formatarMoedas(valor)} no banco do clã. Total: ${formatarMoedas(meu.banco + valor)}`)
        }

        if (sub === 'sair') {
            const membros = membrosDoClan(meu.id)
            if (souLider && membros.length > 1) {
                const herdeiro = membros.find((m) => m.usuario !== ctx.usuarioId)
                passarLideranca(meu.id, herdeiro.usuario)
                sairDoClan(ctx.usuarioId)
                return ctx.responder({ text: `🚪 Você saiu de *${meu.nome}*. A liderança passou pra ${ctx.textoMencao(herdeiro.usuario)}.`, mentions: [herdeiro.usuario] })
            }
            if (souLider) { sacarDoClan(ctx.usuarioId, meu.id, meu.banco); dissolverClan(meu.id); return ctx.responder(`🚪 Você era o último membro: *${meu.nome}* foi dissolvido${meu.banco ? ` e ${formatarMoedas(meu.banco)} voltaram pra você` : ''}.`) }
            sairDoClan(ctx.usuarioId)
            return ctx.responder(`🚪 Você saiu de *${meu.nome}*.`)
        }

        if (!souLider) return ctx.responder('👑 Só o líder do clã pode fazer isso.')

        if (sub === 'convidar') {
            const [alvo] = ctx.ehGrupo ? await ctx.alvos() : []
            if (!alvo) return ctx.responder(`✉️ Use no grupo: *${p}clan convidar @pessoa*`)
            if (clanDe(alvo.usuarioId)) return ctx.responder('🛡️ Essa pessoa já está em um clã.')
            if (membrosDoClan(meu.id).length >= MAX_MEMBROS) return ctx.responder(`🛡️ O clã está cheio (${MAX_MEMBROS} membros).`)
            if (temPedido(alvo.usuarioId)) return ctx.responder('⏳ Essa pessoa já tem um pedido pendente.')
            garantirUsuario(alvo.usuarioId)
            criarPedido(alvo.usuarioId, {
                async aoAceitar(c) {
                    if (clanDe(alvo.usuarioId)) return c.responder('🛡️ Você já está em um clã.')
                    if (membrosDoClan(meu.id).length >= MAX_MEMBROS) return c.responder('🛡️ O clã lotou antes de você aceitar.')
                    entrarNoClan(alvo.usuarioId, meu.id)
                    await c.responder({ text: `🛡️ ${c.textoMencao(alvo.jid)} entrou para *[${meu.tag}] ${meu.nome}*! Bem-vindo(a)!`, mentions: [alvo.jid] })
                }
            })
            return ctx.responderComBotoes(`✉️ ${ctx.textoMencao(alvo.jid)}, você foi convidado(a) para o clã *[${meu.tag}] ${meu.nome}*!\nResponda *${p}aceitar* ou *${p}recusar* (2 min).`, botoesDoPedido(p), { mencoes: [alvo.jid] })
        }

        if (sub === 'expulsar' || sub === 'lider') {
            const [alvo] = ctx.ehGrupo ? await ctx.alvos() : []
            if (!alvo || clanDe(alvo.usuarioId)?.id !== meu.id || alvo.usuarioId === ctx.usuarioId) return ctx.responder(`🛡️ Marque um membro do seu clã: *${p}clan ${sub} @pessoa*`)
            if (sub === 'lider') { passarLideranca(meu.id, alvo.usuarioId); return ctx.responder({ text: `👑 ${ctx.textoMencao(alvo.jid)} agora é líder de *${meu.nome}*.`, mentions: [alvo.jid] }) }
            sairDoClan(alvo.usuarioId)
            return ctx.responder({ text: `👢 ${ctx.textoMencao(alvo.jid)} foi expulso(a) de *${meu.nome}*.`, mentions: [alvo.jid] })
        }

        if (sub === 'sacar') {
            const valor = lerQuantia(ctx.args[1], meu.banco)
            if (!(valor > 0)) return ctx.responder(`🏦 Use: *${p}clan sacar 500*`)
            if (!sacarDoClan(ctx.usuarioId, meu.id, valor)) return ctx.responder(`🏦 O banco do clã só tem ${formatarMoedas(meu.banco)}.`)
            return ctx.responder(`🏦 Sacou ${formatarMoedas(valor)} do banco do clã.`)
        }

        if (sub === 'dissolver') {
            if (ctx.args[1]?.toLowerCase() !== 'confirmar') return ctx.responder(`⚠️ Isso apaga o clã pra sempre (o banco volta pra você). Pra confirmar: *${p}clan dissolver confirmar*`)
            sacarDoClan(ctx.usuarioId, meu.id, meu.banco)
            dissolverClan(meu.id)
            return ctx.responder(`💥 O clã *${meu.nome}* foi dissolvido.`)
        }

        return ctx.responder(AJUDA(p))
    }
}

export const extras = [{
    nome: 'clans',
    apelidos: ['rankclans', 'topclans', 'clãs'],
    descricao: 'Ranking dos clãs por XP',
    cooldown: 5,
    async executar(ctx) {
        const lista = topClans(10)
        if (!lista.length) return ctx.responder(`🛡️ Nenhum clã ainda. Funde o primeiro: *${ctx.config.prefixo}clan criar TAG Nome*`)
        const medalhas = ['🥇', '🥈', '🥉']
        await ctx.responder(['╭━━━〔 🛡️ *RANKING DE CLÃS* 〕━━━⬣', ...lista.map((c, i) => `┃ ${medalhas[i] ?? `${i + 1}º`} *[${c.tag}] ${c.nome}* — nv ${nivelDoClan(c.xp)} · 👥 ${c.membros}`), '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}]
