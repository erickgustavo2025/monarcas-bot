import { ehDono } from '../../dono.js'
import { gpuPronta, solicitarImagem } from '../../gpu.js'
import { acompanharRequisicao, capturarPermissaoIa, impedimentoIa } from '../../privacidade-ia.js'

// O Pollinations (gratuito) só aceita 1 imagem a cada 45s por conexão de internet: esse limite vale pro
// BOT INTEIRO. Então os pedidos entram numa fila e são feitos um por vez, e a imagem chega sozinha
// quando chega a vez de cada um.
const INTERVALO = 46_000
const MAX_FILA = 6
const TENTATIVAS = 3

const fila = [] // { ctx, prompt, usuarioId, tentativas }
let liberaEm = 0
let rodando = false

const segundos = (ms) => Math.max(1, Math.ceil(ms / 1000))
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
// quanto falta pra um pedido na posição `pos` (0 = o primeiro da fila) ser atendido. Quem está na frente já
// reservou o intervalo em `liberaEm`, então o 2º espera só esse resto e cada seguinte soma mais um intervalo.
const esperaEstimada = (pos) => {
    const resto = Math.max(0, liberaEm - Date.now())
    return pos === 0 ? resto : resto + (pos - 1) * INTERVALO
}

async function gerar(prompt,signal) {
    const r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&nologo=true&seed=${Math.floor(Math.random() * 1e6)}`, {
        signal: AbortSignal.any([signal,AbortSignal.timeout(45_000)]), headers: { 'user-agent': 'MonarcasBot/1.0' }
    })
    if (r.status === 402 || r.status === 429) {
        const corpo = await r.text().catch(() => '')
        return { limite: Number(corpo.match(/retry after (\d+)s/i)?.[1] ?? 45) + 1 }
    }
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const tipo = r.headers.get('content-type') ?? ''
    if (!tipo.startsWith('image/')) throw new Error(`resposta não é imagem (${tipo})`)
    const imagem = Buffer.from(await r.arrayBuffer())
    if (imagem.length > 8 * 1024 * 1024) throw new Error('imagem grande demais')
    return { imagem }
}

function retirar(item){
    const i=fila.indexOf(item)
    if(i>=0)fila.splice(i,1)
    item.emVoo.signal.removeEventListener('abort',item.aoSair)
    item.emVoo.finalizar()
}

async function processarFila() {
    if (rodando) return
    rodando = true
    try {
        while (fila.length) {
            const espera = liberaEm - Date.now()
            if (espera > 0) await dormir(espera)
            const item = fila[0]
            if (!item)continue // fila esvaziada por revogação durante a espera
            if (!item.permitido()) { retirar(item); continue }
            item.ctx.reagir('🎨').catch(() => {})
            liberaEm = Date.now() + INTERVALO // reserva o intervalo, mesmo se falhar
            try {
                const r = await gerar(item.prompt,item.emVoo.signal)
                if(!item.permitido()){retirar(item);continue}
                if (r.limite) { // o serviço ainda não liberou: espera o tempo que ele pediu e tenta de novo
                    liberaEm = Date.now() + r.limite * 1000
                    if (++item.tentativas >= TENTATIVAS) throw new Error('limite do serviço persistiu')
                    continue
                }
                retirar(item)
                if(item.permitido()) await item.ctx.responder({ image: r.imagem, caption: `🎨 _${item.prompt}_` },item.permitido)
            } catch (erro) {
                console.error('Erro no !imagine (sem conteúdo).')
                retirar(item)
                liberaEm = Math.max(liberaEm, Date.now() + 10_000)
                if(item.permitido())await item.ctx.responder(erro.name === 'TimeoutError' ? '🎨 O gerador demorou demais. Tenta de novo daqui a pouco.' : '🎨 O gerador de imagens falhou nesse pedido. Tenta de novo daqui a pouco.',item.permitido).catch(() => {})
            }
        }
    } finally {
        rodando = false
    }
}

export default {
    nome: 'imagine',
    apelidos: ['imagem-ia', 'gerarimagem', 'ia-img'],
    descricao: 'Gera uma imagem por inteligência artificial. O gerador gratuito faz 1 imagem a cada ~45s pro bot todo, então os pedidos entram numa fila e a imagem chega sozinha. Em inglês costuma sair melhor',
    uso: 'imagine um gato astronauta na lua',
    async executar(ctx) {
        const prompt = ctx.texto.replace(/^\S+\s*/, '').trim()
        if (!prompt) return ctx.responder(`🎨 Descreva a imagem: *${ctx.config.prefixo}imagine um gato astronauta na lua*`)
        if (prompt.length > 200) return ctx.responder('🎨 Descrição grande demais (máx. 200 caracteres).')
        const impedimento=impedimentoIa(ctx)
        if(impedimento)return ctx.responder(impedimento)
        const permitido=capturarPermissaoIa(ctx)
        // GPU do Kaggle ligada: o dono gera com o Juggernaut (sem filtro, por isso só o dono). Os outros seguem no Pollinations.
        if (gpuPronta() && ehDono(ctx)) {
            ctx.reagir('🎨').catch(() => {})
            const emVoo=acompanharRequisicao(permitido)
            try {
                const jpeg = await solicitarImagem(prompt,permitido,emVoo.signal)
                if(permitido())return ctx.responder({ image: jpeg, caption: `🎨 _${prompt}_` },permitido)
                return
            } catch (erro) {
                if(permitido())return ctx.responder('🎨 A GPU não conseguiu concluir o pedido.',permitido)
                return
            }finally{emVoo.finalizar()}
        }
        if (fila.some((i) => i.usuarioId === ctx.usuarioId)) return ctx.responder('🎨 Você já tem uma imagem na fila. Espera ela sair antes de pedir outra!')
        if (fila.length >= MAX_FILA) return ctx.responder(`🎨 A fila de imagens está cheia (${MAX_FILA} pedidos). Tenta de novo daqui a pouco.`)

        const posicao = fila.length
        const emVoo=acompanharRequisicao(permitido)
        const item={ctx,prompt,usuarioId:ctx.usuarioId,tentativas:0,permitido,emVoo}
        item.aoSair=()=>retirar(item)
        emVoo.signal.addEventListener('abort',item.aoSair,{once:true})
        fila.push(item)
        const espera = esperaEstimada(posicao)
        try{await ctx.responder(posicao === 0 && espera <= 1000
            ? '🎨 Gerando... (leva uns 10 segundos)'
            : `🎨 Entrou na fila! Você é o(a) *${posicao + 1}º*. A imagem chega sozinha em uns *${segundos(espera + 8000)}s* (o gerador gratuito faz 1 a cada 45s).`,permitido)
        }catch(erro){retirar(item);throw erro}
        processarFila().catch(() => console.error('Erro na fila de imagens (sem conteúdo).'))
    }
}
