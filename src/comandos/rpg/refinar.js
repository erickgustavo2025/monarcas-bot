import { carregarHeroi, statsDe, ARMAS, ARMADURAS, REFINO_MAX, custoDoRefino, ESSENCIA } from '../../rpg.js'
import { obterUsuario, mudarMoedas, quantidadeDoItem, tirarItem } from '../../banco.js'
import { equipadosFicha, gravarRefino } from '../../arsenal.js'
import { atributosDoItem, valorDaPeca } from '../../loot.js'
import { cartaoItem } from '../../cartoes.js'
import { formatarMoedas } from '../../util.js'

// Os dois slots que se refinam: arma (ataque) e armadura (defesa)
const SLOTS = {
    arma: { lista: ARMAS, campo: 'arma', refino: 'refino_arma', atributo: 'ataque', chave: 'atk', emoji: '⚔️' },
    armadura: { lista: ARMADURAS, campo: 'armadura', refino: 'refino_armadura', atributo: 'defesa', chave: 'def', emoji: '🛡️' }
}
const APELIDOS = { arma: 'arma', armas: 'arma', espada: 'arma', armadura: 'armadura', armaduras: 'armadura', roupa: 'armadura' }
const pct = (c) => `${Math.round(c * 100)}%`
// ataque/defesa da peça com um refino
const refinado = (e, r) => atributosDoItem({ ...e, refino: r })[e.slotDoItem === 'arma' ? 'atk' : 'def'] ?? 0

export default {
    nome: 'refinar',
    apelidos: ['refino', 'forjar'],
    descricao: 'Refina a arma ou a armadura na Ferreira (+1 até +10, cada um +10% do bônus). Gasta moedas e Essência Sombria; do +6 em diante pode falhar (o item nunca se perde)',
    uso: 'refinar [arma|armadura]',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${p}rpg*.`, [{ id: `${p}rpg`, texto: '🐉 Criar herói' }])
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const essencias = quantidadeDoItem(ctx.usuarioId, ESSENCIA)
        // o item que está no corpo (da Ferreira ou de boss); o bônus de cada refino sai da rolagem dele
        const estado = (slot) => {
            const f = equipadosFicha(h)[slot.campo]
            const r = f?.refino ?? 0
            const preco = f ? valorDaPeca(f) : 0
            const e = f && { ...f, preco, bonus: atributosDoItem({ ...f, refino: 0 })[slot.chave] ?? 0 }
            return { e, r, f, custo: preco && e.bonus ? custoDoRefino(preco, r) : null }
        }
        const nomeSlot = (id) => {
            const { e, r } = estado(SLOTS[id])
            return `${e?.nome ?? '—'}${r ? ` +${r}` : ''}`
        }
        const id = APELIDOS[ctx.args[0]?.toLowerCase()]
        if (!id) {
            // Painel: o que dá pra refinar, quanto custa e a chance
            const linhas = Object.entries(SLOTS).map(([sid, slot]) => {
                const { e, r, custo } = estado(slot)
                if (!custo) return `${slot.emoji} *${nomeSlot(sid)}*: não dá pra refinar (compre uma ${sid} na Ferreira)`
                if (r >= REFINO_MAX) return `${slot.emoji} *${nomeSlot(sid)}*: refino máximo! (+${refinado(e, r)} ${slot.atributo})`
                return `${slot.emoji} *${nomeSlot(sid)}* → +${r + 1}: ${slot.atributo} +${refinado(e, r)} → +${refinado(e, r + 1)}\n   ${formatarMoedas(custo.moedas)} · 🌑 ${custo.essencias} essência${custo.essencias > 1 ? 's' : ''} · chance ${pct(custo.chance)}`
            })
            const botoes = Object.entries(SLOTS).filter(([, slot]) => { const { r, custo } = estado(slot); return custo && r < REFINO_MAX }).map(([sid]) => ({ id: `${p}refinar ${sid}`, texto: `🔨 Refinar ${sid}` }))
            return ctx.responderComBotoes([
                '🔨 *REFINO DA FERREIRA*', '',
                '_"Traga essência sombria que eu faço essa lâmina cantar."_', '',
                ...linhas, '',
                `🌑 Você tem *${essencias}* Essência${essencias === 1 ? '' : 's'} Sombria${essencias === 1 ? '' : 's'} · 💰 ${formatarMoedas(u.moedas)}`,
                '_A essência cai caçando do nível 20 em diante e no fim da masmorra. Do +6 em diante pode falhar: perde o que gastou, nunca o item._'
            ].join('\n'), [...botoes, { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }])
        }

        const slot = SLOTS[id]
        const { e, r, f, custo } = estado(slot)
        const voltar = [{ id: `${p}refinar`, texto: '🔨 Refino' }, { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }]
        if (!custo) return ctx.responderComBotoes(`🔨 ${e?.nome ?? 'Isso'} não vale o refino. Compre uma ${id} melhor na Ferreira primeiro.`, [{ id: `${p}lojarpg`, texto: '⚒️ Ferreira' }])
        if (r >= REFINO_MAX) return ctx.responderComBotoes(`🔨 *${nomeSlot(id)}* já está no refino máximo.`, voltar)
        if (essencias < custo.essencias) return ctx.responderComBotoes(`🌑 O +${r + 1} pede ${custo.essencias} Essência${custo.essencias > 1 ? 's' : ''} Sombria${custo.essencias > 1 ? 's' : ''} e você tem ${essencias}. Elas caem caçando do nível 20 em diante e no fim da masmorra.`, voltar)
        if (u.moedas < custo.moedas) return ctx.responderComBotoes(`💸 O +${r + 1} custa ${formatarMoedas(custo.moedas)} e você tem ${formatarMoedas(u.moedas)}.`, voltar)

        const antes = statsDe(h)[slot.chave]
        tirarItem(ctx.usuarioId, ESSENCIA, custo.essencias)
        mudarMoedas(ctx.usuarioId, -custo.moedas)
        const deu = Math.random() < custo.chance
        if (deu) gravarRefino(h, f, r + 1)
        const novo = deu ? r + 1 : r
        const imagem = await cartaoItem({
            ...e, id: e.base, nome: `${e.nome}${novo ? ` +${novo}` : ''}`,
            descricao: deu ? `${slot.atributo[0].toUpperCase()}${slot.atributo.slice(1)} ${antes} → ${statsDe(h)[slot.chave]}` : `O metal rachou a essência. A ${id} continua +${r}.`,
            bonus: `+${refinado(e, novo)} de ${slot.atributo}`,
            etiqueta: deu ? `REFINO +${novo}` : 'FALHOU', corEtiqueta: deu ? '#1e8449' : '#922b21'
        })
        const texto = deu
            ? [`🔨✨ *Sucesso!* ${e.nome} agora é *+${novo}*`, `${slot.emoji} ${slot.atributo[0].toUpperCase()}${slot.atributo.slice(1)} ${antes} → *${statsDe(h)[slot.chave]}*`]
            : [`🔨💥 *Falhou!* A ${id} continua +${r}.`, 'O item está inteiro; só a essência e as moedas se foram.']
        const proximo = novo < REFINO_MAX ? custoDoRefino(e.preco, novo) : null
        await ctx.responderComBotoes([
            ...texto,
            `💰 -${formatarMoedas(custo.moedas)} · 🌑 -${custo.essencias}`,
            ...(proximo ? [`Próximo (+${novo + 1}): ${formatarMoedas(proximo.moedas)} · 🌑 ${proximo.essencias} · chance ${pct(proximo.chance)}`] : ['👑 Refino máximo!'])
        ].join('\n'), [...(proximo ? [{ id: `${p}refinar ${id}`, texto: deu ? '🔨 Refinar de novo' : '🔨 Tentar de novo' }] : []), ...voltar], { imagem })
    }
}
