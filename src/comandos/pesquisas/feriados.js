import { buscarJson } from '../../http.js'

export default {
    nome: 'feriados',
    apelidos: ['feriado', 'proximoferiado'],
    descricao: 'Mostra os próximos feriados nacionais',
    cooldown: 8,
    async executar(ctx) {
        const hoje = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }))
        const ano = hoje.getFullYear()
        let lista
        try {
            lista = await buscarJson(`https://brasilapi.com.br/api/feriados/v1/${ano}`)
            if (lista.filter((f) => new Date(f.date + 'T12:00:00') >= hoje).length < 5) lista = lista.concat(await buscarJson(`https://brasilapi.com.br/api/feriados/v1/${ano + 1}`))
        } catch { return ctx.responder('📅 Não consegui consultar agora.') }
        const proximos = lista.filter((f) => new Date(f.date + 'T12:00:00') >= new Date(hoje.toDateString())).slice(0, 5)
        const linhas = proximos.map((f) => {
            const d = new Date(f.date + 'T12:00:00')
            const dias = Math.round((d - new Date(hoje.toDateString())) / 86_400_000)
            return `┃ 🎉 *${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}* ${f.weekday ?? ''} — ${f.name} _(${dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`})_`
        })
        await ctx.responder(['╭━━━〔 📅 *PRÓXIMOS FERIADOS* 〕━━━⬣', ...linhas, '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}
