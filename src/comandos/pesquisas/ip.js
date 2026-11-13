import { buscarJson } from '../../http.js'

export default {
    nome: 'ip',
    apelidos: ['consultaip', 'whois'],
    descricao: 'Mostra país, cidade e provedor de um endereço IP',
    uso: 'ip 8.8.8.8',
    cooldown: 8,
    async executar(ctx) {
        const ip = ctx.args[0]
        if (!ip || !/^[0-9a-fA-F:.]{3,45}$/.test(ip)) return ctx.responder(`🌐 Use: *${ctx.config.prefixo}ip 8.8.8.8*`)
        let d
        try { d = await buscarJson(`https://ipwho.is/${encodeURIComponent(ip)}`) } catch { return ctx.responder('🌐 Não consegui consultar agora.') }
        if (!d.success) return ctx.responder('🌐 IP inválido ou não encontrado.')
        await ctx.responder(['╭━━━〔 🌐 *IP* 〕━━━⬣', `┃ 🔢 ${d.ip} (${d.type})`, `┃ 🌍 ${d.flag?.emoji ?? ''} ${d.country}`, `┃ 🏙️ ${d.city}, ${d.region}`, `┃ 🏢 ${d.connection?.isp ?? '—'}`, `┃ 🕐 Fuso: ${d.timezone?.id ?? '—'}`, '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}
