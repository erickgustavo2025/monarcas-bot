export default {
    nome: 'clima',
    apelidos: ['tempo', 'previsao', 'weather'],
    descricao: 'Clima atual de uma cidade',
    uso: 'clima cidade',
    cooldown: 10,

    async executar(ctx) {
        const cidade = ctx.args.join(' ')
        if (!cidade) return ctx.responder(`🌦️ Qual cidade? *${ctx.config.prefixo}clima Recife*`)
        let dados
        try {
            const r = await fetch(`https://wttr.in/${encodeURIComponent(cidade)}?format=j1&lang=pt`, { signal: AbortSignal.timeout(10000) })
            if (!r.ok) throw new Error(String(r.status))
            dados = await r.json()
        } catch {
            return ctx.responder(`🌦️ Não consegui achar o clima de "${cidade}". Confere o nome da cidade.`)
        }
        const agora = dados.current_condition?.[0]
        const local = dados.nearest_area?.[0]
        if (!agora) return ctx.responder(`🌦️ Sem dados pra "${cidade}".`)
        const descricao = agora.lang_pt?.[0]?.value ?? agora.weatherDesc?.[0]?.value ?? ''
        await ctx.responder([
            `╭─❮ 🌦️ *${cidade.replace(/\b\p{L}/gu, (c) => c.toUpperCase())}* ❯`,
            ...(local?.areaName?.[0]?.value && local.areaName[0].value.toLowerCase() !== cidade.toLowerCase() ? [`│ 📍 estação mais próxima: ${local.areaName[0].value}`] : []),
            `│ 🌡️ ${agora.temp_C}°C (sensação ${agora.FeelsLikeC}°C)`,
            `│ ☁️ ${descricao}`,
            `│ 💧 Umidade ${agora.humidity}%`,
            `│ 💨 Vento ${agora.windspeedKmph} km/h`,
            '╰──────────────────'
        ].join('\n'))
    }
}
