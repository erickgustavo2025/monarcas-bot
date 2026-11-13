const PARES = { dolar: 'USD', dólar: 'USD', usd: 'USD', euro: 'EUR', eur: 'EUR', bitcoin: 'BTC', btc: 'BTC', libra: 'GBP', gbp: 'GBP', ethereum: 'ETH', eth: 'ETH' }

export default {
    nome: 'cotacao',
    apelidos: ['cotação', 'dolar', 'moedas-hoje'],
    descricao: 'Cotação em reais: dólar, euro e bitcoin (ou escolha: libra, ethereum...)',
    uso: 'cotacao [moeda]',
    cooldown: 10,

    async executar(ctx) {
        const pedida = ctx.args[0]?.toLowerCase()
        const codigos = pedida ? [Object.hasOwn(PARES, pedida) ? PARES[pedida] : pedida.replace(/[^a-z]/g, '').toUpperCase().slice(0, 5)] : ['USD', 'EUR', 'BTC']
        let dados
        try {
            const r = await fetch(`https://economia.awesomeapi.com.br/json/last/${codigos.map((c) => `${c}-BRL`).join(',')}`, { signal: AbortSignal.timeout(8000) })
            dados = await r.json()
        } catch {
            return ctx.responder('💱 Não consegui consultar a cotação agora. Tenta de novo daqui a pouco.')
        }
        const linhas = Object.values(dados).filter((d) => d?.code).map((d) => {
            const var_ = Number(d.pctChange)
            return `│ 💵 *${d.code}* — R$ ${Number(d.bid).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}  ${var_ >= 0 ? '📈' : '📉'} ${var_.toFixed(2)}%`
        })
        if (!linhas.length) return ctx.responder(`💱 Não achei a moeda "${pedida}". Tenta: dólar, euro, bitcoin, libra...`)
        await ctx.responder(['╭─❮ 💱 *COTAÇÃO* ❯', ...linhas, '╰──────────────────'].join('\n'))
    }
}
