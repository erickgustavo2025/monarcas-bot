// Instagram pela conta compartilhada do bot: chama o scripts/insta.py (instagrapi no .venv-dl) e baixa as mídias.
// Tem cache curto e limites (por pessoa e geral por hora) pra a conta não ser bloqueada por excesso de uso.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sessionidInstagram } from './cookies.js'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PY_VENV = join(RAIZ, '.venv-dl/bin/python3')
const SCRIPT = join(RAIZ, 'scripts/insta.py')
const SESSAO = join(RAIZ, 'dados/insta-sessao.json')
const DEMO = () => process.env.MONARCAS_INSTA_DEMO === '1'

export const LIMITES_INSTA = {
    porHora: 40, // chamadas ao Instagram por hora, somando todo mundo
    seguirPorHora: 15, // seguir muita gente rápido é o que mais faz o Instagram bloquear a conta
    esperaPessoaMs: 30_000, // entre um pedido e outro da mesma pessoa
    cacheMs: 10 * 60_000,
    tempoMaxMs: 90_000,
    bytesMidia: 16 * 1024 * 1024,
    maxItens: 10
}

const cache = new Map() // "cmd arg" -> { quando, dados }
let chamadas = [] // horários das chamadas de verdade (última hora)
let seguidas = [] // horários dos pedidos pra seguir (última hora)
const ultimoPedido = new Map() // usuário -> quando

export const configurado = () => DEMO() || Boolean(sessionidInstagram())

// Normaliza "@fulano", "fulano", links do perfil ou de story. null se não parecer um usuário.
export function usuarioDe(texto) {
    let t = String(texto ?? '').trim()
    const link = t.match(/instagram\.com\/(?:stories\/)?([A-Za-z0-9._]{1,30})/i)
    if (link) t = link[1]
    t = t.replace(/^@/, '').toLowerCase()
    if (!/^[a-z0-9._]{1,30}$/.test(t) || ['p', 'reel', 'reels', 'stories', 'explore', 'tv'].includes(t)) return null
    return t
}

// Quanto falta (ms) pra pessoa ou a conta poderem pedir de novo. 0 = pode.
export function espera(usuarioId) {
    const agora = Date.now()
    chamadas = chamadas.filter((t) => agora - t < 3600_000)
    const pessoa = (ultimoPedido.get(usuarioId) ?? 0) + LIMITES_INSTA.esperaPessoaMs - agora
    const geral = chamadas.length >= LIMITES_INSTA.porHora ? chamadas[0] + 3600_000 - agora : 0
    return { pessoa: Math.max(0, pessoa), geral: Math.max(0, geral) }
}

function rodarScript(args) {
    return new Promise((ok) => {
        const python = existsSync(PY_VENV) ? PY_VENV : 'python3'
        const env = { ...process.env, MONARCAS_INSTA_SESSAO: SESSAO, MONARCAS_INSTA_SESSIONID: DEMO() ? '' : (sessionidInstagram() ?? '') }
        const p = spawn(python, ['-I', SCRIPT, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] })
        let saida = ''; let erro = ''
        p.stdout.on('data', (d) => { if (saida.length < 2_000_000) saida += d })
        p.stderr.on('data', (d) => { if (erro.length < 20_000) erro += d })
        const timer = setTimeout(() => p.kill('SIGKILL'), LIMITES_INSTA.tempoMaxMs)
        p.on('error', () => { clearTimeout(timer); ok({ ok: false, erro: 'instalacao' }) })
        p.on('close', () => {
            clearTimeout(timer)
            try { ok(JSON.parse(saida.trim().split('\n').pop())) } catch {
                if (/No module named/.test(erro)) return ok({ ok: false, erro: 'instalacao' })
                ok({ ok: false, erro: saida || erro ? 'erro' : 'tempo', msg: erro.trim().split('\n').pop() })
            }
        })
    })
}

// Chama o Instagram (ou devolve do cache). Retorna o JSON do script; { ok: false, erro } em falha.
// Erros de limite: 'espera_pessoa' / 'espera_geral' (com .ms).
export async function consultar(usuarioId, cmd, ...args) {
    const chave = [cmd, ...args].join(' ')
    const guardado = cmd === 'seguir' ? null : cache.get(chave)
    if (guardado && Date.now() - guardado.quando < LIMITES_INSTA.cacheMs) return guardado.dados
    if (!configurado()) return { ok: false, erro: 'semcookie' }
    const { pessoa, geral } = espera(usuarioId)
    if (geral) return { ok: false, erro: 'espera_geral', ms: geral }
    if (cmd === 'seguir') {
        // seguir tem a própria espera por pessoa (cooldown do comando) e um limite por hora
        seguidas = seguidas.filter((t) => Date.now() - t < 3600_000)
        if (seguidas.length >= LIMITES_INSTA.seguirPorHora) return { ok: false, erro: 'espera_seguir', ms: seguidas[0] + 3600_000 - Date.now() }
        seguidas.push(Date.now())
    } else if (pessoa) return { ok: false, erro: 'espera_pessoa', ms: pessoa }
    else ultimoPedido.set(usuarioId, Date.now())
    chamadas.push(Date.now())
    const dados = await rodarScript([cmd, ...args])
    if (!dados.ok && dados.erro !== 'naoexiste' && dados.erro !== 'privado') {
        console.error(`[insta] ${cmd}: ${dados.erro} ${dados.msg ?? ''}`)
        return dados
    }
    if (cmd === 'seguir') { if (dados.ok) cache.clear(); return dados }
    cache.set(chave, { quando: Date.now(), dados })
    for (const [k, v] of cache) if (Date.now() - v.quando > LIMITES_INSTA.cacheMs) cache.delete(k)
    return dados
}

// Só baixa dos servidores do Instagram/Facebook (nunca um endereço qualquer)
const SERVIDORES = ['cdninstagram.com', 'fbcdn.net']
export function urlPermitida(url) {
    try {
        const u = new URL(url)
        return u.protocol === 'https:' && SERVIDORES.some((s) => u.hostname === s || u.hostname.endsWith(`.${s}`))
    } catch { return false }
}

// PNG 1x1 pro modo de teste
const PNG_DEMO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

export async function baixarArquivo(url) {
    if (url?.startsWith('demo://') && DEMO()) return PNG_DEMO
    if (!urlPermitida(url)) return null
    try {
        const r = await fetch(url, { signal: AbortSignal.timeout(60_000), headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36' } })
        if (!r.ok) return null
        const tamanho = Number(r.headers.get('content-length') ?? 0)
        if (tamanho > LIMITES_INSTA.bytesMidia) return null
        const buf = Buffer.from(await r.arrayBuffer())
        return buf.length > LIMITES_INSTA.bytesMidia ? null : buf
    } catch { return null }
}

export function limparInsta() { cache.clear(); chamadas = []; seguidas = []; ultimoPedido.clear() }
