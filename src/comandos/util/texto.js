// Ferramentas de texto. Funcionam com o texto depois do comando ou com a mensagem que você responder.
import { createHash } from 'node:crypto'
import { contextInfoDe } from '../../mensagem.js'
import { sortear } from '../../util.js'

function textoAlvo(ctx, pular = 0) {
    const resto = ctx.texto.replace(/^\S+\s*/, '')
    // só junta/descarta palavras quando precisa pular o 1º argumento (ex: "dec"); senão mantém as quebras de linha
    const t = (pular ? resto.split(/\s+/).slice(pular).join(' ') : resto).trim()
    if (t) return t
    const q = contextInfoDe(ctx.m.message)?.quotedMessage
    return q?.conversation || q?.extendedTextMessage?.text || ''
}

const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--' }
const MORSE_INVERSO = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))
const LEET = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7', b: '8', g: '9' }
const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '')

// [nome, apelidos, emoji, descrição, uso, função(texto, ctx) => resposta]
const FERRAMENTAS = [
    ['maiusculo', ['upper', 'caixaalta'], '🔠', 'Deixa o texto EM MAIÚSCULAS', 'maiusculo texto', (t) => t.toUpperCase()],
    ['minusculo', ['lower', 'caixabaixa'], '🔡', 'Deixa o texto em minúsculas', 'minusculo TEXTO', (t) => t.toLowerCase()],
    ['invertertexto', ['inverttxt', 'textoreverso'], '🔁', 'Escreve o texto de trás pra frente', 'invertertexto amor', (t) => [...t].reverse().join('')],
    ['espacado', ['spaced'], '🔤', 'Espaça as letras do texto', 'espacado olá', (t) => [...t].join(' ')],
    ['leet', ['1337'], '👾', 'Transforma o texto em linguagem hacker (1337)', 'leet elite', (t) => [...semAcento(t).toLowerCase()].map((c) => LEET[c] ?? c).join('')],
    ['contar', ['count', 'tamanho'], '🔢', 'Conta caracteres, palavras e linhas de um texto', 'contar seu texto aqui', (t) => `🔢 *${[...t].length}* caracteres · *${t.split(/\s+/).filter(Boolean).length}* palavras · *${t.split('\n').length}* ${t.split('\n').length === 1 ? 'linha' : 'linhas'}`]
]

const comandosSimples = FERRAMENTAS.map(([nome, apelidos, emoji, descricao, uso, funcao]) => ({
    nome, apelidos, descricao: `${emoji} ${descricao}. Também funciona respondendo uma mensagem`, uso, cooldown: 3,
    async executar(ctx) {
        const t = textoAlvo(ctx)
        if (!t) return ctx.responder(`${emoji} Use: *${ctx.config.prefixo}${uso}* (ou responda uma mensagem).`)
        if (t.length > 2000) return ctx.responder('Texto grande demais (máx. 2000 caracteres).')
        await ctx.responder(funcao(t, ctx))
    }
}))

const base64 = {
    nome: 'base64', apelidos: ['b64'], descricao: '🔐 Codifica ou decodifica Base64. Use "dec" pra decodificar', uso: 'base64 texto  |  base64 dec dGV4dG8=', cooldown: 3,
    async executar(ctx) {
        const decodificar = ctx.args[0]?.toLowerCase() === 'dec'
        const t = textoAlvo(ctx, decodificar ? 1 : 0)
        if (!t) return ctx.responder(`🔐 Use: *${ctx.config.prefixo}base64 olá*  ou  *${ctx.config.prefixo}base64 dec b2zDoQ==*`)
        if (!decodificar) return ctx.responder(Buffer.from(t, 'utf8').toString('base64'))
        if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(t.replace(/\s/g, ''))) return ctx.responder('🔐 Isso não parece Base64 válido.')
        await ctx.responder(Buffer.from(t.replace(/\s/g, ''), 'base64').toString('utf8'))
    }
}

const binario = {
    nome: 'binario', apelidos: ['bin', 'binary'], descricao: '💾 Converte texto em binário. Use "dec" pra voltar', uso: 'binario texto  |  binario dec 01101111 01101001', cooldown: 3,
    async executar(ctx) {
        const decodificar = ctx.args[0]?.toLowerCase() === 'dec'
        const t = textoAlvo(ctx, decodificar ? 1 : 0)
        if (!t) return ctx.responder(`💾 Use: *${ctx.config.prefixo}binario oi*  ou  *${ctx.config.prefixo}binario dec 01101111 01101001*`)
        if (!decodificar) return ctx.responder([...Buffer.from(t, 'utf8')].map((b) => b.toString(2).padStart(8, '0')).join(' '))
        const bytes = t.replace(/[^01]/g, '')
        if (!bytes.length || bytes.length % 8) return ctx.responder('💾 O binário precisa ter grupos de 8 dígitos (0 e 1).')
        await ctx.responder(Buffer.from(bytes.match(/.{8}/g).map((b) => parseInt(b, 2))).toString('utf8'))
    }
}

const morse = {
    nome: 'morse', descricao: '📡 Texto para código Morse e de volta (detecta sozinho)', uso: 'morse sos', cooldown: 3,
    async executar(ctx) {
        const t = textoAlvo(ctx)
        if (!t) return ctx.responder(`📡 Use: *${ctx.config.prefixo}morse sos*  ou  *${ctx.config.prefixo}morse ... --- ...*`)
        if (/^[.\-/\s]+$/.test(t)) {
            return ctx.responder(t.trim().split(/\s*\/\s*|\s{3,}/).map((p) => p.split(/\s+/).map((c) => MORSE_INVERSO[c] ?? '?').join('')).join(' ').toUpperCase())
        }
        await ctx.responder([...semAcento(t).toLowerCase()].map((c) => (c === ' ' ? '/' : MORSE[c] ?? '')).filter((x) => x !== '').join(' ').replace(/ \/ /g, ' / '))
    }
}

const hash = {
    nome: 'hash', apelidos: ['sha', 'md5'], descricao: '🧬 Calcula o hash de um texto (sha256, sha1 ou md5). Sem algoritmo, usa sha256', uso: 'hash sha256 texto', cooldown: 3,
    async executar(ctx) {
        const alg = ['sha256', 'sha1', 'md5'].includes(ctx.args[0]?.toLowerCase()) ? ctx.args[0].toLowerCase() : 'sha256'
        const t = textoAlvo(ctx, alg === ctx.args[0]?.toLowerCase() ? 1 : 0)
        if (!t) return ctx.responder(`🧬 Use: *${ctx.config.prefixo}hash sha256 meu texto*`)
        await ctx.responder(`🧬 *${alg}*\n${createHash(alg).update(t).digest('hex')}`)
    }
}

const numero = {
    nome: 'numero', apelidos: ['rand', 'aleatorio', 'sorteionumero'], descricao: '🎲 Sorteia um número entre dois valores (padrão 1 a 100)', uso: 'numero 1 10', cooldown: 3,
    async executar(ctx) {
        let [a, b] = ctx.args.map(Number)
        if (!ctx.args.length) { a = 1; b = 100 } else if (ctx.args.length === 1) { b = a; a = 1 }
        if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) return ctx.responder('🎲 Use números inteiros: *!numero 1 10*')
        if (a > b) [a, b] = [b, a]
        await ctx.responder(`🎲 Número sorteado entre ${a} e ${b}: *${sortear(a, b)}*`)
    }
}

const idade = {
    nome: 'idade', apelidos: ['age', 'aniversario'], descricao: '🎂 Calcula a idade e quanto falta pro próximo aniversário (dia/mês/ano)', uso: 'idade 25/12/1990', cooldown: 4,
    async executar(ctx) {
        const m = ctx.args[0]?.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/)
        if (!m) return ctx.responder(`🎂 Use: *${ctx.config.prefixo}idade 25/12/1990*`)
        const [dia, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])]
        const nasc = new Date(ano, mes - 1, dia)
        const hoje = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })); hoje.setHours(0, 0, 0, 0)
        if (nasc.getMonth() !== mes - 1 || nasc.getDate() !== dia || nasc > hoje || ano < 1900) return ctx.responder('🎂 Essa data não existe ou está no futuro.')
        let anos = hoje.getFullYear() - ano
        let proximo = new Date(hoje.getFullYear(), mes - 1, dia)
        if (proximo < hoje) proximo = new Date(hoje.getFullYear() + 1, mes - 1, dia)
        if (new Date(hoje.getFullYear(), mes - 1, dia) > hoje) anos--
        const falta = Math.round((proximo - hoje) / 86_400_000)
        const dias = Math.floor((hoje - nasc) / 86_400_000)
        await ctx.responder(`🎂 *IDADE*\n\n📆 Você tem *${anos} anos* (${dias.toLocaleString('pt-BR')} dias de vida)\n🎉 ${falta === 0 ? '*É HOJE! Parabéns!* 🥳' : `Próximo aniversário em *${falta}* ${falta === 1 ? 'dia' : 'dias'}`}`)
    }
}

export default comandosSimples[0]
export const extras = [...comandosSimples.slice(1), base64, binario, morse, hash, numero, idade]
