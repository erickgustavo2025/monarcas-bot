// GPU do Kaggle sob demanda: !gpu ligar sobe uma sessão com o modelo carregado e ela fica buscando pedidos
// no bot. O Kaggle só faz chamadas de saída (o bot abre uma portinha temporária protegida por senha aleatória).
// Desliga sozinha: por inatividade, por tempo máximo, quando o bot encerra, e a própria sessão se encerra se
// perder contato com o bot (assim a cota não é gasta à toa mesmo se o bot cair de repente).
import http from 'node:http'
import { spawn } from 'node:child_process'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const KAGGLE = join(RAIZ, '.venv-kaggle/bin/kaggle')
const BUILD = join(RAIZ, 'scripts/kaggle/.build-gpu')

// valores (com variáveis de ambiente só pros testes)
const num = (nome, padrao) => Number(process.env[nome] ?? padrao)
const PORTA = () => num('GPU_PORTA', 8787)
const OCIOSO_MS = () => num('GPU_OCIOSO_MS', 20 * 60_000) // desliga depois de tanto tempo sem pedidos
const SESSAO_MAX_S = () => num('GPU_SESSAO_MAX_S', 3 * 3600) // limite de duração de uma sessão
const OFFLINE_S = () => num('GPU_OFFLINE_S', 90) // a sessão se encerra se ficar tanto tempo sem falar com o bot
const PRONTA_MAX_MS = () => num('GPU_PRONTA_MAX_MS', 12 * 60_000) // quanto esperar o modelo carregar
const TIMEOUT_PEDIDO_MS = () => num('GPU_PEDIDO_MS', 4 * 60_000)
const MAX_FILA = 8
const LONGPOLL_MS = () => num('GPU_LONGPOLL_MS', 25_000)

const MODELO = { id: 'RunDiffusion/Juggernaut-XL-v9', passos: 30, precisao: 'fp16', tamanho: 1024, guidance: 6 }

const estado = {
    fase: 'desligada', // desligada | iniciando | pronta | desligando
    segredo: null, url: null, servidor: null, tunel: null, local: null,
    inicio: 0, ultimaAtividade: 0, geradas: 0, avisar: null, monitor: null, timerPronta: null
}
const fila = [] // pedidos esperando: { id, prompt, resolve, reject, timer }
const emAndamento = new Map() // id -> pedido já entregue a uma placa
const aguardando = new Set() // respostas do /next esperando pedido
let contador = 0

export const gpuPronta = () => estado.fase === 'pronta'
export const gpuAtiva = () => estado.fase === 'pronta' || estado.fase === 'iniciando'
export function estadoGpu() {
    return {
        fase: estado.fase, geradas: estado.geradas, fila: fila.length, emAndamento: emAndamento.size, placasEsperando: aguardando.size,
        minutos: estado.inicio ? Math.round((Date.now() - estado.inicio) / 60_000) : 0,
        ociosoMin: estado.ultimaAtividade ? Math.round((Date.now() - estado.ultimaAtividade) / 60_000) : 0,
        modelo: MODELO.id, url: estado.url
    }
}

// ---------- servidor local (só 127.0.0.1; o mundo de fora só chega por aqui pelo túnel, com senha) ----------
function segredoOk(url) {
    const dado = Buffer.from(url.searchParams.get('s') ?? '')
    const real = Buffer.from(estado.segredo ?? '')
    return dado.length === real.length && real.length > 0 && timingSafeEqual(dado, real)
}

function responder(res, status, corpo = '', tipo = 'application/json') {
    res.writeHead(status, { 'content-type': tipo })
    res.end(corpo)
}

function descartarSemPermissao() {
    for(let i=fila.length-1;i>=0;i--){
        if(fila[i].permitido())continue
        const [pedido]=fila.splice(i,1)
        clearTimeout(pedido.timer)
        pedido.reject(new Error('consentimento retirado'))
    }
}
function entregar(res) {
    const pedido = fila.shift()
    emAndamento.set(pedido.id, pedido)
    responder(res, 200, JSON.stringify({ id: pedido.id, prompt: pedido.prompt }))
}

function lerCorpo(req, max = 12 * 1024 * 1024) {
    return new Promise((ok, erro) => {
        const partes = []; let total = 0
        req.on('data', (c) => { total += c.length; if (total > max) { erro(new Error('grande demais')); req.destroy() } else partes.push(c) })
        req.on('end', () => ok(Buffer.concat(partes)))
        req.on('error', erro)
    })
}

async function tratarRequisicao(req, res) {
    const url = new URL(req.url, 'http://x')
    if (!segredoOk(url)) return responder(res, 403, '{"erro":"proibido"}')

    if (req.method === 'GET' && url.pathname === '/ping') return responder(res, 200, 'monarcas-ok', 'text/plain')
    if (req.method === 'GET' && url.pathname === '/next') {
        if (estado.fase === 'iniciando') { estado.fase = 'pronta'; avisarUma('✅ GPU pronta! O Juggernaut XL está carregado. Use *!imagine ...* (só dono) e *!gpu desligar* quando terminar.') }
        if (estado.fase === 'desligando') return responder(res, 200, JSON.stringify({ stop: true, motivo: estado.motivo ?? '' }))
        descartarSemPermissao()
        if (fila.length) return entregar(res)
        aguardando.add(res)
        const timer = setTimeout(() => { aguardando.delete(res); if (!res.writableEnded) responder(res, 204) }, LONGPOLL_MS())
        res.on('close', () => { clearTimeout(timer); aguardando.delete(res) })
        return
    }
    if (req.method === 'POST' && url.pathname === '/result') {
        const pedido = emAndamento.get(url.searchParams.get('id'))
        const corpo = await lerCorpo(req).catch(() => null)
        if (!pedido || !corpo?.length) return responder(res, 400, '{"erro":"inválido"}')
        emAndamento.delete(pedido.id); clearTimeout(pedido.timer)
        estado.geradas++; estado.ultimaAtividade = Date.now()
        if(pedido.permitido())pedido.resolve(corpo)
        else pedido.reject(new Error('consentimento retirado'))
        return responder(res, 200, '{"ok":true}')
    }
    if (req.method === 'POST' && url.pathname === '/erro') {
        const pedido = emAndamento.get(url.searchParams.get('id'))
        await lerCorpo(req, 1024).catch(() => null)
        if (pedido) { emAndamento.delete(pedido.id); clearTimeout(pedido.timer); pedido.reject(new Error(`a GPU falhou: ${url.searchParams.get('m') ?? ''}`)) }
        return responder(res, 200, '{"ok":true}')
    }
    responder(res, 404, '{"erro":"não existe"}')
}

function despachar() {
    descartarSemPermissao()
    while (fila.length && aguardando.size) {
        const res = aguardando.values().next().value
        aguardando.delete(res)
        if (!res.writableEnded) entregar(res)
    }
}

// ---------- pedidos de imagem ----------
export function solicitarImagem(prompt,permitido=()=>false,signal) {
    if(signal?.aborted||!permitido())return Promise.reject(new Error('sem consentimento'))
    descartarSemPermissao()
    if (estado.fase !== 'pronta') return Promise.reject(new Error('GPU não está pronta'))
    if (fila.length >= MAX_FILA) return Promise.reject(new Error('fila cheia'))
    return new Promise((resolve, reject) => {
        const limpar=()=>signal?.removeEventListener('abort',cancelar)
        const pedido = { id: String(++contador), prompt, permitido,
            resolve:valor=>{limpar();resolve(valor)},reject:erro=>{limpar();reject(erro)} }
        const cancelar=()=>{
            const i=fila.indexOf(pedido);if(i>=0)fila.splice(i,1)
            emAndamento.delete(pedido.id);clearTimeout(pedido.timer)
            pedido.reject(new Error('consentimento retirado'))
        }
        signal?.addEventListener('abort',cancelar,{once:true})
        pedido.timer = setTimeout(() => {
            const i = fila.indexOf(pedido); if (i >= 0) fila.splice(i, 1)
            emAndamento.delete(pedido.id)
            pedido.reject(new Error('tempo esgotado'))
        }, TIMEOUT_PEDIDO_MS())
        fila.push(pedido)
        estado.ultimaAtividade = Date.now()
        despachar()
    })
}

// ---------- sessão do Kaggle ----------
function avisarUma(texto) {
    const f = estado.avisar
    if (f) f(texto).catch?.(() => {})
}

function usuarioKaggle() {
    return new Promise((ok, falha) => {
        const p = spawn(KAGGLE, ['config', 'view'])
        let saida = ''
        p.stdout.on('data', (d) => { saida += d }); p.stderr.on('data', (d) => { saida += d })
        p.on('close', () => {
            const m = saida.match(/username\W+([A-Za-z0-9_-]+)/i)
            m && !/authentication required/i.test(saida) ? ok(m[1]) : falha(new Error('conta do Kaggle não vinculada'))
        })
    })
}

function gerarScript(url, segredo) {
    return readFileSync(join(RAIZ, 'scripts/kaggle/servidor-gpu.py'), 'utf8')
        .replaceAll('__URL__', url).replaceAll('__SEGREDO__', segredo).replaceAll('__MODELO__', MODELO.id)
        .replaceAll('__PASSOS__', String(MODELO.passos)).replaceAll('__PRECISAO__', MODELO.precisao)
        .replaceAll('__TAMANHO__', String(MODELO.tamanho)).replaceAll('__GUIDANCE__', String(MODELO.guidance))
        .replaceAll('__OFFLINE__', String(OFFLINE_S()))
}

function enviarParaOKaggle(url, segredo) {
    return new Promise(async (ok, falha) => {
        try {
            const dono = await usuarioKaggle()
            rmSync(BUILD, { recursive: true, force: true }); mkdirSync(BUILD, { recursive: true })
            writeFileSync(join(BUILD, 'script.py'), gerarScript(url, segredo))
            writeFileSync(join(BUILD, 'kernel-metadata.json'), JSON.stringify({
                id: `${dono}/monarcas-gpu`, title: 'Monarcas GPU', code_file: 'script.py', language: 'python', kernel_type: 'script',
                is_private: 'true', enable_gpu: 'true', enable_internet: 'true', machine_shape: 'NvidiaTeslaT4',
                dataset_sources: [], competition_sources: [], kernel_sources: [], model_sources: []
            }, null, 2))
            const p = spawn(KAGGLE, ['kernels', 'push', '-p', BUILD, '-t', String(SESSAO_MAX_S()), '--accelerator', 'NvidiaTeslaT4'])
            let saida = ''
            p.stdout.on('data', (d) => { saida += d }); p.stderr.on('data', (d) => { saida += d })
            p.on('close', (codigo) => { rmSync(join(BUILD, 'script.py'), { force: true }); codigo === 0 ? ok() : falha(new Error(`o Kaggle recusou o envio: ${saida.slice(-200)}`)) })
        } catch (e) { falha(e) }
    })
}

// Acha o endereço público do túnel na saída do ssh. Só aceita hosts de túnel (*.lhr.life); páginas do
// próprio serviço (admin.localhost.run, localhost.run/docs...) NÃO servem.
export function enderecoDoTunel(texto) {
    for (const m of String(texto).matchAll(/https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*)\.lhr\.life/gi)) {
        if (!/^(admin|www|docs|localhost)$/i.test(m[1])) return m[0].toLowerCase()
    }
    return null
}
const resumoSaida = (t) => String(t).replace(/\s+/g, ' ').slice(0, 250)

// Antes de mandar qualquer coisa pro Kaggle: o endereço precisa responder DE FORA, com a senha certa.
async function confirmarTunel(url, segredo) {
    let ultimo = ''
    for (let i = 0; i < 8; i++) {
        try {
            const r = await fetch(`${url}/ping?s=${segredo}`, { signal: AbortSignal.timeout(6000) })
            const corpo = await r.text()
            if (r.status === 200 && corpo.includes('monarcas-ok')) return
            ultimo = `HTTP ${r.status}`
        } catch (e) { ultimo = e.message }
        await new Promise((r) => setTimeout(r, 2000))
    }
    throw new Error(`o endereço do túnel (${url}) não respondeu de fora (${ultimo})`)
}

function abrirTunel(porta) {
    return new Promise((ok, falha) => {
        const p = spawn('ssh', ['-o', 'StrictHostKeyChecking=accept-new', '-o', 'ServerAliveInterval=15', '-o', 'ExitOnForwardFailure=yes', '-R', `80:127.0.0.1:${porta}`, 'nokey@localhost.run'])
        const limite = setTimeout(() => { p.kill(); falha(new Error(`o túnel não respondeu em 25s. O ssh disse: ${resumoSaida(saida)}`)) }, 25_000)
        let saida = ''
        const ler = (d) => {
            saida += String(d)
            const url = enderecoDoTunel(saida)
            if (url) { clearTimeout(limite); ok({ proc: p, url }) }
        }
        p.stdout.on('data', ler); p.stderr.on('data', ler)
        p.on('close', () => { clearTimeout(limite); if (estado.fase !== 'desligada') desligarGpu('o túnel caiu').catch(() => {}) })
        p.on('error', falha)
    })
}

export async function ligarGpu({ avisar }) {
    if (estado.fase !== 'desligada') throw new Error(`a GPU já está ${estado.fase}`)
    estado.fase = 'iniciando'
    estado.avisar = avisar; estado.segredo = randomBytes(24).toString('hex'); estado.motivo = null
    estado.inicio = estado.ultimaAtividade = Date.now(); estado.geradas = 0
    try {
        const porta = PORTA()
        estado.servidor = http.createServer((req, res) => tratarRequisicao(req, res).catch(() => { try { responder(res, 500, '{}') } catch {} }))
        await new Promise((ok, falha) => { estado.servidor.once('error', falha); estado.servidor.listen(porta, '127.0.0.1', ok) })

        if (process.env.GPU_TESTE_LOCAL === '1') {
            // teste: sem túnel e sem Kaggle, um trabalhador local simula a sessão
            estado.url = `http://127.0.0.1:${porta}`
            const script = join(BUILD, 'script-teste.py'); mkdirSync(BUILD, { recursive: true })
            writeFileSync(script, gerarScript(estado.url, estado.segredo))
            estado.local = spawn('python3', [script], { env: { ...process.env, MODO_TESTE: '1' }, stdio: ['ignore', 'pipe', 'pipe'] })
            estado.local.stdout.on('data', (d) => process.env.GPU_VERBOSO && process.stdout.write(`[sessão] ${d}`))
            estado.local.on('close', () => { if (estado.fase === 'pronta' || estado.fase === 'iniciando') desligarGpu('a sessão se encerrou').catch(() => {}) })
        } else {
            const t = await abrirTunel(porta)
            estado.tunel = t.proc; estado.url = t.url
            await confirmarTunel(t.url, estado.segredo)
            await enviarParaOKaggle(t.url, estado.segredo)
        }
        estado.timerPronta = setTimeout(() => { if (estado.fase === 'iniciando') desligarGpu('o modelo não carregou a tempo').catch(() => {}) }, PRONTA_MAX_MS())
        estado.monitor = setInterval(verificar, num('GPU_MONITOR_MS', 10_000))
        estado.monitor.unref?.()
    } catch (erro) {
        await desligarGpu(`falha ao ligar: ${erro.message}`)
        throw erro
    }
}

function verificar() {
    if (estado.fase === 'pronta' && Date.now() - estado.ultimaAtividade > OCIOSO_MS() && !fila.length && !emAndamento.size) desligarGpu(`${Math.round(OCIOSO_MS() / 60000)} min sem pedidos`).catch(() => {})
    else if (estado.fase !== 'desligada' && Date.now() - estado.inicio > SESSAO_MAX_S() * 1000) desligarGpu('limite de tempo da sessão').catch(() => {})
}

export async function desligarGpu(motivo = 'pedido do dono') {
    if (estado.fase === 'desligada' || estado.fase === 'desligando') return
    estado.fase = 'desligando'; estado.motivo = motivo
    clearInterval(estado.monitor); clearTimeout(estado.timerPronta)
    // avisa as placas (as que estão esperando recebem "parar" na hora; as ocupadas, no próximo pedido)
    for (const res of aguardando) { aguardando.delete(res); if (!res.writableEnded) responder(res, 200, JSON.stringify({ stop: true, motivo })) }
    for (const p of [...fila, ...emAndamento.values()]) { clearTimeout(p.timer); p.reject(new Error(`GPU desligada (${motivo})`)) }
    fila.length = 0; emAndamento.clear()
    // dá uns segundos pra sessão ler o "parar"; se não ler, ela mesma se encerra por falta de contato
    await new Promise((ok) => setTimeout(ok, num('GPU_ESPERA_PARAR_MS', 4000)))
    try { estado.tunel?.kill('SIGKILL') } catch {}
    // (nos testes dá pra deixar a sessão simulada viva, pra provar que ela obedece ao aviso de parar)
    if (process.env.GPU_TESTE_NAO_MATAR_LOCAL !== '1') { try { estado.local?.kill('SIGKILL') } catch {} }
    await new Promise((ok) => (estado.servidor ? estado.servidor.close(() => ok()) || estado.servidor.closeAllConnections?.() : ok()))
    estado.servidor = estado.tunel = estado.local = null; estado.url = null; estado.segredo = null
    const aviso = estado.avisar; estado.avisar = null
    estado.fase = 'desligada'
    const minutos = estado.inicio ? Math.round((Date.now() - estado.inicio) / 60_000) : 0
    estado.inicio = 0
    aviso?.(`🔌 GPU desligada (${motivo}). Ficou ${minutos} min ligada e gerou ${estado.geradas} imagem(ns).`)?.catch?.(() => {})
}

// garante que nada fica pendurado se o bot for encerrado (o ssh é morto aqui; a sessão do Kaggle se encerra por falta de contato)
export function matarTudoSincrono() {
    try { estado.tunel?.kill('SIGKILL') } catch {}
    try { estado.local?.kill('SIGKILL') } catch {}
}
