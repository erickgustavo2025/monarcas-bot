import { acharEquip, carregarHeroi, statsDe, ARMAS, ARMADURAS } from '../../rpg.js'
import { obterUsuario, mudarMoedas } from '../../banco.js'
import { itemDoHeroi, arsenalDe, equipar, comprarDaFerreira, equipadosFicha, nomeCompleto, resumoDoItem } from '../../arsenal.js'
import { BASES, ordemRaridade } from '../../loot.js'
import { formatarMoedas } from '../../util.js'

const sem = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, '_')
const pct = (v) => `${Math.round(v * 100)}%`
// "⚔️ 120 → 134 · 🎯 12% → 17%": só o que mudou
function diferenca(a, b) {
    const campos = [['hpMax', '❤️'], ['atk', '⚔️'], ['def', '🛡️'], ['crit', '🎯', pct], ['critDano', '💥', pct], ['perfuracao', '🗡️', pct], ['roubo', '🩸', pct], ['esquiva', '💨', pct]]
    return campos.filter(([k]) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) > 1e-6).map(([k, e, f = (x) => x]) => `${e} ${f(a[k])} → *${f(b[k])}*`).join(' · ')
}

export default {
    nome: 'equipar',
    apelidos: ['comprarrpg', 'equip'],
    descricao: 'Equipa um item do arsenal (pelo código, tipo #A3F) ou compra e equipa arma/armadura da Ferreira',
    uso: 'equipar #código | item da Ferreira',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${p}rpg*.`)
        const pedido = sem(ctx.args.join(' '))
        if (!pedido) return ctx.responderComBotoes(`🧰 Diga o que equipar: *${p}equipar #código* (do arsenal) ou o nome de uma arma/armadura da Ferreira.`, [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }, { id: `${p}lojarpg`, texto: '⚒️ Ferreira' }])

        // item do arsenal: pelo código, ou pelo nome (o melhor guardado com esse nome)
        let f = pedido.startsWith('#') || /^[0-9a-z]{1,6}$/.test(pedido) && !acharEquip(pedido) ? itemDoHeroi(h, pedido) : null
        if (!f) {
            const porNome = arsenalDe(h).filter((x) => !x.equipado && (x.base === pedido || sem(x.nome) === pedido))
                .sort((a, b) => ordemRaridade(b.raridade) - ordemRaridade(a.raridade) || b.qualidade - a.qualidade)
            f = porNome[0] ?? null
        }
        if (f) {
            const antesStats = statsDe(h)
            const r = equipar(h, f)
            if (r.erro === 'ja_equipado') return ctx.responder(`🧰 ${nomeCompleto(f)} já está equipado.`)
            if (r.erro === 'renascer') return ctx.responder(`✨ ${f.nome} pede ★${r.precisa} (você tem ★${h.renascimentos ?? 0}).`)
            const depois = statsDe(h)
            return ctx.responderComBotoes([`✅ Equipou ${nomeCompleto(r.item)} (${resumoDoItem(r.item)})`,
                ...(r.antes ? [`↩️ ${nomeCompleto(r.antes)} voltou pro arsenal.`] : []),
                diferenca(antesStats, depois) || '_Os atributos ficaram iguais._'].join('\n'),
            [{ id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }, { id: `${p}build`, texto: '📊 Build' }, { id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
        }

        // Ferreira
        const e = acharEquip(ctx.args.join(' '))
        if (!e) return ctx.responderComBotoes(`🧰 Não achei *${ctx.args.join(' ')}* no seu arsenal nem na Ferreira.`, [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }, { id: `${p}lojarpg`, texto: '⚒️ Ferreira' }])
        const slot = e.tipo
        const atual = equipadosFicha(h)[slot]
        if (atual?.base === e.id) return ctx.responder('⚒️ Você já está usando esse item.')
        const chave = slot === 'arma' ? 'atk' : 'def'
        const antes = statsDe(h)
        if (e.renascer > (h.renascimentos ?? 0)) {
            return ctx.responderComBotoes(`✨ *${e.nome}* é equipamento de quem renasceu: pede ★${e.renascer} (você tem ★${h.renascimentos ?? 0}).`, [{ id: `${p}rpg renascer`, texto: '✨ Sobre o renascimento' }, { id: `${p}lojarpg`, texto: '⚒️ Ferreira' }])
        }
        // pior que o atual? (compara o atributo principal com o item no corpo)
        const valorAtual = atual?.atributos?.[chave] ?? 0
        const valorNovo = Math.round(e.bonus)
        if (valorNovo <= valorAtual) return ctx.responder(`⚒️ Seu equipamento atual (${atual.nome}${atual.refino ? ` +${atual.refino}` : ''}, +${valorAtual}) é igual ou melhor que esse.`)
        // a Ferreira fica com o antigo (se for dela) e paga metade do preço dele
        const troca = atual?.loja ? Math.floor((BASES[atual.base].preco ?? 0) / 2) : 0
        const custo = e.preco - troca
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        if (u.moedas < custo) return ctx.responder(`💸 ${e.nome} custa ${formatarMoedas(e.preco)}${troca ? ` (${formatarMoedas(custo)} dando ${atual.nome} na troca)` : ''} e você tem ${formatarMoedas(u.moedas)}.`)
        mudarMoedas(ctx.usuarioId, -custo)
        const r = comprarDaFerreira(h, e.id)
        const depois = statsDe(h)
        const atributo = slot === 'arma' ? `⚔️ Ataque ${antes.atk} → *${depois.atk}*` : `🛡️ Defesa ${antes.def} → *${depois.def}*`
        await ctx.responderComBotoes([`⚒️ Você comprou e equipou *${e.nome}*!`, atributo,
            ...(troca ? [`🔁 A Ferreira ficou com ${atual.nome}${atual.refino ? ` +${atual.refino}` : ''} e descontou ${formatarMoedas(troca)}.`] : []),
            ...(r.antes && !r.antes.loja ? [`↩️ ${nomeCompleto(r.antes)} voltou pro arsenal.`] : []),
            `💰 Pagou ${formatarMoedas(custo)} · saldo ${formatarMoedas(u.moedas - custo)}`].join('\n'),
        [{ id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }, { id: `${p}lojarpg`, texto: '⚒️ Ferreira' }])
    }
}
