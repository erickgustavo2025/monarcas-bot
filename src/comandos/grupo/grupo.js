import { participanteEhAdmin, botEhAdmin } from '../../grupo.js'
import { lerConfigGrupo } from '../../banco.js'

const TEMPORARIAS = { '24h': 86_400, '1d': 86_400, '7d': 604_800, '90d': 7_776_000, off: 0, desligar: 0 }
const nomeTemporarias = (seg) => ({ 86400: '24 horas', 604800: '7 dias', 7776000: '90 dias' }[seg] ?? (seg ? `${Math.round(seg / 3600)} h` : 'desligadas'))

// "!grupo <opção> [valor]": cada opção devolve o texto da resposta (ou null se o valor não serve)
const OPCOES = {
    travar: { uso: 'travar', faz: async (ctx) => { await ctx.sock.groupSettingUpdate(ctx.jid, 'locked'); return '🔐 Só admins mudam o nome, a foto e a descrição agora.' } },
    destravar: { uso: 'destravar', faz: async (ctx) => { await ctx.sock.groupSettingUpdate(ctx.jid, 'unlocked'); return '🔓 Todo mundo pode mudar o nome, a foto e a descrição.' } },
    add: {
        uso: 'add todos|admins',
        faz: async (ctx, v) => {
            if (!['todos', 'admins'].includes(v)) return null
            await ctx.sock.groupMemberAddMode(ctx.jid, v === 'todos' ? 'all_member_add' : 'admin_add')
            return v === 'todos' ? '➕ Qualquer membro pode adicionar gente.' : '➕ Só admins adicionam gente.'
        }
    },
    aprovacao: {
        uso: 'aprovacao on|off',
        faz: async (ctx, v) => {
            if (!['on', 'off'].includes(v)) return null
            await ctx.sock.groupJoinApprovalMode(ctx.jid, v)
            return v === 'on' ? '🚪 Quem entrar pelo link agora precisa da aprovação de um admin.' : '🚪 Quem tiver o link entra direto.'
        }
    },
    temporarias: {
        uso: 'temporarias 24h|7d|90d|off',
        faz: async (ctx, v) => {
            if (!(v in TEMPORARIAS)) return null
            await ctx.sock.groupToggleEphemeral(ctx.jid, TEMPORARIAS[v])
            return TEMPORARIAS[v] ? `⏳ Mensagens temporárias: somem depois de *${nomeTemporarias(TEMPORARIAS[v])}*.` : '⏳ Mensagens temporárias *desligadas*.'
        }
    }
}

async function mudarOpcao(ctx, nome, valor) {
    const p = ctx.config.prefixo
    if (!(await ctx.souAdmin())) return ctx.responder('🚫 Mudar o grupo é só pra *admins*.')
    if (!botEhAdmin(ctx.sock, await ctx.grupo())) return ctx.responder('🤖 Preciso ser *admin* do grupo pra fazer isso. Me promove aí!')
    const opcao = OPCOES[nome]
    try {
        const texto = await opcao.faz(ctx, valor?.toLowerCase())
        if (!texto) return ctx.responder(`❓ Use *${p}grupo ${opcao.uso}*`)
        ctx.esquecerGrupo()
        return ctx.responder(texto)
    } catch (erro) {
        return ctx.responder(`❌ O WhatsApp não deixou: ${erro.message}`)
    }
}

export default {
    nome: 'grupo',
    apelidos: ['infogrupo', 'groupinfo'],
    descricao: 'Mostra informações e configurações do grupo. Admins mudam por aqui: travar, quem adiciona, aprovação e mensagens temporárias',
    uso: 'grupo [travar|destravar|add todos|add admins|aprovacao on|off|temporarias 24h|7d|90d|off]',
    soGrupo: true,

    async executar(ctx) {
        const opcao = ctx.args[0]?.toLowerCase()
        if (opcao && OPCOES[opcao]) return mudarOpcao(ctx, opcao, ctx.args[1])
        const meta = await ctx.grupo()
        const p = ctx.config.prefixo
        const admins = meta.participants.filter(participanteEhAdmin).length
        const criado = meta.creation ? new Date(meta.creation * 1000).toLocaleDateString('pt-BR') : '?'
        const onoff = (v) => (v ? '✅ ligado' : '❌ desligado')
        const antilink = lerConfigGrupo(ctx.jid, 'antilink')

        await ctx.responder([
            '╭─❮ 👥 *INFO DO GRUPO* ❯',
            `│ 📛 *${meta.subject}*`,
            ...(meta.creation ? [`│ 📅 Criado em ${criado}`] : []),
            `│ 👤 ${meta.participants.length} membros · 🛡️ ${admins} admins`,
            `│ 💬 Mensagens: ${meta.announce ? '🔒 só admins' : '🔓 todos'}`,
            `│ ✏️ Nome e foto: ${meta.restrict ? '🔐 só admins' : '🔓 todos'}`,
            `│ ➕ Adicionar gente: ${meta.memberAddMode ? 'todos' : 'só admins'}`,
            `│ 🚪 Entrar pelo link: ${meta.joinApprovalMode ? 'precisa de aprovação' : 'direto'}`,
            `│ ⏳ Mensagens temporárias: ${nomeTemporarias(meta.ephemeralDuration ?? 0)}`,
            '│',
            `│ 👋 Boas-vindas: ${onoff(lerConfigGrupo(ctx.jid, 'boasvindas') === '1')}`,
            `│ 🚪 Despedida: ${onoff(lerConfigGrupo(ctx.jid, 'despedida') === '1')}`,
            `│ 🔗 Anti-link: ${antilink ? `✅ ${antilink === 'tudo' ? 'qualquer link' : 'convites'}` : '❌ desligado'}`,
            '╰──────────────────',
            ...(meta.desc ? ['', `📝 ${meta.desc}`] : []),
            '',
            `⚙️ _Admins mudam com *${p}grupo travar*, *destravar*, *add todos*/*admins*, *aprovacao on*/*off* e *temporarias 24h*/*7d*/*90d*/*off*_`
        ].join('\n'))
    }
}
