import { participanteEhAdmin } from '../../grupo.js'
import { lerConfigGrupo } from '../../banco.js'
import { lerLista } from '../../listas.js'

export default {
    nome: 'grupo',
    apelidos: ['infogrupo', 'groupinfo'],
    descricao: 'Mostra informações e configurações do grupo',
    soGrupo: true,

    async executar(ctx) {
        const meta = await ctx.grupo()
        const admins = meta.participants.filter(participanteEhAdmin).length
        const criado = meta.creation ? new Date(meta.creation * 1000).toLocaleDateString('pt-BR') : '?'
        const onoff = (v) => (v ? '✅ ligado' : '❌ desligado')
        const antilink = lerConfigGrupo(ctx.jid, 'antilink')
        const iaAtiva = lerConfigGrupo(ctx.jid, 'ia_ativa') === '1'
        const ia = Number(lerConfigGrupo(ctx.jid, 'ia_aleatorio'))
        const chanceIA = iaAtiva && Number.isInteger(ia) && ia >= 1 && ia <= 30 ? ia : 0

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
            `│ 🌊 Anti-flood: ${onoff(lerConfigGrupo(ctx.jid, 'antiflood') === '1')}`,
            `│ 👀 X9: ${onoff(lerConfigGrupo(ctx.jid, 'x9') === '1')}`,
            `│ 🚪 Aprovação automática: ${onoff(lerConfigGrupo(ctx.jid, 'autoaprovacao') === '1')}`,
            `│ 🔇 Silenciados: ${lerLista(ctx.jid, 'silenciados').length}`,
            `│ ⛔ Lista negra: ${lerLista(ctx.jid, 'listanegra').length}`,
            `│ 🛡️ Palavras proibidas: ${lerLista(ctx.jid, 'palavras').length}`,
            `│ 📜 Regras: ${lerConfigGrupo(ctx.jid, 'regras') ? 'configuradas' : 'não configuradas'}`,
            `│ 🤖 Bot: ${onoff(lerConfigGrupo(ctx.jid, 'bot_off') !== '1')}`,
            `│ 🔘 Botões: ${onoff(lerConfigGrupo(ctx.jid, 'botoes_off') !== '1')}`,
            `│ 💬 IA do grupo: ${onoff(iaAtiva)}`,
            `│ 💬 IA espontânea: ${chanceIA ? chanceIA + '%' : '❌ desligada'}`,
            '╰──────────────────',
            ...(meta.desc ? ['', `📝 ${meta.desc}`] : [])
        ].join('\n'))
    }
}
