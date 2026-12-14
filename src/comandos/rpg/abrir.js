import { BAUS, abrirVarios, ordenarPorRaridade } from '../../baus.js'
import { listarInventario } from '../../banco.js'
import { infoDoItem } from '../../itens.js'
import { cartaoItem } from '../../cartoes.js'
import { cartaoItemUnico } from '../../cartoesrpg.js'
import { nomeCompleto, resumoDoItem } from '../../arsenal.js'

const ORDEM = ['bau_comum', 'bau_raro', 'bau_epico', 'bau_lendario']
const APELIDOS = { comum: 'bau_comum', raro: 'bau_raro', epico: 'bau_epico', épico: 'bau_epico', lendario: 'bau_lendario', lendário: 'bau_lendario' }
const TODOS = ['todos', 'tudo', 'all']

export default {
    nome: 'bau',
    apelidos: ['abrirbau', 'baus', 'baú', 'chest'],
    descricao: 'Abre um baú da mochila (comum, raro, épico ou lendário). Sem dizer qual, abre o mais simples; "todos" abre todos de uma vez',
    uso: 'bau [raro] [todos]',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const meus = Object.fromEntries(listarInventario(ctx.usuarioId).filter((i) => BAUS[i.item]).map((i) => [i.item, i.qtd]))
        const args = ctx.args.map((a) => a.toLowerCase())
        const todos = args.some((a) => TODOS.includes(a))
        const pedido = args.find((a) => !TODOS.includes(a))
        // "!bau todos" sem tipo: abre todos os baús de todos os tipos
        const tipos = pedido ? [APELIDOS[pedido] ?? pedido] : todos ? ORDEM.filter((t) => meus[t]) : [ORDEM.find((t) => meus[t])].filter(Boolean)
        if (!tipos.length || !tipos.every((t) => meus[t])) {
            const lista = ORDEM.map((t) => `${BAUS[t].emoji} ${BAUS[t].nome}: *${meus[t] ?? 0}*`).join('\n')
            return ctx.responder(`🎁 *Seus baús*\n\n${lista}\n\n_Baús vêm dos chefes da história, das missões diárias e do daily._${Object.keys(meus).length ? `\nAbra com *${p}bau raro* (ou *${p}bau todos*)` : ''}`)
        }
        const soma = { abertos: 0, moedas: 0, pocoes: 0, acessorios: [] }
        const porTipo = []
        for (const t of tipos) {
            const r = abrirVarios(ctx.usuarioId, t, todos ? meus[t] : 1)
            if (!r) continue
            porTipo.push(`${BAUS[t].emoji} ${r.abertos}× ${BAUS[t].nome}`)
            soma.abertos += r.abertos; soma.moedas += r.moedas; soma.pocoes += r.pocoes; soma.acessorios.push(...r.acessorios)
        }
        if (!soma.abertos) return ctx.responder('🎁 Você não tem esse baú.')
        ordenarPorRaridade(soma.acessorios)
        const titulo = soma.abertos === 1 ? `${BAUS[tipos[0]].emoji} *${BAUS[tipos[0]].nome.toUpperCase()} ABERTO!*` : `🎁 *${soma.abertos} BAÚS ABERTOS!* (${porTipo.join(', ')})`
        const linhas = [`💰 ${soma.moedas.toLocaleString('pt-BR')} moedas`, `🧪 ${soma.pocoes} ${soma.pocoes === 1 ? 'poção' : 'poções'}`,
            ...soma.acessorios.map((f) => `✨ *${nomeCompleto(f)}* (${resumoDoItem(f)}) · ${f.qualidade}%`)]
        // cartão: o melhor acessório que saiu (ou o baú, se não saiu nenhum)
        const melhor = soma.acessorios[0]
        const info = infoDoItem(tipos.at(-1))
        const imagem = melhor
            ? await cartaoItemUnico({ ...melhor, etiqueta: 'NOVO!' })
            : await cartaoItem({ ...info, descricao: `${soma.moedas.toLocaleString('pt-BR')} moedas e ${soma.pocoes} ${soma.pocoes === 1 ? 'poção' : 'poções'}`, etiqueta: soma.abertos > 1 ? `× ${soma.abertos}` : 'ABERTO', corEtiqueta: '#1f2d3d' })
        const restam = ORDEM.filter((t) => (meus[t] ?? 0) - (tipos.includes(t) ? (todos ? meus[t] : 1) : 0) > 0)
        const botoes = [
            ...(melhor ? [{ id: `${p}equipar ${melhor.codigo}`, texto: '💍 Equipar' }, { id: `${p}build comparar ${melhor.codigo}`, texto: '📊 Comparar' }] : []),
            ...(restam.length ? [{ id: `${p}bau`, texto: '🎁 Abrir outro' }, { id: `${p}bau todos`, texto: '🎁 Abrir todos' }] : []),
            { id: `${p}mochila`, texto: '🎒 Mochila' }
        ]
        await ctx.responderComBotoes(`${titulo}\n\n${linhas.join('\n')}`, botoes, { imagem })
        await ctx.progredir('bau', soma.abertos)
    }
}
