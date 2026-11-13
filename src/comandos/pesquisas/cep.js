import { buscarJson } from '../../http.js'

export default {
    nome: 'cep',
    apelidos: ['consultacep', 'endereco'],
    descricao: 'Consulta um CEP e mostra o endereço',
    uso: 'cep 01001000',
    cooldown: 5,
    async executar(ctx) {
        const cep = (ctx.args[0] ?? '').replace(/\D/g, '')
        if (cep.length !== 8) return ctx.responder(`📮 Use: *${ctx.config.prefixo}cep 01001000* (8 números).`)
        let d
        try { d = await buscarJson(`https://viacep.com.br/ws/${cep}/json/`) } catch { return ctx.responder('📮 Não consegui consultar agora. Tenta de novo daqui a pouco.') }
        if (d.erro) return ctx.responder('📮 CEP não encontrado.')
        await ctx.responder(['╭━━━〔 📮 *CEP* 〕━━━⬣', `┃ 📍 ${d.cep}`, `┃ 🛣️ ${d.logradouro || '—'}${d.complemento ? ` (${d.complemento})` : ''}`, `┃ 🏘️ ${d.bairro || '—'}`, `┃ 🏙️ ${d.localidade} - ${d.uf}`, `┃ ☎️ DDD ${d.ddd}`, '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}
