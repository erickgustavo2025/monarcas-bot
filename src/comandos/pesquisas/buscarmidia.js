import { buscarNoYoutube, buscarNoSoundcloud, mensagemDeErro } from '../../baixar.js'

const medalhas = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣']
const limpar = (t) => String(t ?? '').replace(/[\n\r*_`~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)

const busca = (nome, apelidos, emoji, titulo, funcao, dica) => ({
    nome, apelidos, descricao: `${emoji} Pesquisa no ${titulo} e mostra os 5 primeiros resultados com link`, uso: `${nome} o que procurar`, cooldown: 6,
    async executar(ctx) {
        const termo = ctx.args.join(' ').trim()
        if (!termo) return ctx.responder(`${emoji} O que procurar? *${ctx.config.prefixo}${nome} nome do vídeo*`)
        if (termo.length > 150) return ctx.responder('🔎 Busca grande demais (máx. 150 caracteres).')
        try {
            const lista = await funcao(termo, 5)
            if (!lista.length) return ctx.responder(`${emoji} Não achei nada pra "${limpar(termo)}".`)
            await ctx.responder([`${emoji} *${titulo}: ${limpar(termo)}*`, '', ...lista.map((r, i) => `${medalhas[i]} *${limpar(r.titulo)}*\n    ⏱️ ${r.duracao ?? '?'} · ${limpar(r.canal)}\n    ${r.url}`), '', dica(ctx.config.prefixo)].join('\n'))
        } catch (erro) {
            console.error(`Erro no ${nome}:`, erro.message)
            await ctx.responder(mensagemDeErro(erro))
        }
    }
})

export default busca('yts', ['ytsearch', 'buscaryt'], '▶️', 'YouTube', buscarNoYoutube, (p) => `Pra baixar: *${p}ytmp4 link* (vídeo) ou *${p}ytmp3 link* (áudio), ou direto *${p}play nome*`)
export const extras = [busca('scs', ['soundcloudsearch', 'buscarsc'], '🎧', 'SoundCloud', buscarNoSoundcloud, (p) => `Pra baixar: *${p}soundcloud link*`)]
