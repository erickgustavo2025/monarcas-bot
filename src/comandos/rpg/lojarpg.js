import { ARMAS, ARMADURAS, carregarHeroi, statsDe, bonusRefinado } from '../../rpg.js'
import { infoDoEquip } from '../../itens.js'
import { equipadosFicha, comItem } from '../../arsenal.js'
import { BASES } from '../../loot.js'
import { obterUsuario } from '../../banco.js'
import { cartaoItem } from '../../cartoes.js'
import { formatarMoedas } from '../../util.js'

const CATEGORIAS = { armas: { lista: ARMAS, campo: 'arma', refino: 'refino_arma', titulo: '🗡️ Armas', atributo: 'ataque' }, armaduras: { lista: ARMADURAS, campo: 'armadura', refino: 'refino_armadura', titulo: '🥋 Armaduras', atributo: 'defesa' } }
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
        const linha = ([id, nome, preco, bonus, renascer], sinal) => `┃ ${nome} (+${bonus} ${sinal}) — ${preco ? formatarMoedas(preco) : 'grátis'}${renascer ? ` · ✨ ★${renascer}` : ''}\n┃     ${p}equipar ${id}`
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
                { id: `${p}lojarpg armaduras`, texto: '🥋 Armaduras' },
                { id: `${p}refinar`, texto: '🔨 Refinar' }
            ])
        }
        // carrossel da categoria: cada cartão mostra o bônus, o preço e se é o seu atual (ou pior que ele)
        // o que está no corpo (pode ser loot de boss, que não está na lista da Ferreira)
        const noCorpo = h ? equipadosFicha(h)[cat.campo] : null
        const atual = noCorpo?.loja ? cat.lista.find((e) => e[0] === noCorpo.base) : null
        const chaveAtual = cat.campo === 'arma' ? 'atk' : 'def'
        const valorAtual = noCorpo?.atributos?.[chaveAtual] ?? 0
        const cartoes = await Promise.all(cat.lista.filter((e) => e[2]).map(async ([id]) => {
            const e = infoDoEquip(id)
            const usando = noCorpo?.base === id
            const pior = Boolean(noCorpo) && !usando && e.bonus <= valorAtual
            const trancado = !usando && !pior && e.renascer > (h?.renascimentos ?? 0)
            const refino = usando ? noCorpo.refino ?? 0 : 0
            // quanto custa de verdade (a Ferreira paga metade do atual na troca) e quanto o atributo muda
            const troca = atual ? Math.floor((BASES[atual[0]].preco ?? 0) / 2) : 0
            const custo = e.preco - troca
            const etiqueta = usando ? `EQUIPADO${refino ? ` +${refino}` : ''}` : pior ? 'VOCÊ TEM MELHOR' : trancado ? `PRECISA ★${e.renascer}` : u.moedas < custo ? 'SEM MOEDAS' : undefined
            const chave = cat.campo === 'arma' ? 'atk' : 'def'
            const comparacao = h && !usando && !pior ? `${cat.atributo[0].toUpperCase()}${cat.atributo.slice(1)} ${statsDe(h)[chave]} → ${statsDe(comItem(h, { base: id }))[chave]}` : ''
            return {
                imagem: await cartaoItem({
                    ...e, nome: `${e.nome}${refino ? ` +${refino}` : ''}`,
                    descricao: trancado ? `Equipamento de quem renasceu ${e.renascer} ${e.renascer === 1 ? 'vez' : 'vezes'}.${comparacao ? ` ${comparacao}` : ''}` : comparacao ? `Seu atual: +${valorAtual}. ${comparacao}` : usando && refino ? `Refinada +${refino} na Ferreira.` : `Bônus de ${cat.atributo}`,
                    bonus: `+${bonusRefinado(e.bonus, refino)} de ${cat.atributo}`, etiqueta, corEtiqueta: usando ? '#1e8449' : trancado ? '#5b2c8a' : '#922b21'
                }),
                titulo: `${e.emoji} ${e.nome}${refino ? ` +${refino}` : ''}${e.renascer ? ` ✨★${e.renascer}` : ''}`,
                texto: `+${e.bonus} de ${cat.atributo} · ${formatarMoedas(e.preco)}${comparacao ? `\n${comparacao}${troca ? `\nNa troca você paga ${formatarMoedas(custo)}` : ''}` : ''}`,
                botoes: usando
                    ? [{ id: `${p}refinar ${cat.campo}`, texto: '🔨 Refinar' }, { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }]
                    : pior ? [{ id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }]
                        : trancado ? [{ id: `${p}rpg renascer`, texto: '✨ Sobre o renascimento' }] : [{ id: `${p}equipar ${id}`, texto: '⚒️ Comprar e equipar' }]
            }
        }))
        const outra = cat.campo === 'arma' ? 'armaduras' : 'armas'
        await ctx.responderComCarrossel(`⚒️ *FERREIRO · ${cat.titulo}*\n💰 Você tem ${formatarMoedas(u.moedas)}${h ? '' : `\n_Crie seu herói antes de comprar: *${p}rpg*_`}\n\nArraste pro lado. Pra ver as ${outra}: *${p}lojarpg ${outra}*`, cartoes, { reserva: texto })
    }
}
