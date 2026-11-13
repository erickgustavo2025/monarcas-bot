import { buscarJson } from '../../http.js'

export default {
    nome: 'github',
    apelidos: ['gh', 'perfilgithub'],
    descricao: 'Mostra o perfil público de alguém no GitHub',
    uso: 'github usuario',
    cooldown: 8,
    async executar(ctx) {
        const usuario = (ctx.args[0] ?? '').replace(/[^a-zA-Z0-9-]/g, '')
        if (!usuario) return ctx.responder(`🐙 Use: *${ctx.config.prefixo}github octocat*`)
        let d
        try { d = await buscarJson(`https://api.github.com/users/${usuario}`) } catch (e) { return ctx.responder(e.status === 404 ? '🐙 Usuário não encontrado.' : '🐙 Não consegui consultar agora.') }
        await ctx.responder(['╭━━━〔 🐙 *GITHUB* 〕━━━⬣', `┃ 👤 ${d.name ?? d.login} (@${d.login})`, ...(d.bio ? [`┃ 💭 ${d.bio}`] : []), `┃ 📦 ${d.public_repos} repositórios`, `┃ 👥 ${d.followers} seguidores · ${d.following} seguindo`, `┃ 📅 Desde ${new Date(d.created_at).getFullYear()}`, `┃ 🔗 ${d.html_url}`, '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}
