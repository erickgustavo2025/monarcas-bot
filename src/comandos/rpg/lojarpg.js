import { ARMAS, ARMADURAS } from '../../rpg.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'lojarpg',
    apelidos: ['ferreiro', 'equipamentos'],
    descricao: 'Mostra armas e armaduras à venda para o seu herói',
    cooldown: 1,
    async executar(ctx) {
        const linha = ([id, nome, preco, bonus], sinal) => `┃ ${nome} (+${bonus} ${sinal}) — ${preco ? formatarMoedas(preco) : 'grátis'}\n┃     ${ctx.config.prefixo}equipar ${id}`
        await ctx.responder([
            '╭━━━〔 ⚒️ *FERREIRO* 〕━━━⬣',
            '┃ 🗡️ *Armas* (ataque)',
            ...ARMAS.filter((a) => a[2]).map((a) => linha(a, '⚔️')),
            '┃',
            '┃ 🥋 *Armaduras* (defesa)',
            ...ARMADURAS.filter((a) => a[2]).map((a) => linha(a, '🛡️')),
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'))
    }
}
