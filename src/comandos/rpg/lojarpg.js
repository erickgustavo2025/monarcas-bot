import { ARMAS, ARMADURAS, carregarHeroi, statsDe } from '../../rpg.js'
import { infoDoEquip } from '../../itens.js'
import { obterUsuario } from '../../banco.js'
import { cartaoItem } from '../../cartoes.js'
import { formatarMoedas } from '../../util.js'

const CATEGORIAS = { armas: { lista: ARMAS, campo: 'arma', titulo: '🗡️ Armas', atributo: 'ataque' }, armaduras: { lista: ARMADURAS, campo: 'armadura', titulo: '🥋 Armaduras', atributo: 'defesa' } }
const APELIDOS = { arma: 'armas', armas: 'armas', armadura: 'armaduras', armaduras: 'armaduras' }

export default {
    nome: 'lojarpg',
    apelidos: ['ferreiro', 'equipamentos'],
    descricao: 'Mostra armas e armaduras à venda para o seu herói. "lojarpg armas" ou "lojarpg armaduras" mostra só uma categoria',
    uso: 'lojarpg [armas|armaduras]',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const linha = ([id, nome, preco, bonus], sinal) => `┃ ${nome} (+${bonus} ${sinal}) — ${preco ? formatarMoedas(preco) : 'grátis'}\n┃     ${p}equipar ${id}`
        const texto = [
            '╭━━━〔 ⚒️ *FERREIRO* 〕━━━⬣',
            '┃ 🗡️ *Armas* (ataque)',
            ...ARMAS.filter((a) => a[2]).map((a) => linha(a, '⚔️')),
            '┃',
            '┃ 🥋 *Armaduras* (defesa)',
            ...ARMADURAS.filter((a) => a[2]).map((a) => linha(a, '🛡️')),
            '╰━━━━━━━━━━━━━━━━⬣',
            `💰 Você tem ${formatarMoedas(u.moedas)}`
        ].join('\n')

        const cat = CATEGORIAS[APELIDOS[ctx.args[0]?.toLowerCase()]]
        if (!cat) {
            // sem categoria: escolher entre armas e armaduras
            return ctx.responderComBotoes(`${texto}\n\nEscolha o que quer ver:`, [
                { id: `${p}lojarpg armas`, texto: '🗡️ Armas' },
                { id: `${p}lojarpg armaduras`, texto: '🥋 Armaduras' }
            ])
        }
        // carrossel da categoria: cada cartão mostra o bônus, o preço e se é o seu atual (ou pior que ele)
        const atual = h ? cat.lista.find((e) => e[0] === h[cat.campo]) : null
        const cartoes = await Promise.all(cat.lista.filter((e) => e[2]).map(async ([id]) => {
            const e = infoDoEquip(id)
            const usando = atual?.[0] === id
            const pior = atual && !usando && e.bonus <= atual[3]
            // quanto custa de verdade (a Ferreira paga metade do atual na troca) e quanto o atributo muda
            const troca = atual ? Math.floor(atual[2] / 2) : 0
            const custo = e.preco - troca
            const etiqueta = usando ? 'EQUIPADO' : pior ? 'VOCÊ TEM MELHOR' : u.moedas < custo ? 'SEM MOEDAS' : undefined
            const chave = cat.campo === 'arma' ? 'atk' : 'def'
            const comparacao = h && !usando && !pior ? `${cat.atributo[0].toUpperCase()}${cat.atributo.slice(1)} ${statsDe(h)[chave]} → ${statsDe({ ...h, [cat.campo]: id })[chave]}` : ''
            return {
                imagem: await cartaoItem({ ...e, descricao: comparacao ? `Seu atual: +${atual[3]}. ${comparacao}` : `Bônus de ${cat.atributo}`, bonus: `+${e.bonus} de ${cat.atributo}`, etiqueta, corEtiqueta: usando ? '#1e8449' : '#922b21' }),
                titulo: `${e.emoji} ${e.nome}`,
                texto: `+${e.bonus} de ${cat.atributo} · ${formatarMoedas(e.preco)}${comparacao ? `\n${comparacao}${troca ? `\nNa troca você paga ${formatarMoedas(custo)}` : ''}` : ''}`,
                botoes: usando || pior ? [{ id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }] : [{ id: `${p}equipar ${id}`, texto: '⚒️ Comprar e equipar' }]
            }
        }))
        const outra = cat.campo === 'arma' ? 'armaduras' : 'armas'
        await ctx.responderComCarrossel(`⚒️ *FERREIRO · ${cat.titulo}*\n💰 Você tem ${formatarMoedas(u.moedas)}${h ? '' : `\n_Crie seu herói antes de comprar: *${p}rpg*_`}\n\nArraste pro lado. Pra ver as ${outra}: *${p}lojarpg ${outra}*`, cartoes, { reserva: texto })
    }
}
