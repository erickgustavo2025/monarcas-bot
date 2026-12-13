// Busca e download de vídeo/áudio de várias plataformas, usando o yt-dlp (instalado em .venv-dl, fora do Git).
// Só aceita links de plataformas conhecidas (nunca um endereço qualquer: evita mandarem o bot acessar a sua rede interna).
import { spawn } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lerConfigGrupo, salvarConfigGrupo } from './banco.js'
import { arquivoCookies } from './cookies.js'
import { converter, sondar } from './ffmpeg.js'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const YTDLP = join(RAIZ, '.venv-dl/bin/yt-dlp')
const FFMPEG = createRequire(import.meta.url)('@ffmpeg-installer/ffmpeg').path

export const LIMITES = {
    duracaoVideoS: 7 * 60, // vídeos de até 7 min (acima disso, pra caber nos 16 MB a qualidade fica ruim demais)
    duracaoAudioS: 15 * 60, // áudios de até 15 min
    bytesVideo: 16 * 1024 * 1024, // limite do WhatsApp pra vídeo normal; maior que isso o bot comprime até caber
    alvoVideo: 14 * 1024 * 1024,
    bytesAudio: 25 * 1024 * 1024,
    porDiaPorPessoa: 20,
    simultaneos: 2,
    tempoMaxMs: 4 * 60_000
}

// plataforma -> domínios aceitos (o domínio exato ou um subdomínio dele)
const PLATAFORMAS = {
    youtube: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'],
    tiktok: ['tiktok.com'],
    instagram: ['instagram.com'],
    twitter: ['twitter.com', 'x.com'],
    facebook: ['facebook.com', 'fb.watch', 'fb.com'],
    pinterest: ['pinterest.com', 'pin.it'],
    soundcloud: ['soundcloud.com'],
    reddit: ['reddit.com', 'redd.it'],
    vimeo: ['vimeo.com'],
    twitch: ['clips.twitch.tv'],
    bluesky: ['bsky.app']
}

// Valida o link e diz de qual plataforma é. Retorna { url, plataforma } ou null.
export function validarLink(texto) {
    let u
    try { u = new URL(String(texto).trim()) } catch { return null }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    if (u.username || u.password || (u.port && !['80', '443'].includes(u.port))) return null
    const host = u.hostname.toLowerCase()
    for (const [plataforma, dominios] of Object.entries(PLATAFORMAS)) {
        if (dominios.some((d) => host === d || host.endsWith(`.${d}`))) return { url: u.toString(), plataforma }
    }
    return null
}

export const acharLink = (texto) => String(texto ?? '').match(/https?:\/\/[^\s<>"']+/i)?.[0]?.replace(/[.,;:!?)\]]+$/, '')

// ---------- execução do yt-dlp (sem shell: os argumentos nunca viram comando) ----------
// Plataformas que barram clientes comuns: o yt-dlp precisa se passar por um navegador (precisa do curl_cffi)
const IMITAR_NAVEGADOR = new Set(['tiktok', 'instagram', 'facebook', 'twitter', 'pinterest', 'reddit', 'vimeo'])
// Cookies de login (pasta cookies/, cookies.txt na raiz ou COOKIES_YTDLP): o YouTube barra IPs de datacenter (Colab) sem login
const cookies = () => { const a = arquivoCookies(); return a ? ['--cookies', a] : [] }
const imitar = (url) => (IMITAR_NAVEGADOR.has(validarLink(url)?.plataforma) ? ['--impersonate', 'chrome'] : [])

function rodar(args, { tempoMaxMs = LIMITES.tempoMaxMs } = {}) {
    return new Promise((ok, falha) => {
        const p = spawn(YTDLP, ['--no-config', '--no-warnings', '--ignore-config', '--socket-timeout', '20', '--retries', '2', '--js-runtimes', 'node', ...cookies(), ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
        let saida = ''; let erro = ''
        p.stdout.on('data', (d) => { if (saida.length < 2_000_000) saida += d })
        p.stderr.on('data', (d) => { if (erro.length < 20_000) erro += d })
        const timer = setTimeout(() => { p.kill('SIGKILL'); falha(Object.assign(new Error('demorou demais'), { tipo: 'tempo' })) }, tempoMaxMs)
        p.on('error', (e) => { clearTimeout(timer); falha(Object.assign(e, { tipo: 'instalacao' })) })
        p.on('close', (codigo) => { clearTimeout(timer); codigo === 0 ? ok(saida) : falha(Object.assign(new Error(erro.trim().split('\n').pop() ?? 'erro'), { tipo: classificarErro(erro), bruto: erro })) })
    })
}

function classificarErro(erro) {
    if (/not a bot|sign in to confirm/i.test(erro)) return 'bloqueio'
    // link de página de som do TikTok (/music/...): o yt-dlp só baixa vídeos
    if (/no working app info/i.test(erro)) return 'tiktoksom'
    if (/private|members-only|login required|log in|requires authentication|cookies/i.test(erro)) return 'login'
    if (/unsupported url/i.test(erro)) return 'naosuportado'
    if (/unexpected response|webpage request|impersonat/i.test(erro)) return 'plataforma'
    if (/unavailable|removed|not exist|404|no video|no suitable/i.test(erro)) return 'indisponivel'
    if (/larger than max-filesize|file is larger/i.test(erro)) return 'grande'
    if (/does not pass filter|livestream|is_live/i.test(erro)) return 'filtro'
    if (/geo|country/i.test(erro)) return 'regiao'
    return 'desconhecido'
}

export function mensagemDeErro(erro) {
    return ({
        tempo: '⏱️ Demorou demais pra baixar. Tenta um vídeo menor.',
        instalacao: '🛠️ O downloader (yt-dlp) não está instalado direito no servidor.',
        bloqueio: '🚫 A plataforma bloqueou o pedido (pediu pra provar que não sou robô). Tenta de novo mais tarde.',
        login: '🔒 Esse conteúdo é privado ou exige login, então não consigo baixar.',
        indisponivel: '🤷 Não achei esse conteúdo (apagado ou privado).',
        naosuportado: '🔗 Esse link não é de um vídeo que eu consiga baixar (publicações só de fotos, perfis e páginas não funcionam).',
        tiktoksom: '🎵 Esse link parece ser de um *som* do TikTok, não de um vídeo. Manda o link de um vídeo (no app: Compartilhar → Copiar link, dentro do vídeo).',
        plataforma: '🛠️ A plataforma respondeu de um jeito que o downloader não entendeu. Tenta de novo; se continuar, o dono pode rodar *!ytdlp atualizar*.',
        grande: '📦 O arquivo é grande demais pro WhatsApp.',
        filtro: `📏 Só baixo conteúdo de até ${Math.round(LIMITES.duracaoVideoS / 60)} minutos (e que não seja transmissão ao vivo).`,
        regiao: '🌍 Esse conteúdo não está disponível na minha região.',
        desconhecido: '❌ Não consegui baixar isso agora.'
    })[erro.tipo] ?? '❌ Não consegui baixar isso agora.'
}

// Informações do vídeo sem baixar (título, duração...)
export async function buscarInfo(url) {
    const saida = await rodar([...imitar(url), '--no-playlist', '--skip-download', '--dump-single-json', url], { tempoMaxMs: 60_000 })
    const d = JSON.parse(saida)
    return { titulo: d.title ?? 'sem título', duracao: d.duration ?? 0, canal: d.uploader ?? d.channel ?? '', aoVivo: Boolean(d.is_live), id: d.id, miniatura: d.thumbnail ?? null }
}

// Baixa e devolve { buffer, nome, bytes }. tipo: 'video' | 'audio'
export async function baixarMidia(url, tipo, info) {
    const limiteS = tipo === 'audio' ? LIMITES.duracaoAudioS : LIMITES.duracaoVideoS
    const limiteB = tipo === 'audio' ? LIMITES.bytesAudio : LIMITES.bytesVideo
    if (info.aoVivo) throw Object.assign(new Error('ao vivo'), { tipo: 'filtro' })
    if (info.duracao > limiteS) throw Object.assign(new Error('longo demais'), { tipo: 'filtro' })

    const dir = await mkdtemp(join(tmpdir(), 'monarcas-dl-'))
    try {
        const formato = tipo === 'audio'
            ? ['-x', '--audio-format', 'mp3', '--audio-quality', '5']
            : ['-S', 'res:720,vcodec:h264,acodec:aac,ext:mp4:m4a', '--merge-output-format', 'mp4']
        await rodar([...imitar(url), '--no-playlist', '--max-filesize', '120M', '--ffmpeg-location', FFMPEG, ...formato, '-o', join(dir, 'midia.%(ext)s'), url])
        const arquivos = (await readdir(dir)).filter((f) => !f.endsWith('.part') && !f.endsWith('.ytdl'))
        if (!arquivos.length) throw Object.assign(new Error('nada baixado'), { tipo: 'indisponivel' })
        const caminho = join(dir, arquivos[0])
        const { size } = await stat(caminho)
        let buffer = await readFile(caminho)
        // Vídeo maior que o limite do WhatsApp: re-codifica com a taxa certa pra caber (mandar como documento falha no celular)
        if (tipo === 'video') {
            // O celular só toca H.264 + AAC comum. Instagram e outros entregam VP9/AV1/HE-AAC: converte.
            const c = await sondar(buffer)
            const compativel = c.video === 'h264' && (c.audio === 'aac' || c.audio === null) && !c.heAac
            if (size > LIMITES.alvoVideo || !compativel) buffer = await comprimirParaCaber(buffer, info.duracao, size <= LIMITES.alvoVideo)
        }
        if (buffer.length > limiteB) throw Object.assign(new Error('grande'), { tipo: 'grande' })
        return { buffer, nome: arquivos[0], bytes: buffer.length }
    } finally {
        await rm(dir, { recursive: true, force: true })
    }
}

// Re-codifica o vídeo com a taxa de bits calculada pra ficar em ~14 MB. Quanto mais longo, menor a resolução.
export function planoDeCompressao(duracaoS) {
    const kbpsTotal = (LIMITES.alvoVideo * 8) / 1000 / Math.max(duracaoS, 1)
    const kbpsVideo = Math.max(150, Math.floor(kbpsTotal - 64))
    const altura = kbpsVideo >= 700 ? 480 : kbpsVideo >= 300 ? 360 : 240
    return { kbpsVideo, altura }
}
export async function comprimirParaCaber(buffer, duracaoS, soConverter = false) {
    // soConverter: o arquivo já cabe, só troca o formato (mantém a altura e usa uma taxa generosa, limitada ao alvo)
    const plano = planoDeCompressao(duracaoS)
    const { kbpsVideo, altura } = soConverter ? { kbpsVideo: Math.min(plano.kbpsVideo, 1500), altura: 720 } : plano
    return converter(buffer, 'mp4', (i, o) => [
        '-i', i, '-vf', `scale=-2:'min(${altura},ih)'`, '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', `${kbpsVideo}k`,
        '-maxrate', `${Math.round(kbpsVideo * 1.3)}k`, '-bufsize', `${kbpsVideo * 2}k`, '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', o
    ], 6 * 60_000)
}

export async function buscarNoYoutube(termo, quantidade = 5) {
    const saida = await rodar(['--flat-playlist', '--print', '%(title)s\t%(duration_string)s\t%(channel)s\t%(webpage_url)s', `ytsearch${quantidade}:${termo}`], { tempoMaxMs: 45_000 })
    return saida.trim().split('\n').filter(Boolean).map((l) => { const [titulo, duracao, canal, url] = l.split('\t'); return { titulo, duracao, canal, url } })
}

// Música: busca mais resultados e ordena pelos que parecem a faixa oficial (canal "- Topic", Official, VEVO,
// "official audio"), tirando ao vivo, cover, remix, karaokê etc. (a menos que a pessoa tenha pedido isso).
export async function buscarMusica(termo, quantidade = 8) {
    const brutos = await buscarNoYoutube(`${termo} official audio`, 20)
    const pediu = (palavras) => new RegExp(palavras, 'i').test(termo)
    const normal = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const palavras = normal(termo).split(/[^a-z0-9]+/).filter((w) => w.length >= 3)
    const pontuar = (r) => {
        let p = 0
        // o título precisa ser da música pedida: canal oficial com a música ERRADA não pode ganhar
        const titulo = normal(`${r.titulo} ${r.canal ?? ''}`) // o artista costuma estar só no nome do canal
        const achadas = palavras.filter((w) => titulo.includes(w)).length
        if (palavras.length) p += achadas === palavras.length ? 5 : achadas === 0 ? -6 : achadas / palavras.length * 2 - 2
        if (/- topic$|official|vevo/i.test(r.canal ?? '')) p += 3
        if (/official (audio|video|music)|\baudio\b|\blyrics?\b|\bletra\b/i.test(r.titulo)) p += 1
        if (/\blive\b|ao vivo|\bcover\b|karaoke|reaction|tutorial|instrumental|\b8d\b|slowed|sped up|nightcore|1 hour|10 hours/i.test(r.titulo) && !pediu('live|ao vivo|cover|karaoke|instrumental|slowed|nightcore')) p -= 3
        if (/remix|mashup/i.test(r.titulo) && !pediu('remix|mashup')) p -= 2
        return p
    }
    const emSegundos = (d) => String(d ?? '').split(':').reverse().reduce((s, v, i) => s + Number(v) * 60 ** i, 0)
    return brutos
        .map((r, i) => ({ ...r, i, s: emSegundos(r.duracao) }))
        .filter((r) => r.s >= 60 && r.s <= 12 * 60)
        .sort((a, b) => pontuar(b) - pontuar(a) || a.i - b.i)
        .slice(0, quantidade)
}

export async function buscarNoSoundcloud(termo, quantidade = 5) {
    const saida = await rodar(['--flat-playlist', '--print', '%(title)s\t%(duration_string)s\t%(uploader)s\t%(webpage_url)s', `scsearch${quantidade}:${termo}`], { tempoMaxMs: 45_000 })
    return saida.trim().split('\n').filter(Boolean).map((l) => { const [titulo, duracao, canal, url] = l.split('\t'); return { titulo, duracao, canal, url } })
}

// ---------- controle de uso ----------
const ativos = new Set() // usuários com download em andamento
let rodando = 0

export function reservarVaga(usuarioId, ehDono) {
    if (ativos.has(usuarioId)) return '⏳ Você já tem um download em andamento. Espera ele terminar.'
    if (rodando >= LIMITES.simultaneos) return '⏳ Já tem downloads demais rodando agora. Tenta de novo em um minutinho.'
    if (!ehDono) {
        const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
        const chave = `${usuarioId}:${dia}`
        const usado = Number(lerConfigGrupo('uso_download', chave) ?? 0)
        if (usado >= LIMITES.porDiaPorPessoa) return `📦 Você já fez ${LIMITES.porDiaPorPessoa} downloads hoje. Volta amanhã!`
        salvarConfigGrupo('uso_download', chave, usado + 1)
    }
    ativos.add(usuarioId); rodando++
    return null
}
export function liberarVaga(usuarioId) { if (ativos.delete(usuarioId)) rodando-- }

export const formatarDuracao = (s) => { const m = Math.floor(s / 60); return `${m}:${String(Math.round(s % 60)).padStart(2, '0')}` }
