const SIGNOS = [
    ['Capricórnio', '♑', 12, 22, 1, 19], ['Aquário', '♒', 1, 20, 2, 18], ['Peixes', '♓', 2, 19, 3, 20], ['Áries', '♈', 3, 21, 4, 19],
    ['Touro', '♉', 4, 20, 5, 20], ['Gêmeos', '♊', 5, 21, 6, 20], ['Câncer', '♋', 6, 21, 7, 22], ['Leão', '♌', 7, 23, 8, 22],
    ['Virgem', '♍', 8, 23, 9, 22], ['Libra', '♎', 9, 23, 10, 22], ['Escorpião', '♏', 10, 23, 11, 21], ['Sagitário', '♐', 11, 22, 12, 21]
]

export function descobrirSigno(dia, mes) {
    for (const [nome, emoji, m1, d1, m2, d2] of SIGNOS) {
        if ((mes === m1 && dia >= d1) || (mes === m2 && dia <= d2)) return { nome, emoji }
    }
}

export default {
    nome: 'signo',
    apelidos: ['zodiaco'],
    descricao: 'Descobre o signo a partir da data de nascimento (dia/mês)',
    uso: 'signo 25/12',
    cooldown: 4,
    async executar(ctx) {
        const m = ctx.args[0]?.match(/^(\d{1,2})[\/.-](\d{1,2})/)
        const dia = Number(m?.[1]); const mes = Number(m?.[2])
        const valido = m && mes >= 1 && mes <= 12 && dia >= 1 && dia <= new Date(2024, mes, 0).getDate()
        if (!valido) return ctx.responder(`♈ Use: *${ctx.config.prefixo}signo 25/12*`)
        const s = descobrirSigno(dia, mes)
        await ctx.responder(`${s.emoji} Quem nasce em *${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}* é do signo de *${s.nome}*!`)
    }
}
