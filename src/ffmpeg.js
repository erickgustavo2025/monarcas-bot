import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// ffmpeg que vem dentro do npm (@ffmpeg-installer), sem precisar instalar nada no sistema.
const { path: caminhoFfmpeg } = createRequire(import.meta.url)('@ffmpeg-installer/ffmpeg')

const TEMPO_MAXIMO_MS = 60_000

// Roda o ffmpeg num diretório temporário.
// entrada: Buffer. args: função (arquivoEntrada, arquivoSaida) => array de argumentos. ext: extensão da saída.
// Sempre apaga os temporários, mesmo se der erro. Retorna Buffer da saída.
export async function converter(entrada, ext, args, tempoMs = TEMPO_MAXIMO_MS) {
    const dir = await mkdtemp(path.join(tmpdir(), 'monarcas-'))
    const arqEntrada = path.join(dir, 'entrada')
    const arqSaida = path.join(dir, `saida.${ext}`)
    try {
        await writeFile(arqEntrada, entrada)
        await executar(['-y', '-hide_banner', '-loglevel', 'error', ...args(arqEntrada, arqSaida)], tempoMs)
        return await readFile(arqSaida)
    } finally {
        await rm(dir, { recursive: true, force: true })
    }
}

function executar(argumentos, tempoMs = TEMPO_MAXIMO_MS) {
    return new Promise((resolve, reject) => {
        const proc = spawn(caminhoFfmpeg, argumentos, { stdio: ['ignore', 'ignore', 'pipe'] })
        let erro = ''
        proc.stderr.on('data', (d) => { erro += d })
        const timer = setTimeout(() => proc.kill('SIGKILL'), tempoMs)
        proc.on('error', reject)
        proc.on('close', (codigo) => {
            clearTimeout(timer)
            codigo === 0 ? resolve() : reject(new Error(`ffmpeg falhou (${codigo}): ${erro.trim().split('\n').pop()}`))
        })
    })
}

// Descobre os codecs do arquivo (o ffmpeg imprime isso no erro quando não se pede saída). Ex: { video: 'h264', audio: 'aac', heAac: false }
export async function sondar(entrada) {
    const dir = await mkdtemp(path.join(tmpdir(), 'monarcas-'))
    const arq = path.join(dir, 'entrada')
    try {
        await writeFile(arq, entrada)
        const texto = await new Promise((resolve) => {
            const proc = spawn(caminhoFfmpeg, ['-hide_banner', '-i', arq], { stdio: ['ignore', 'ignore', 'pipe'] })
            let saida = ''
            proc.stderr.on('data', (d) => { saida += d })
            const timer = setTimeout(() => proc.kill('SIGKILL'), 15_000)
            proc.on('error', () => resolve(''))
            proc.on('close', () => { clearTimeout(timer); resolve(saida) })
        })
        return {
            video: texto.match(/Video: (\w+)/)?.[1] ?? null,
            audio: texto.match(/Audio: (\w+)/)?.[1] ?? null,
            heAac: /Audio: aac \(HE-AAC/.test(texto),
            duracao: (([, h, m, s]) => (h ? Number(h) * 3600 + Number(m) * 60 + Number(s) : 0))(texto.match(/Duration: (\d+):(\d+):([\d.]+)/) ?? [])
        }
    } finally {
        await rm(dir, { recursive: true, force: true })
    }
}

// ---- receitas prontas ----

// Vídeo/GIF -> figurinha animada WebP 512x512 (achatada), máx. 8s, ~15fps
export function videoParaFigurinha(buffer, { modo = 'achatar', duracao = 8, inicio = 0, qualidade = 45, fps = 15, interno = 512, nivel = 4 } = {}) {
    const filtro = modo === 'achatar'
        ? 'scale=512:512'
        : modo === 'cortar'
            ? 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512'
            : 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba'
    // interno < 512: o quadro é desenhado menor e esticado de volta (arquivo bem menor, aparência ainda boa em figurinha)
    const suavizar = interno < 512 ? `,scale=${interno}:${interno},scale=512:512:flags=bicubic` : ''
    return converter(buffer, 'webp', (i, o) => [
        ...(inicio ? ['-ss', String(inicio)] : []), '-i', i, '-t', String(duracao), '-vf', `fps=${fps},${filtro}${suavizar}`,
        // libwebp (cada quadro inteiro). O libwebp_anim só redesenha o que mudou e, com perda, deixa blocos velhos
        // parados na tela (mosaico de "TV com defeito"). Testado lado a lado no mesmo tamanho: quadro inteiro fica limpo.
        '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(qualidade), '-compression_level', String(nivel), '-loop', '0', '-an', '-vsync', '0', o
    ])
}

// Limite testado no WhatsApp (celular real, nov/2026): animada de 1.039.184 bytes aparece, de 1.113.198 não.
// Com som também passou com ~1.030.000. Fica uma folga pro nome do pacote que entra depois.
export const LIMITE_ANIMADA = 1_025_000
// Fluidez primeiro, mas SEM qualidade feia (nunca abaixo de QUALIDADE_MIN, senão aparece mosaico).
// 1) mede numa amostra de 3 s quanto cada fps custa por segundo na qualidade mínima;
// 2) mantém a duração pedida com o maior fps que cabe; se nem 12 fps cabe, ENCURTA a figurinha;
// 3) com (duração, fps) escolhidos, sobe a qualidade o quanto der. Tentativas de cada etapa em paralelo.
// Retorna { webp, duracao, fps, qualidade }.
const QUALIDADE_MIN = 40
const FPS_OPCOES = [30, 24, 20, 15, 12]
const QUALIDADES_ACIMA = [90, 80, 70, 60, 50, 40]
const DURACAO_MIN = 3
export async function figurinhaAnimadaQueCabe(video, { modo = 'achatar', duracao = 8, inicio = 0 } = {}) {
    const gerar = (d, fps, qualidade) => videoParaFigurinha(video, { modo, duracao: d, inicio, fps, qualidade }).then((webp) => ({ webp, duracao: d, fps, qualidade }))
    const amostra = Math.min(3, duracao)
    const custo = await Promise.all(FPS_OPCOES.map(async (fps) => ({ fps, porSegundo: (await gerar(amostra, fps, QUALIDADE_MIN)).webp.length / amostra })))
    const maxDuracao = ({ porSegundo }) => (LIMITE_ANIMADA * 0.93) / porSegundo // 7% de folga: o custo varia ao longo do vídeo
    let escolha = custo.find((c) => maxDuracao(c) >= duracao) // maior fps que aguenta a duração inteira
    let d = duracao
    if (!escolha) {
        // encurta: prefere 15 fps se ficar com pelo menos 60% do tempo pedido; senão 12 fps
        const c15 = custo.find((c) => c.fps === 15), c12 = custo.find((c) => c.fps === 12)
        escolha = maxDuracao(c15) >= duracao * 0.6 ? c15 : c12
        d = Math.max(DURACAO_MIN, Math.floor(maxDuracao(escolha)))
    }
    for (let tentativa = 0; tentativa < 4; tentativa++) {
        const resultados = await Promise.all(QUALIDADES_ACIMA.map((q) => gerar(d, escolha.fps, q)))
        const cabe = resultados.find((r) => r.webp.length <= LIMITE_ANIMADA)
        if (cabe) return cabe
        if (d <= DURACAO_MIN) break
        d = Math.max(DURACAO_MIN, Math.floor(d * 0.85)) // a estimativa errou: encurta mais um pouco
    }
    return gerar(DURACAO_MIN, 12, 1) // vídeo absurdo: melhor uma figurinha curta do que nenhuma
}

// Figurinha LONGA (!ss): a DURAÇÃO vem primeiro, mas NUNCA abaixo de 10 fps (menos que isso fica travado, o Erick achou
// agoniante). Pra durar mais, cede a resolução interna (quadro desenhado menor e esticado) e a qualidade; só encurta
// se nem o último perfil (10 fps, 256 px, q25) segurar. Depois sobe a qualidade o quanto der.
// Medido lado a lado em vídeo real: 256 px q25 esticado fica quase igual ao 320 px q30, com ~85% do peso.
const PERFIS_LONGOS = [
    { fps: 15, interno: 512, q: 40 }, { fps: 15, interno: 384, q: 35 }, { fps: 12, interno: 320, q: 30 },
    { fps: 10, interno: 288, q: 25 }, { fps: 10, interno: 256, q: 25 }
]
export async function figurinhaLongaQueCabe(video, { modo = 'achatar', duracao, inicio = 0 } = {}) {
    const gerar = (d, perfil, qualidade, ini = inicio) => videoParaFigurinha(video, { modo, duracao: d, inicio: ini, fps: perfil.fps, interno: perfil.interno, qualidade, nivel: 6 })
        .then((webp) => ({ webp, duracao: d, fps: perfil.fps, qualidade, interno: perfil.interno }))
    // custo por segundo de cada perfil, medido em 3 trechos espalhados (vídeos têm partes calmas e partes pesadas)
    const amostra = Math.min(3, duracao)
    const pontos = [0.1, 0.5, 0.85].map((f) => inicio + Math.max(0, Math.min(duracao - amostra, duracao * f)))
    const custo = await Promise.all(PERFIS_LONGOS.map(async (perfil) => {
        const tamanhos = await Promise.all(pontos.map((ini) => gerar(amostra, perfil, perfil.q, ini).then((r) => r.webp.length / amostra)))
        return { perfil, porSegundo: Math.max(...tamanhos) } // o trecho mais pesado manda
    }))
    const maxDuracao = ({ porSegundo }) => (LIMITE_ANIMADA * 0.93) / porSegundo
    let escolha = custo.find((c) => maxDuracao(c) >= duracao)
    let d = duracao
    if (!escolha) {
        // nem o último perfil segura o vídeo todo: a estimativa usa o trecho mais pesado e costuma encurtar demais,
        // então testa várias durações de verdade (em paralelo) e fica com a MAIS LONGA que cabe
        escolha = custo[custo.length - 1]
        const base = maxDuracao(escolha)
        const opcoes = [...new Set([2, 1.7, 1.45, 1.25, 1.1, 1].map((f) => Math.max(DURACAO_MIN, Math.min(duracao, Math.floor(base * f)))))]
        const testes = await Promise.all(opcoes.map((dd) => gerar(dd, escolha.perfil, escolha.perfil.q)))
        const melhor = testes.filter((r) => r.webp.length <= LIMITE_ANIMADA).sort((x, y) => y.duracao - x.duracao)[0]
        if (melhor) return melhor
        d = Math.max(DURACAO_MIN, Math.floor(base * 0.85))
    }
    for (let tentativa = 0; tentativa < 4; tentativa++) {
        const qualidades = [90, 80, 70, 60, 50, 40, 35, 30, 25].filter((q) => q >= escolha.perfil.q)
        const resultados = await Promise.all(qualidades.map((q) => gerar(d, escolha.perfil, q)))
        const cabe = resultados.find((r) => r.webp.length <= LIMITE_ANIMADA)
        if (cabe) return cabe
        if (d <= DURACAO_MIN) break
        d = Math.max(DURACAO_MIN, Math.floor(d * 0.85))
    }
    return gerar(DURACAO_MIN, PERFIS_LONGOS[PERFIS_LONGOS.length - 1], 1)
}

// FIG_DEBUG=1 no ambiente: registra a escolha de cada figurinha e guarda o vídeo original em dados/figdebug (só no seu computador)
export async function depurarFigurinha(comando, video, escolha) {
    if (process.env.FIG_DEBUG !== '1') return
    const { mkdir, writeFile } = await import('node:fs/promises')
    await mkdir('dados/figdebug', { recursive: true })
    const nome = `${Date.now()}-${comando}`
    await writeFile(`dados/figdebug/${nome}.mp4`, video)
    console.log(`[figurinha] ${nome}: ${escolha.duracao}s a ${escolha.fps} fps, q${escolha.qualidade} -> ${escolha.webp.length} bytes (vídeo salvo em dados/figdebug/)`)
}

// Áudio da figurinha com som: Ogg/Opus mono (como mensagem de voz), só o trecho pedido. Dá erro se o vídeo não tem áudio.
export const audioParaFigurinha = (buffer, { duracao = 6, inicio = 0 } = {}) =>
    converter(buffer, 'ogg', (i, o) => [
        ...(inicio ? ['-ss', String(inicio)] : []), '-i', i, '-vn', '-map', '0:a:0', '-t', String(duracao),
        '-c:a', 'libopus', '-ac', '1', '-ar', '48000', '-b:a', '32k', '-avoid_negative_ts', 'make_zero', o
    ])

// Capa embutida no arquivo de música (MP3 com foto do álbum). Retorna o PNG ou null.
export async function extrairCapa(buffer) {
    try {
        return await converter(buffer, 'png', (i, o) => ['-i', i, '-an', '-frames:v', '1', o])
    } catch {
        return null
    }
}

// Música inteira pro áudio da figurinha com som: Opus com a MAIOR taxa que cabe no limite.
// Testado no celular (nov/2026): o limite é o tamanho do arquivo (967 KB passou, 1,31 MB falhou); duração não (22 min passou).
export const LIMITE_AUDIO_FIGURINHA = 950_000
export const DURACAO_MAX_MUSICA = 20 * 60
export async function musicaParaFigurinha(buffer) {
    const { duracao: total } = await sondar(buffer)
    const duracao = Math.min(total || DURACAO_MAX_MUSICA, DURACAO_MAX_MUSICA)
    let kbps = Math.max(6, Math.min(96, Math.floor((LIMITE_AUDIO_FIGURINHA * 8 * 0.97) / duracao / 1000)))
    for (let tentativa = 0; tentativa < 4; tentativa++) {
        const canais = kbps >= 40 ? 2 : 1 // abaixo disso, estéreo divide pouco espaço entre dois canais: mono soa melhor
        const ogg = await converter(buffer, 'ogg', (i, o) => [
            '-i', i, '-vn', '-map', '0:a:0', '-t', String(duracao), '-c:a', 'libopus', '-b:a', `${kbps}k`,
            '-ac', String(canais), '-ar', '48000', '-avoid_negative_ts', 'make_zero', o
        ], 5 * 60_000)
        if (ogg.length <= LIMITE_AUDIO_FIGURINHA || kbps <= 6) return { ogg, kbps, duracao, cortado: total > duracao }
        kbps = Math.max(6, Math.floor(kbps * 0.88))
    }
}

// Qualquer áudio/vídeo -> MP3
export const paraMp3 = (buffer) =>
    converter(buffer, 'mp3', (i, o) => ['-i', i, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', o])

// Qualquer áudio/vídeo -> áudio de voz do WhatsApp (ogg/opus mono)
export const paraAudioDeVoz = (buffer) =>
    converter(buffer, 'ogg', (i, o) => ['-i', i, '-vn', '-c:a', 'libopus', '-ac', '1', '-avoid_negative_ts', 'make_zero', o])

// Aplica um filtro de áudio (ex: 'atempo=1.5') e devolve ogg/opus
export const efeitoDeAudio = (buffer, filtro) =>
    converter(buffer, 'ogg', (i, o) => ['-i', i, '-vn', '-af', filtro, '-c:a', 'libopus', '-ac', '1', '-avoid_negative_ts', 'make_zero', o])

// Figurinha animada WebP -> MP4 (loop simples)
export const webpAnimadoParaMp4 = async (buffer) => {
    // sharp lê os quadros do WebP animado e monta um GIF; o ffmpeg 2018 não decodifica WebP animado
    const sharp = (await import('sharp')).default
    const gif = await sharp(buffer, { animated: true }).gif().toBuffer()
    return converter(gif, 'mp4', (i, o) => [
        '-i', i, '-movflags', 'faststart', '-pix_fmt', 'yuv420p',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', o
    ])
}

// Vídeo -> GIF mp4 (gifPlayback) / redimensiona e comprime
export const comprimirVideo = (buffer) =>
    converter(buffer, 'mp4', (i, o) => [
        '-i', i, '-vf', 'scale=480:-2', '-c:v', 'libx264', '-crf', '30', '-preset', 'veryfast',
        '-c:a', 'aac', '-b:a', '96k', '-movflags', 'faststart', o
    ])
