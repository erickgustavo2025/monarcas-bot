// Cookies das plataformas (login), pra baixar coisas que pedem conta e pro !insta.
// Ficam na pasta cookies/ (fora do Git): um .txt por serviço (youtube.txt, instagram.txt...), no formato
// Netscape exportado pelo Cookie-Editor. Também valem o cookies.txt na raiz e a variável COOKIES_YTDLP.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const PASTA_COOKIES = process.env.MONARCAS_COOKIES ?? join(RAIZ, 'cookies')

// linhas de cookie de verdade (sem comentários nem linhas vazias). "#HttpOnly_" é cookie, não comentário.
const linhasDeCookie = (texto) => texto.split(/\r?\n/).filter((l) => l.trim() && (!l.startsWith('#') || l.startsWith('#HttpOnly_')))

function lerSeTiver(caminho) {
    try { return statSync(caminho).isFile() ? readFileSync(caminho, 'utf8') : '' } catch { return '' }
}

// Todos os arquivos de cookies que têm algo dentro
function arquivos() {
    const lista = []
    if (process.env.COOKIES_YTDLP) lista.push(process.env.COOKIES_YTDLP)
    lista.push(join(RAIZ, 'cookies.txt'))
    try {
        for (const n of readdirSync(PASTA_COOKIES).sort()) if (n.endsWith('.txt') && !/^leia-?me/i.test(n)) lista.push(join(PASTA_COOKIES, n))
    } catch { /* sem pasta */ }
    return lista
}

// Junta tudo num arquivo só pro yt-dlp (um arquivo Netscape aceita vários sites). null se não tiver nenhum cookie.
let cache = { chave: '', caminho: null }
export function arquivoCookies() {
    const partes = []
    for (const a of arquivos()) {
        const linhas = linhasDeCookie(lerSeTiver(a)).filter((l) => l.split('\t').length >= 7)
        if (linhas.length) partes.push(...linhas)
    }
    if (!partes.length) return null
    const conteudo = `# Netscape HTTP Cookie File\n${partes.join('\n')}\n`
    if (cache.chave === conteudo && cache.caminho && existsSync(cache.caminho)) return cache.caminho
    const pasta = join(tmpdir(), 'monarcas-cookies')
    mkdirSync(pasta, { recursive: true, mode: 0o700 })
    const caminho = join(pasta, 'todos.txt')
    writeFileSync(caminho, conteudo, { mode: 0o600 })
    cache = { chave: conteudo, caminho }
    return caminho
}

// Acha o sessionid no que foi colado. Aceita: Netscape (Cookie-Editor), JSON de extensão,
// "nome=valor; nome=valor" (cabeçalho Cookie), tabela do F12 (Tab) ou só o valor.
export function extrairSessionid(texto) {
    texto = String(texto ?? '').trim()
    if (!texto) return null
    if (texto.startsWith('[') || texto.startsWith('{')) {
        try {
            let dados = JSON.parse(texto)
            if (!Array.isArray(dados)) dados = dados.cookies ?? [dados]
            const c = dados.find((x) => x?.name === 'sessionid' && x.value)
            if (c) return String(c.value).trim()
        } catch { /* não era JSON */ }
    }
    for (const l of linhasDeCookie(texto)) {
        const col = l.split('\t')
        if (col.length >= 7 && col[5] === 'sessionid' && col[6]) return col[6].trim()
    }
    const achado = texto.match(/(?:^|[;\s])sessionid\s*[=\t]\s*([^;\s]+)/)
    if (achado) return achado[1].replace(/^"|"$/g, '')
    if (/[=\t\n]/.test(texto)) return null
    return texto
}

// sessionid do Instagram: instagram.txt na pasta de cookies, ou um cookie do instagram.com em qualquer arquivo
export function sessionidInstagram() {
    const proprio = extrairSessionid(lerSeTiver(join(PASTA_COOKIES, 'instagram.txt')).split(/\r?\n/).filter((l) => !l.startsWith('# ')).join('\n'))
    if (proprio) return proprio
    for (const a of arquivos()) {
        for (const l of linhasDeCookie(lerSeTiver(a))) {
            const col = l.split('\t')
            if (col.length >= 7 && /instagram\.com$/.test(col[0]) && col[5] === 'sessionid' && col[6]) return col[6].trim()
        }
    }
    return null
}
