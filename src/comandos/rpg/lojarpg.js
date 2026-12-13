import { ARMAS, ARMADURAS } from '../../rpg.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'lojarpg',
    apelidos: ['ferreiro', 'equipamentos'],
    descricao: 'Mostra armas e armaduras à venda para o seu herói',
    cooldown: 1,
    async executar(ctx) {
        const linha = ([id, nome, preco, bonus], sinal) => `┃ ${nome} (+${bonus} ${sinal}) — ${preco ? formatarMoedas(preco) : 'grátis'}\n┃     ${ctx.config.prefixo}equipar ${id}`
        const linhaDaLista = ([id, nome, preco, bonus], sinal) => ({ id: `${ctx.config.prefixo}equipar ${id}`, titulo: nome, descricao: `+${bonus} ${sinal} · ${preco ? formatarMoedas(preco) : 'grátis'}` })
        await ctx.responderComLista([
            '╭━━━〔 ⚒️ *FERREIRO* 〕━━━⬣',
            '┃ 🗡️ *Armas* (ataque)',
            ...ARMAS.filter((a) => a[2]).map((a) => linha(a, '⚔️')),
            '┃',
            '┃ 🥋 *Armaduras* (defesa)',
            ...ARMADURAS.filter((a) => a[2]).map((a) => linha(a, '🛡️')),
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'), {
            botao: 'Comprar e equipar',
            secoes: [
                { titulo: 'Armas', linhas: ARMAS.filter((a) => a[2]).map((a) => linhaDaLista(a, 'ataque')) },
                { titulo: 'Armaduras', linhas: ARMADURAS.filter((a) => a[2]).map((a) => linhaDaLista(a, 'defesa')) }
            ]
        })
    }
}
