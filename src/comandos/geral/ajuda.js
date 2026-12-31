import { formatarTempo } from '../../util.js'
import { semAcento } from '../../listas.js'
import { sugerirComandos } from '../../sugestoes.js'

export default {
    nome: 'ajuda',
    apelidos: ['help', 'como', 'comando'],
    descricao: 'Explica um comando: o que faz, como usar e apelidos',
    uso: 'ajuda comando',

    async executar(ctx) {
        const nome = ctx.args.join(' ').trim().toLowerCase().replace(/^[!-]/, '').trim()
        const menu = { id: `${ctx.config.prefixo}menu`, texto: '📂 Menu' }
        if (!nome) return ctx.responderComBotoes(`🔎 Qual comando? Ex: *${ctx.config.prefixo}ajuda s*\nVeja a lista com *${ctx.config.prefixo}menu*.`, [menu])
        const exato = ctx.registro.comandos.get(nome)
        const termos = semAcento(nome).split(/\s+/)
        const encontrados = exato ? [exato] : ctx.registro.lista.filter(c => {
            const texto = semAcento([c.nome, ...c.apelidos, c.descricao, c.uso ?? ''].join(' '))
            return termos.every(t => texto.includes(t))
        })
        if (!exato && encontrados.length !== 1) {
            const nomes = encontrados.length ? encontrados.slice(0, 8).map(c => c.nome) : sugerirComandos(ctx.registro, nome)
            const p = ctx.config.prefixo
            return ctx.responderComBotoes(nomes.length
                ? `🔎 Encontrei: ${nomes.map(n => p + n).join(', ')}. Use *${p}ajuda <comando>* para detalhes.`
                : `🤔 Não encontrei esse comando. Veja a lista com *${p}menu*.`, [menu])
        }
        const cmd = encontrados[0]

        const p = ctx.config.prefixo
        const cat = ctx.categorias[cmd.categoria]
        const exige = [cmd.soAdmin && '👮 só admins do grupo', cmd.botAdmin && '🤖 o bot precisa ser admin', cmd.soGrupo && !cmd.soAdmin && '👥 só em grupo'].filter(Boolean)
        // comando que funciona sem nada depois do nome ganha o botão "Usar agora"
        const semArgumento = !cmd.uso || cmd.uso === cmd.nome
        const botoes = [
            ...(semArgumento && !cmd.soAdmin ? [{ id: `${p}${cmd.nome}`, texto: `▶️ Usar ${p}${cmd.nome}` }] : []),
            ...(cat ? [{ id: `${p}menu ${cat.nome}`, texto: `${cat.emoji} Mais de ${cat.nome}` }] : []),
            { id: `${p}menu`, texto: '📂 Menu' }
        ]
        await ctx.responderComBotoes([
            `╭━━━〔 🔎 *${p}${cmd.nome.toUpperCase()}* 〕━━━⬣`,
            `┃ ${cat?.emoji ?? ''} Categoria: ${cat?.nome ?? cmd.categoria}`,
            `┃ 📝 ${cmd.descricao}`,
            `┃ ⌨️ Uso: *${p}${cmd.uso ?? cmd.nome}*`,
            ...(cmd.apelidos.length ? [`┃ 🔁 Apelidos: ${cmd.apelidos.map((a) => p + a).join(', ')}`] : []),
            ...(cmd.cooldown ? [`┃ ⏳ Espera: ${formatarTempo(cmd.cooldown)}`] : []),
            ...exige.map((e) => `┃ ${e}`),
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'), botoes)
    }
}
