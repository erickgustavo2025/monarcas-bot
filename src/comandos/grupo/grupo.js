import { participanteEhAdmin } from '../../grupo.js'
import { lerConfigGrupo } from '../../banco.js'

export default {
    nome: 'grupo',
    apelidos: ['infogrupo', 'groupinfo'],
    descricao: 'Mostra informações e configurações do grupo',
    soGrupo: true,
    cooldown: 10,

    async executar(ctx) {
        const meta = await ctx.grupo()
        const admins = meta.participants.filter(participanteEhAdmin).length
        const criado = meta.creation ? new Date(meta.creation * 1000).toLocaleDateString('pt-BR') : '?'
        const onoff = (v) => (v ? '✅ ligado' : '❌ desligado')
        const antilink = lerConfigGrupo(ctx.jid, 'antilink')

        await ctx.responder([
            '╭─❮ 👥 *INFO DO GRUPO* ❯',
            `│ 📛 *${meta.subject}*`,
            `│ 📅 Criado em ${criado}`,
            `│ 👤 ${meta.participants.length} membros · 🛡️ ${admins} admins`,
            `│ 💬 Mensagens: ${meta.announce ? '🔒 só admins' : '🔓 todos'}`,
            '│',
            `│ 👋 Boas-vindas: ${onoff(lerConfigGrupo(ctx.jid, 'boasvindas') === '1')}`,
            `│ 🚪 Despedida: ${onoff(lerConfigGrupo(ctx.jid, 'despedida') === '1')}`,
            `│ 🔗 Anti-link: ${antilink ? `✅ ${antilink === 'tudo' ? 'qualquer link' : 'convites'}` : '❌ desligado'}`,
            '╰──────────────────',
            ...(meta.desc ? ['', `📝 ${meta.desc}`] : [])
        ].join('\n'))
    }
}
