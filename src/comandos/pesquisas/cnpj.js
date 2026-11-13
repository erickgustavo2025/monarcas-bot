import { buscarJson } from '../../http.js'

export default {
    nome: 'cnpj',
    apelidos: ['empresa', 'consultacnpj'],
    descricao: 'Consulta dados públicos de uma empresa pelo CNPJ',
    uso: 'cnpj 00000000000191',
    cooldown: 8,
    async executar(ctx) {
        const cnpj = (ctx.args.join('') ?? '').replace(/\D/g, '')
        if (cnpj.length !== 14) return ctx.responder(`🏢 Use: *${ctx.config.prefixo}cnpj 00000000000191* (14 números).`)
        let d
        try { d = await buscarJson(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`) } catch (e) { return ctx.responder(e.status === 404 ? '🏢 CNPJ não encontrado.' : '🏢 Não consegui consultar agora.') }
        await ctx.responder(['╭━━━〔 🏢 *EMPRESA* 〕━━━⬣', `┃ 📛 ${d.razao_social}`, ...(d.nome_fantasia ? [`┃ ✨ ${d.nome_fantasia}`] : []), `┃ 🔢 ${d.cnpj}`, `┃ 📌 Situação: ${d.descricao_situacao_cadastral}`, `┃ 📅 Abertura: ${d.data_inicio_atividade}`, `┃ 🏙️ ${d.municipio} - ${d.uf}`, `┃ 🧾 ${d.cnae_fiscal_descricao}`, '╰━━━━━━━━━━━━━━━━⬣'].join('\n'))
    }
}
