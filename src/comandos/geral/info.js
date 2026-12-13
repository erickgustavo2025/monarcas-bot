import { createRequire } from 'node:module'
import { totalDeUsuarios } from '../../banco.js'
import { formatarTempo } from '../../util.js'

const pacote = createRequire(import.meta.url)('../../../package.json')

export default {
    nome: 'info',
    apelidos: ['status', 'sobre', 'botinfo'],
    descricao: 'Informações do bot: tempo ligado, comandos, usuários',

    async executar(ctx) {
        const memoria = (process.memoryUsage().rss / 1048576).toFixed(0)
        await ctx.responder([
            `╭─❮ 👑 *${ctx.config.nomeBot.toUpperCase()}* ❯`,
            `│ ⏱️ Ligado há ${formatarTempo(Math.round(process.uptime()))}`,
            `│ 🧩 ${ctx.registro.lista.filter((c) => !c.oculto).length} comandos`,
            `│ 👥 ${totalDeUsuarios()} ${totalDeUsuarios() === 1 ? 'usuário' : 'usuários'}`,
            `│ 💾 ${memoria} MB de memória`,
            `│ 🟢 Node ${process.versions.node}`,
            `│ 📦 Baileys ${pacote.dependencies['@whiskeysockets/baileys']}`,
            '╰──────────────────',
            '',
            `Digite *${ctx.config.prefixo}menu* pra ver tudo que eu faço!`
        ].join('\n'))
    }
}
