export default {
    nome: 'hora',
    apelidos: ['data', 'horas', 'agora'],
    descricao: 'Data e hora atuais (horário de Brasília)',
    cooldown: 3,

    async executar(ctx) {
        const agora = new Date()
        const data = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })
        const hora = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
        await ctx.responder(`🕐 *${hora}*\n📅 ${data}`)
    }
}
