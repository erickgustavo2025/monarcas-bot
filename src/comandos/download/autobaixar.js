// Mandou um link de plataforma que o bot baixa (YouTube, TikTok, Instagram...)? Ele pergunta: vídeo ou áudio?
// Os botões só rodam o !baixar de sempre (com limite por dia etc.). Admins desligam no grupo com !autobaixar off.
import { acharLink, validarLink } from '../../baixar.js'
import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'
import { botoesLigados } from '../../interativo.js'
import { configurado as instaConfigurado, usuarioDe } from '../../insta.js'

const NOMES = {
    youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram', twitter: 'X/Twitter', facebook: 'Facebook', pinterest: 'Pinterest',
    soundcloud: 'SoundCloud', reddit: 'Reddit', vimeo: 'Vimeo', twitch: 'Twitch', bluesky: 'Bluesky'
}
const SO_AUDIO = new Set(['soundcloud'])
const MESMO_LINK_MS = 10 * 60 * 1000 // o mesmo link no mesmo chat não é oferecido de novo por 10 min
const INTERVALO_MS = 15 * 1000 // e no máximo 1 oferta a cada 15 s por chat (pra não poluir quando mandam vários links)

const oferecidos = new Map() // "chat url" -> quando
const ultimaOferta = new Map() // chat -> quando

const ligado = (ctx) => !ctx.ehGrupo || lerConfigGrupo(ctx.jid, 'autobaixar_off') !== '1'

export default {
    nome: 'autobaixar',
    apelidos: ['autodl', 'autolink'],
    descricao: 'Quando alguém manda um link que eu baixo (YouTube, TikTok, Instagram...), pergunto se quer o vídeo ou o áudio. Admins ligam ou desligam no grupo',
    uso: 'autobaixar on|off',
    soAdmin: true,
    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        if (arg === 'on') { apagarConfigGrupo(ctx.jid, 'autobaixar_off'); return ctx.responder('🔗 Auto-baixar *ligado*. Quando mandarem um link, eu pergunto se baixo o vídeo ou o áudio.') }
        if (arg === 'off') { salvarConfigGrupo(ctx.jid, 'autobaixar_off', '1'); return ctx.responder(`🔗 Auto-baixar *desligado*. Os links continuam baixando com *${ctx.config.prefixo}baixar*.`) }
        await ctx.responder(`🔗 Auto-baixar: *${ligado(ctx) ? 'ligado' : 'desligado'}*. Use *${ctx.config.prefixo}autobaixar on* ou *off*.`)
    },

    async escutar(ctx) {
        const link = acharLink(ctx.texto)
        if (!link || !ligado(ctx) || !botoesLigados(ctx.jid)) return false
        const v = validarLink(link)
        if (!v) return false

        const agora = Date.now()
        const chave = `${ctx.jid} ${v.url}`
        if (agora - (oferecidos.get(chave) ?? 0) < MESMO_LINK_MS || agora - (ultimaOferta.get(ctx.jid) ?? 0) < INTERVALO_MS) return false
        oferecidos.set(chave, agora)
        ultimaOferta.set(ctx.jid, agora)
        for (const [k, quando] of oferecidos) if (agora - quando > MESMO_LINK_MS) oferecidos.delete(k)

        const p = ctx.config.prefixo
        // link de perfil ou de story do Instagram: não é vídeo pra baixar, oferece ver pela conta do bot
        const perfilIg = v.plataforma === 'instagram' ? usuarioDe(v.url) : null
        if (perfilIg) {
            if (!instaConfigurado() || lerConfigGrupo(ctx.jid, 'insta_off') === '1') return false
            await ctx.responderComBotoes(`📸 Perfil do Instagram: *@${perfilIg}*. Quer ver?`, [
                { id: `${p}stories @${perfilIg}`, texto: '📸 Stories' }, { id: `${p}perfilig @${perfilIg}`, texto: '👤 Perfil' }])
            return true
        }
        const botoes = [
            ...(SO_AUDIO.has(v.plataforma) ? [] : [{ id: `${p}baixar ${v.url}`, texto: '🎬 Vídeo' }]),
            { id: `${p}baixar audio ${v.url}`, texto: '🎵 Áudio' }
        ]
        await ctx.responderComBotoes(`🔗 Link do *${NOMES[v.plataforma] ?? v.plataforma}*. Quer que eu baixe?`, botoes)
        return true
    }
}
