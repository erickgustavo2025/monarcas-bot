// Ver Instagram pela conta compartilhada do bot: stories, destaques, posts e perfil de alguém.
// Só ver (nada de monitorar). O dono põe o cookie da conta em cookies/instagram.txt.
// Admins desligam no grupo com "!stories off".
import { ehDono } from '../../dono.js'
import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from '../../banco.js'
import { botoesLigados } from '../../interativo.js'
import { consultar, usuarioDe, baixarArquivo, LIMITES_INSTA } from '../../insta.js'

const ligado = (ctx) => !ctx.ehGrupo || lerConfigGrupo(ctx.jid, 'insta_off') !== '1'

const numero = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.0', '')} mi` : n >= 1e4 ? `${Math.round(n / 1e3)} mil` : n.toLocaleString('pt-BR'))
const minutos = (ms) => Math.max(1, Math.ceil(ms / 60_000))

function ha(segundos) {
    if (!segundos) return ''
    const min = Math.floor((Date.now() / 1000 - segundos) / 60)
    if (min < 1) return 'agora'
    if (min < 60) return `há ${min} min`
    if (min < 48 * 60) return `há ${Math.floor(min / 60)}h`
    return `há ${Math.floor(min / 1440)} dias`
}

// Mensagem pra cada erro do Instagram (ou do limite)
function explicarErro(ctx, r, usuario) {
    const p = ctx.config.prefixo
    switch (r.erro) {
        case 'semcookie':
            return ehDono(ctx)
                ? '🔑 O Instagram do bot não está configurado. Exporte os cookies da conta secundária (Cookie-Editor → Export → Netscape) e cole em *cookies/instagram.txt*.'
                : '📵 O Instagram do bot não está configurado ainda.'
        case 'espera_pessoa': return `⏳ Calma! Espera ${Math.ceil(r.ms / 1000)}s pra pedir de novo.`
        case 'espera_seguir': return `😴 A conta do bot já seguiu muita gente na última hora. Tenta de novo em ${minutos(r.ms)} min.`
        case 'espera_geral': return `😴 A conta do bot está descansando (muito uso na última hora). Tenta de novo em ${minutos(r.ms)} min.`
        case 'naoexiste': return `🔍 Não achei *@${usuario ?? '?'}* no Instagram.`
        case 'privado': return `🔒 *@${usuario}* é privado e a conta do bot não segue.${r.msg?.endsWith('pedido') ? ' (O pedido pra seguir já foi enviado.)' : ''}`
        case 'espera': return '😴 O Instagram pediu pra conta do bot esperar um pouco. Tenta daqui a uns minutos.'
        case 'sessao': return ehDono(ctx)
            ? '🔑 A sessão do Instagram caiu (cookie vencido ou a conta pediu verificação). Entre na conta pelo navegador, exporte os cookies de novo e troque o *cookies/instagram.txt*.'
            : '📵 O Instagram do bot está desconectado. Avise o dono.'
        case 'instalacao': return `🛠️ Falta instalar o instagrapi no servidor (rode *scripts/instalar-downloader.sh*).`
        case 'rede': case 'tempo': return '🌐 O Instagram demorou demais pra responder. Tenta de novo.'
        default: return `😵 Deu ruim falando com o Instagram. Tenta de novo daqui a pouco (${p}stories @usuario).`
    }
}

// Lê o usuário dos argumentos ou responde explicando o uso. null = já respondeu.
async function pegarUsuario(ctx, nome) {
    if (!ligado(ctx)) { await ctx.responder(`📵 Os comandos do Instagram estão desligados neste grupo. Um admin liga com *${ctx.config.prefixo}stories on*.`); return null }
    const usuario = usuarioDe(ctx.args[0])
    if (!usuario) { await ctx.responder(`📸 Diga de quem: *${ctx.config.prefixo}${nome} @usuario* (ou o link do perfil).`); return null }
    return usuario
}

// Manda as mídias uma por uma. Retorna quantas foram.
async function enviarItens(ctx, itens, legenda) {
    let enviados = 0
    for (const [i, item] of itens.slice(0, LIMITES_INSTA.maxItens).entries()) {
        const buf = await baixarArquivo(item.url)
        if (!buf) continue
        const texto = [i === 0 ? legenda : '', ha(item.quando)].filter(Boolean).join('\n')
        await ctx.enviar(item.tipo === 'video' ? { video: buf, mimetype: 'video/mp4', caption: texto } : { image: buf, caption: texto })
        enviados++
    }
    return enviados
}

const botoesDoPerfil = (p, usuario, sem = '') => [
    ['stories', '📸 Stories'], ['destaques', '⭐ Destaques'], ['postsig', '🖼️ Posts'], ['perfilig', '👤 Perfil']
].filter(([cmd]) => cmd !== sem).slice(0, 3).map(([cmd, texto]) => ({ id: `${p}${cmd} @${usuario}`, texto }))

async function oferecerMais(ctx, usuario, texto, sem) {
    const p = ctx.config.prefixo
    if (botoesLigados(ctx.jid)) return ctx.enviarComBotoes(texto, botoesDoPerfil(p, usuario, sem))
    return ctx.enviar(`${texto}\nMais: *${p}destaques @${usuario}* · *${p}postsig @${usuario}* · *${p}perfilig @${usuario}*`)
}

const stories = {
    nome: 'stories',
    apelidos: ['verstories', 'storiesig'],
    descricao: 'Mostra os stories de agora de alguém do Instagram, pela conta do bot. Admins ligam ou desligam no grupo ("stories off")',
    uso: 'stories @usuario',
    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        if (arg === 'on' || arg === 'off') {
            if (ctx.ehGrupo && !(await ctx.souAdmin()) && !ehDono(ctx)) return ctx.responder('🔒 Só admins ligam ou desligam isso.')
            if (arg === 'on') { apagarConfigGrupo(ctx.jid, 'insta_off'); return ctx.responder('📸 Comandos do Instagram *ligados* aqui.') }
            salvarConfigGrupo(ctx.jid, 'insta_off', '1')
            return ctx.responder('📸 Comandos do Instagram *desligados* aqui.')
        }
        const usuario = await pegarUsuario(ctx, 'stories')
        if (!usuario) return
        ctx.reagir('📸').catch(() => {})
        const r = await consultar(ctx.usuarioId, 'stories', usuario)
        if (!r.ok) return ctx.responder(explicarErro(ctx, r, usuario))
        if (!r.itens.length) return oferecerMais(ctx, usuario, `📭 *@${usuario}* não tem stories agora.`, 'stories')
        const total = Math.min(r.itens.length, LIMITES_INSTA.maxItens)
        const enviados = await enviarItens(ctx, r.itens, `📸 Stories de *@${usuario}* (${total}${r.itens.length > total ? ` de ${r.itens.length}` : ''})`)
        if (!enviados) return ctx.responder('😵 Não consegui baixar os stories. Tenta de novo.')
        await oferecerMais(ctx, usuario, `✅ ${enviados} ${enviados === 1 ? 'story' : 'stories'} de *@${usuario}*.`, 'stories')
    }
}

const destaques = {
    nome: 'destaques',
    apelidos: ['highlights', 'destaqueig'],
    descricao: 'Lista os destaques de alguém do Instagram e manda o que você escolher',
    uso: 'destaques @usuario',
    async executar(ctx) {
        const p = ctx.config.prefixo
        // escolheu um destaque da lista: "!destaques @usuario #123"
        const id = ctx.args[1]?.match(/^#?(\d+)$/)?.[1]
        const usuario = await pegarUsuario(ctx, 'destaques')
        if (!usuario) return
        ctx.reagir('⭐').catch(() => {})
        if (id) {
            const r = await consultar(ctx.usuarioId, 'destaque', id)
            if (!r.ok) return ctx.responder(explicarErro(ctx, r, usuario))
            if (!r.itens.length) return ctx.responder('📭 Esse destaque está vazio.')
            const enviados = await enviarItens(ctx, r.itens, `⭐ *${r.titulo || 'Destaque'}* · @${usuario}${r.itens.length > LIMITES_INSTA.maxItens ? ` (${LIMITES_INSTA.maxItens} de ${r.itens.length})` : ''}`)
            if (!enviados) return ctx.responder('😵 Não consegui baixar esse destaque. Tenta de novo.')
            return
        }
        const r = await consultar(ctx.usuarioId, 'destaques', usuario)
        if (!r.ok) return ctx.responder(explicarErro(ctx, r, usuario))
        if (!r.destaques.length) return oferecerMais(ctx, usuario, `📭 *@${usuario}* não tem destaques.`, 'destaques')
        const linhas = r.destaques.map((d) => ({ id: `${p}destaques @${usuario} #${d.id}`, titulo: d.titulo, descricao: d.qtd ? `${d.qtd} ${d.qtd === 1 ? 'item' : 'itens'}` : undefined }))
        const reserva = [`⭐ Destaques de *@${usuario}*:`, ...r.destaques.map((d) => `• ${d.titulo}: *${p}destaques @${usuario} #${d.id}*`)].join('\n')
        await ctx.responderComLista(`⭐ *${r.destaques.length}* destaques de *@${usuario}*. Escolha um:`, { botao: '⭐ Ver destaques', secoes: [{ titulo: 'Destaques', linhas }], reserva })
    }
}

const posts = {
    nome: 'postsig',
    apelidos: ['igposts', 'postsinsta'],
    descricao: 'Manda os últimos posts de alguém do Instagram (até 6)',
    uso: 'postsig @usuario [quantos]',
    async executar(ctx) {
        const usuario = await pegarUsuario(ctx, 'postsig')
        if (!usuario) return
        const n = Math.min(Math.max(Number.parseInt(ctx.args[1], 10) || 3, 1), 6)
        ctx.reagir('🖼️').catch(() => {})
        const r = await consultar(ctx.usuarioId, 'posts', usuario, String(n))
        if (!r.ok) return ctx.responder(explicarErro(ctx, r, usuario))
        if (!r.itens.length) return ctx.responder(`📭 *@${usuario}* não tem posts.`)
        let enviados = 0
        for (const item of r.itens) {
            const buf = await baixarArquivo(item.url)
            if (!buf) continue
            const legenda = [item.legenda && `“${item.legenda.length > 200 ? `${item.legenda.slice(0, 200)}…` : item.legenda}”`,
                [ha(item.quando), item.fotos > 1 ? `${item.fotos} fotos` : ''].filter(Boolean).join(' · '), item.link].filter(Boolean).join('\n')
            await ctx.enviar(item.tipo === 'video' ? { video: buf, mimetype: 'video/mp4', caption: legenda } : { image: buf, caption: legenda })
            enviados++
        }
        if (!enviados) return ctx.responder('😵 Não consegui baixar os posts. Tenta de novo.')
        await oferecerMais(ctx, usuario, `✅ Últimos ${enviados} posts de *@${usuario}*.`, 'postsig')
    }
}

const perfil = {
    nome: 'perfilig',
    apelidos: ['igperfil', 'verinsta'],
    descricao: 'Mostra o perfil de alguém do Instagram (foto, bio, números) com botões pra ver stories, destaques e posts',
    uso: 'perfilig @usuario',
    async executar(ctx) {
        const usuario = await pegarUsuario(ctx, 'perfilig')
        if (!usuario) return
        const r = await consultar(ctx.usuarioId, 'perfil', usuario)
        if (!r.ok) return ctx.responder(explicarErro(ctx, r, usuario))
        const u = r.perfil
        const texto = [
            `👤 *${u.nome || u.usuario}*${u.verificado ? ' ☑️' : ''} · @${u.usuario}`,
            u.bio && `_${u.bio.length > 300 ? `${u.bio.slice(0, 300)}…` : u.bio}_`,
            `${numero(u.posts)} posts · ${numero(u.seguidores)} seguidores · ${numero(u.seguindo)} seguindo`,
            u.privado && (u.acesso ? '🔓 Privado (a conta do bot segue)' : '🔒 Privado (a conta do bot não segue)')
        ].filter(Boolean).join('\n')
        const foto = await baixarArquivo(u.foto)
        const p = ctx.config.prefixo
        const podeVer = !u.privado || u.acesso
        if (podeVer && botoesLigados(ctx.jid)) return ctx.responderComBotoes(texto, botoesDoPerfil(p, usuario, 'perfilig'), foto ? { imagem: foto } : undefined)
        const dica = podeVer ? `\n\n*${p}stories @${usuario}* · *${p}destaques @${usuario}* · *${p}postsig @${usuario}*` : ''
        return ctx.responder(foto ? { image: foto, caption: texto + dica } : texto + dica)
    }
}

const seguir = {
    nome: 'seguirig',
    apelidos: ['igseguir'],
    descricao: 'Faz a conta do bot seguir (ou pedir pra seguir) alguém no Instagram, pra ver perfis privados. Espera de 20s',
    cooldown: 20,
    uso: 'seguirig @usuario',
    async executar(ctx) {
        if (!ligado(ctx)) return ctx.responder(`📵 Os comandos do Instagram estão desligados neste grupo. Um admin liga com *${ctx.config.prefixo}stories on*.`)
        const usuario = usuarioDe(ctx.args[0])
        if (!usuario) return ctx.responder(`➕ Diga quem: *${ctx.config.prefixo}seguirig @usuario*.`)
        const r = await consultar(ctx.usuarioId, 'seguir', usuario)
        if (!r.ok) return ctx.responder(explicarErro(ctx, r, usuario))
        return ctx.responder(r.pedido
            ? `📨 Pedido pra seguir *@${usuario}* enviado. Quando aceitarem, dá pra ver os stories.`
            : `✅ A conta do bot agora segue *@${usuario}*.`)
    }
}

export default stories
export const extras = [destaques, posts, perfil, seguir]
