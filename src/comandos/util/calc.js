// Calculadora com parser próprio (nada de eval): + - * / % ^ ( ), pi, e e algumas funções.
const FUNCOES = {
    sqrt: Math.sqrt, raiz: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
    sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log
}
const CONSTANTES = { pi: Math.PI, e: Math.E }

export function calcular(expressao) {
    const tokens = expressao.toLowerCase().replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/x(?=\s*[\d(])/g, '*')
        .match(/\d+\.?\d*|\.\d+|[a-z]+|[-+*/%^()]/g)
    if (!tokens || tokens.join('').length < expressao.replace(/\s/g, '').length - 2) throw new Error('expressão inválida')
    let i = 0

    const peek = () => tokens[i]
    const proximo = () => tokens[i++]

    function soma() {
        let v = produto()
        while (peek() === '+' || peek() === '-') v = proximo() === '+' ? v + produto() : v - produto()
        return v
    }
    function produto() {
        let v = potencia()
        while (peek() === '*' || peek() === '/' || peek() === '%') {
            const op = proximo(); const d = potencia()
            if ((op === '/' || op === '%') && d === 0) throw new Error('divisão por zero')
            v = op === '*' ? v * d : op === '/' ? v / d : v % d
        }
        return v
    }
    function potencia() {
        const base = unario()
        if (peek() === '^') { proximo(); return base ** potencia() }
        return base
    }
    function unario() {
        if (peek() === '-') { proximo(); return -unario() }
        if (peek() === '+') { proximo(); return unario() }
        return atomo()
    }
    function atomo() {
        const t = proximo()
        if (t === undefined) throw new Error('expressão incompleta')
        if (t === '(') { const v = soma(); if (proximo() !== ')') throw new Error('faltou fechar parêntese'); return v }
        if (/^[\d.]/.test(t)) return Number(t)
        if (Object.hasOwn(CONSTANTES, t)) return CONSTANTES[t]
        if (Object.hasOwn(FUNCOES, t)) {
            if (proximo() !== '(') throw new Error(`use ${t}(...)`)
            const v = soma(); if (proximo() !== ')') throw new Error('faltou fechar parêntese')
            return FUNCOES[t](v)
        }
        throw new Error(`não entendi "${t}"`)
    }

    const resultado = soma()
    if (i < tokens.length) throw new Error('expressão inválida')
    if (!Number.isFinite(resultado)) throw new Error('resultado inválido')
    return resultado
}

export default {
    nome: 'calc',
    apelidos: ['calcular', 'conta', 'math'],
    descricao: 'Calculadora: + - * / % ^ ( ), pi, e, sqrt(), abs(), round()...',
    uso: 'calc 2+2*5',
    cooldown: 2,

    async executar(ctx) {
        const conta = ctx.args.join(' ')
        if (!conta) return ctx.responder(`🧮 Use: *${ctx.config.prefixo}calc 2+2*5* ou *${ctx.config.prefixo}calc sqrt(144)*`)
        try {
            const r = calcular(conta)
            await ctx.responder(`🧮 *${conta}*\n= *${Number.isInteger(r) ? r.toLocaleString('pt-BR') : Number(r.toPrecision(12)).toLocaleString('pt-BR', { maximumFractionDigits: 10 })}*`)
        } catch (erro) {
            await ctx.responder(`🧮 Não consegui calcular: ${erro.message}.`)
        }
    }
}
