import { buscarJson } from '../../http.js'
import { botoesLigados } from '../../interativo.js'

export default {
    nome: 'github',
    apelidos: ['gh', 'perfilgithub'],
    descricao: 'Mostra o perfil público de alguém no GitHub',
    uso: 'github usuario',
    async executar(ctx) {
        const usuario = (ctx.args[0] ?? '').replace(/[^a-zA-Z0-9-]/g, '')
        if (!usuario) return ctx.responder(`🐙 Use: *${ctx.config.prefixo}github octocat*`)
        let d
        try { d = await buscarJson(`https://api.github.com/users/${usuario}`) } catch (e) { return ctx.responder(e.status === 404 ? '🐙 Usuário não encontrado.' : '🐙 Não consegui consultar agora.') }
        const ficha = ['╭━━━〔 🐙 *GITHUB* 〕━━━⬣', `┃ 👤 ${d.name ?? d.login} (@${d.login})`, ...(d.bio ? [`┃ 💭 ${d.bio}`] : []), `┃ 📦 ${d.public_repos} repositórios`, `┃ 👥 ${d.followers} seguidores · ${d.following} seguindo`, `┃ 📅 Desde ${new Date(d.created_at).getFullYear()}`]
        if (!botoesLigados(ctx.jid)) return ctx.responder([...ficha, `┃ 🔗 ${d.html_url}`, '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
        // a foto do perfil em cima e botões pra abrir o perfil e os repositórios
        await ctx.responderComBotoes([...ficha, '╰━━━━━━━━━━━━━━━━⬣'].join('\n'), [
            { url: d.html_url, texto: '🔗 Abrir perfil' },
            { url: `${d.html_url}?tab=repositories`, texto: '📦 Repositórios' }
        ], { imagem: d.avatar_url ? { url: d.avatar_url } : undefined })
    }
}
