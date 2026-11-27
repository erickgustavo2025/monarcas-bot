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
            heAac: /Audio: aac \(HE-AAC/.test(texto)
        }
    } finally {
        await rm(dir, { recursive: true, force: true })
    }
}

// ---- receitas prontas ----

// Vídeo/GIF -> figurinha animada WebP 512x512 (achatada), máx. 8s, ~15fps
export function videoParaFigurinha(buffer, { modo = 'achatar', duracao = 8, inicio = 0, qualidade = 45, fps = 15 } = {}) {
    const filtro = modo === 'achatar'
        ? 'scale=512:512'
        : modo === 'cortar'
            ? 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512'
            : 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba'
    return converter(buffer, 'webp', (i, o) => [
        ...(inicio ? ['-ss', String(inicio)] : []), '-i', i, '-t', String(duracao), '-vf', `fps=${fps},${filtro}`,
        '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', String(qualidade), '-loop', '0', '-an', '-vsync', '0', o
    ])
}

// Áudio da figurinha com som: Ogg/Opus mono (como mensagem de voz), só o trecho pedido. Dá erro se o vídeo não tem áudio.
export const audioParaFigurinha = (buffer, { duracao = 6, inicio = 0 } = {}) =>
    converter(buffer, 'ogg', (i, o) => [
        ...(inicio ? ['-ss', String(inicio)] : []), '-i', i, '-vn', '-map', '0:a:0', '-t', String(duracao),
        '-c:a', 'libopus', '-ac', '1', '-ar', '48000', '-b:a', '32k', '-avoid_negative_ts', 'make_zero', o
    ])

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
