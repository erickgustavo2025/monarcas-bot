import { carregarHeroi, statsDe } from '../../rpg.js'
import { arsenalDe, itemDoHeroi, nomeCompleto, resumoDoItem, POEIRA, MAX_ARSENAL } from '../../arsenal.js'
import { RARIDADES, SLOTS, NOME_SLOT, EMOJI_SLOT, ordemRaridade, textoDoSet, ATRIBUTOS, textoDoAtributo } from '../../loot.js'
import { quantidadeDoItem } from '../../banco.js'
import { cartaoItemUnico } from '../../cartoesrpg.js'

const sem = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const FILTRO_SLOT = { arma: 'arma', armas: 'arma', armadura: 'armadura', armaduras: 'armadura', cabeca: 'cabeca', elmo: 'cabeca', capa: 'capa', capas: 'capa', anel: 'anel', aneis: 'anel', bracelete: 'bracelete', braceletes: 'bracelete', amuleto: 'amuleto', amuletos: 'amuleto', colar: 'amuleto' }
const FILTRO_RARIDADE = { comum: 'comum', comuns: 'comum', raro: 'raro', raros: 'raro', epico: 'epico', epicos: 'epico', lendario: 'lendario', lendarios: 'lendario', mitico: 'mitico', miticos: 'mitico', secreto: 'secreto', secretos: 'secreto' }

// Quantas peças do mesmo set o herói tem equipadas (pra mostrar 2/4)
const pecasNoSet = (h, set) => (statsDe(h).sets ?? []).find((x) => x.set === set)?.n ?? 0

// Ficha + o texto do set, pronta pro cartão
export function dadosDoCartao(h, f, extra = {}) {
    const n = f.set ? pecasNoSet(h, f.set) : 0
    return { ...f, setN: n, setTexto: f.set ? textoDoSet(f.set, n) : [], ...extra }
}
// Botões de um item: equipar/comparar, travar, desmontar
export function botoesDoItem(f, p) {
    return [
        ...(f.equipado ? [] : [{ id: `${p}equipar ${f.codigo}`, texto: '✅ Equipar' }, { id: `${p}build comparar ${f.codigo}`, texto: '📊 Comparar' }]),
        { id: `${p}travar ${f.codigo}`, texto: f.travado ? '🔓 Destravar' : '🔒 Travar' },
        ...(f.equipado || f.travado ? [] : [{ id: `${p}desmontar ${f.codigo}`, texto: '✨ Desmontar' }])
    ]
}
// Texto de um item: nome, slot, atributos com a faixa, qualidade e set
export function textoDoItem(h, f) {
    const linhas = Object.entries(f.atributos).map(([k, v]) => {
        const [lo, hi] = f.faixas[k] ?? [v, v]
        const fmt = (x) => (ATRIBUTOS[k].plano ? x : `${Math.round(x * 1000) / 10}%`)
        return `${ATRIBUTOS[k].emoji} ${textoDoAtributo(k, v)} _(${fmt(lo)}–${fmt(hi)}, rolou ${Math.round((f.rolagens?.[k] ?? 0.5) * 100)}%)_`
    })
    const n = f.set ? pecasNoSet(h, f.set) : 0
    return [
        `${f.emojiRaridade} *${f.nome}*${f.refino ? ` +${f.refino}` : ''} ${f.codigo}`,
        `${f.emojiSlot} ${f.nomeSlot} · ${f.nomeRaridade} · qualidade *${f.qualidade}%*${f.qualidade >= 95 ? ' 👑 PERFEITO' : ''}${f.equipado ? ' · ✅ equipado' : ''}${f.travado ? ' · 🔒' : ''}`,
        '', ...linhas,
        ...(f.set ? ['', `🧩 Set *${f.nomeSet}* (${n}/4 equipadas)`, ...textoDoSet(f.set, n)] : [])
    ].join('\n')
}

export default {
    nome: 'arsenal',
    apelidos: ['itens', 'item', 'loot'],
    descricao: 'Seus equipamentos guardados (dos bosses, baús e Ferreira), cada um com a sua rolagem. Filtre por slot ou raridade, ou veja um pelo código',
    uso: 'arsenal [#código | anel | lendario]',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${p}rpg*.`, [{ id: `${p}rpg`, texto: '🐉 Criar herói' }])
        const arg = sem(ctx.args[0])
        // um item só, pelo código
        if (arg && !FILTRO_SLOT[arg] && !FILTRO_RARIDADE[arg]) {
            const f = itemDoHeroi(h, arg)
            if (!f) return ctx.responderComBotoes(`🗃️ Não achei o item *${ctx.args[0]}* no seu arsenal. Os códigos aparecem no *${p}arsenal* (tipo #A3F).`, [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
            const imagem = await cartaoItemUnico(dadosDoCartao(h, f))
            return ctx.responderComBotoes(textoDoItem(h, f), [...botoesDoItem(f, p), { id: `${p}arsenal`, texto: '🗃️ Arsenal' }], { imagem })
        }
        const todos = arsenalDe(h)
        const filtrados = todos.filter((f) => (!FILTRO_SLOT[arg] || f.slotDoItem === FILTRO_SLOT[arg]) && (!FILTRO_RARIDADE[arg] || f.raridade === FILTRO_RARIDADE[arg]))
        const guardados = filtrados.filter((f) => !f.equipado)
            .sort((a, b) => ordemRaridade(b.raridade) - ordemRaridade(a.raridade) || b.qualidade - a.qualidade)
        const poeira = quantidadeDoItem(ctx.usuarioId, POEIRA)
        const contagem = RARIDADES.map((r) => [r, todos.filter((f) => !f.equipado && f.raridade === r).length]).filter(([, n]) => n)
        const cab = [`🗃️ *ARSENAL de ${ctx.nome}*${arg ? ` · ${ctx.args[0]}` : ''}`, `${todos.filter((f) => !f.equipado).length}/${MAX_ARSENAL} guardados · ✨ ${poeira} Poeira Rúnica`]
        if (!guardados.length) {
            return ctx.responderComBotoes([...cab, '', arg ? 'Nada com esse filtro.' : 'Nada guardado ainda. Equipamento bom cai dos *bosses* (cada um tem a sua tabela de drop).'].join('\n'),
                [{ id: `${p}boss`, texto: '👹 Bosses' }, { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }])
        }
        const porSlot = SLOTS.map((slot) => [slot, guardados.filter((f) => f.slotDoItem === slot)]).filter(([, l]) => l.length)
        const texto = [...cab, contagem.map(([r, n]) => `${{ comum: '⚪', raro: '🔵', epico: '🟣', lendario: '🟡', mitico: '🔴', secreto: '🌈' }[r]} ${n}`).join('  '), '',
            ...porSlot.flatMap(([slot, l]) => [`${EMOJI_SLOT[slot]} *${NOME_SLOT[slot]}*`, ...l.slice(0, 8).map((f) => `• ${nomeCompleto(f)} · ${f.qualidade}% · ${resumoDoItem(f)}${f.travado ? ' 🔒' : ''}`), ...(l.length > 8 ? [`  _+${l.length - 8} mais (${p}arsenal ${slot})_`] : []), '']),
            `Ver um: *${p}arsenal #código* · Desmontar os comuns: *${p}desmontar comuns*`].join('\n')
        // carrossel: os 10 melhores
        const cartoes = await Promise.all(guardados.slice(0, 10).map(async (f) => ({
            imagem: await cartaoItemUnico(dadosDoCartao(h, f)),
            titulo: `${f.emojiRaridade} ${f.nome} ${f.codigo}`,
            texto: `${f.nomeSlot} · ${f.nomeRaridade} · ${f.qualidade}%\n${resumoDoItem(f)}`,
            botoes: botoesDoItem(f, p).slice(0, 3)
        })))
        await ctx.responderComCarrossel(texto, cartoes, { reserva: texto })
    }
}
