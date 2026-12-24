import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Imagem do menu (opcional): personalizado/menu.jpg ou .png na pasta do bot. Fica fora do git, cada um põe a sua.
const ARQUIVOS_IMAGEM = ['menu.jpg', 'menu.png'].map((n) => fileURLToPath(new URL(`../../../personalizado/${n}`, import.meta.url)))
let imagemCache
function imagemDoMenu() {
    if (imagemCache === undefined) {
        const arquivo = ARQUIVOS_IMAGEM.find((a) => existsSync(a))
        imagemCache = arquivo ? readFileSync(arquivo) : null
    }
    return imagemCache
}

const NUMEROS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟']
const numero = (i) => NUMEROS[i] ?? `*${i + 1}.*`
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1)
const SEM_ACENTO = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function saudacao() {
    const hora = Number(new Date().toLocaleString('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }))
    if (hora < 5) return 'Boa madrugada'
    if (hora < 12) return 'Bom dia'
    if (hora < 18) return 'Boa tarde'
    return 'Boa noite'
}

// O que vai em cima da lista: só o essencial (a lista já mostra as categorias)
const total = (visiveis) => visiveis.reduce((s, c) => s + c.cmds.length, 0)
const topoPrincipal = (ctx) => `👑 *${ctx.config.nomeBot.toUpperCase()}*\n${saudacao()}, *${ctx.nome}*!`
const rodapePrincipal = (ctx, visiveis) => `${total(visiveis)} comandos · ${ctx.config.prefixo}ajuda <comando>`
const topoCategoria = ({ info }) => `${info.emoji} *${info.nome.toUpperCase()}*`
const rodapeCategoria = (ctx, { cmds }) => `${cmds.length} ${cmds.length === 1 ? 'comando' : 'comandos'} · ${ctx.config.prefixo}menu volta`

// Versões completas em texto: vão quando a lista não aparece (botões desligados ou o WhatsApp recusou)
function menuPrincipal(ctx, visiveis) {
    const { config, nome } = ctx
    const linhas = [
        `╭━━━〔 👑 *${config.nomeBot.toUpperCase()}* 〕━━━⬣`,
        `┃ 👋 ${saudacao()}, *${nome}*!`,
        `┃ 🧩 ${total(visiveis)} comandos disponíveis`,
        '┃',
        '┃ 📂 *Categorias disponíveis*',
        '┃'
    ]
    visiveis.forEach(({ info, cmds }, i) => linhas.push(`┃ ${numero(i)} ${info.emoji} ${info.nome} (${cmds.length})`))
    linhas.push(
        '┃',
        `┃ 💡 Toque em *Ver categorias*, responda com o *número* ou use *${config.prefixo}menu <categoria>*`,
        `┃ 🔎 *${config.prefixo}ajuda <comando>* mostra os detalhes`,
        `┃ 🐉 *${config.prefixo}rpg* — o RPG inteiro num lugar só`,
        '╰━━━━━━━━━━━━━━━━⬣'
    )
    return linhas.join('\n')
}

function menuCategoria(ctx, { info, cmds }) {
    return [
        `╭━━━〔 ${info.emoji} *${info.nome.toUpperCase()}* 〕━━━⬣`,
        '┃ 📜 *Comandos disponíveis*',
        '┃',
        ...cmds.map((c) => `┃ 🔥 ${c.nome}`),
        '┃',
        `┃ 💀 Use o prefixo *${ctx.config.prefixo}* antes do comando`,
        `┃ 🔎 Toque em *Ver comandos* ou use *${ctx.config.prefixo}ajuda <comando>*`,
        `┃ ↩️ *${ctx.config.prefixo}menu* volta pro início`,
        '╰━━━━━━━━━━━━━━━━⬣'
    ].join('\n')
}

// Lista com as categorias (em páginas): escolher é o mesmo que mandar "!menu N"
function listaDeCategorias(ctx, visiveis) {
    return {
        botao: '📂 Ver categorias',
        imagem: imagemDoMenu() ?? undefined,
        rodape: rodapePrincipal(ctx, visiveis),
        reserva: menuPrincipal(ctx, visiveis),
        secoes: [{
            titulo: 'Atalhos',
            linhas: [
                { id: `${ctx.config.prefixo}rpg`, titulo: '🐉 RPG', descricao: 'O RPG inteiro num lugar só' },
                { id: `${ctx.config.prefixo}guia`, titulo: '🗺️ Guia', descricao: 'Como jogar: dinheiro, RPG, PvP e clãs' }
            ]
        }, {
            titulo: 'Categorias',
            linhas: visiveis.map(({ info, cmds }, i) => ({ id: `${ctx.config.prefixo}menu ${i + 1}`, titulo: `${info.emoji} ${maiuscula(info.nome)}`, descricao: `${cmds.length} ${cmds.length === 1 ? "comando" : "comandos"}` }))
        }]
    }
}

// Lista com os comandos da categoria: tocar num comando mostra o !ajuda dele
function listaDeComandos(ctx, { info, cmds }) {
    const linhas = cmds.map((c) => ({ id: `${ctx.config.prefixo}ajuda ${c.nome}`, titulo: `${ctx.config.prefixo}${c.nome}`, descricao: c.descricao }))
    return {
        botao: '📜 Ver comandos', rodape: rodapeCategoria(ctx, { cmds }), reserva: menuCategoria(ctx, { info, cmds }),
        secoes: [{ titulo: `${info.emoji} ${maiuscula(info.nome)}`, linhas }]
    }
}

export default {
    nome: 'menu',
    apelidos: ['comandos', 'start'],
    descricao: 'Mostra as categorias e os comandos do bot',
    uso: 'menu [categoria]',

    async executar(ctx) {
        const { registro, categorias, args } = ctx

        // só mostra categoria que tem comando (os ocultos continuam funcionando, só não aparecem aqui)
        const visiveis = Object.entries(categorias)
            .map(([id, info]) => ({ id, info, cmds: registro.lista.filter((c) => c.categoria === id && !c.oculto) }))
            .filter((c) => c.cmds.length > 0)

        const pedido = args.join(' ').toLowerCase().trim()
        if (!pedido) {
            ctx.esperarNumeroDoMenu()
            return ctx.responderComLista(topoPrincipal(ctx), listaDeCategorias(ctx, visiveis))
        }

        const chave = SEM_ACENTO(pedido)
        const escolhida = /^\d+$/.test(pedido)
            ? visiveis[Number(pedido) - 1]
            : visiveis.find((c) => c.id === chave || SEM_ACENTO(c.info.nome) === chave || SEM_ACENTO(c.info.nome).startsWith(chave))

        if (!escolhida) {
            ctx.esperarNumeroDoMenu()
            return ctx.responder(`🤔 Não achei essa categoria. Manda *${ctx.config.prefixo}menu* pra ver as opções.`)
        }

        ctx.pararDeEsperarMenu()
        return ctx.responderComLista(topoCategoria(escolhida), listaDeComandos(ctx, escolhida))
    }
}
