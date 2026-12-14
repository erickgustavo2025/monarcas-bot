import { carregarHeroi } from '../../rpg.js'
import { itemDoHeroi, desmontar, desmontarAte, arsenalDe, nomeCompleto, POEIRA, POEIRA_DO_DESMONTE } from '../../arsenal.js'
import { quantidadeDoItem } from '../../banco.js'
import { ordemRaridade, NOME_RARIDADE } from '../../loot.js'

const sem = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const ATE = { comum: 'comum', comuns: 'comum', raro: 'raro', raros: 'raro', epico: 'epico', epicos: 'epico' }

export default {
    nome: 'desmontar',
    apelidos: ['desmonta', 'reciclar'],
    descricao: 'Desmonta equipamento do arsenal em Poeira Rúnica (vira runa na forja). Um pelo código, ou todos os comuns/raros/épicos não equipados nem travados',
    uso: 'desmontar #código | comuns | raros',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${p}rpg*.`)
        const arg = sem(ctx.args[0])
        if (!arg) return ctx.responderComBotoes(`✨ *Desmontar* vira Poeira Rúnica:\n${Object.entries(POEIRA_DO_DESMONTE).map(([r, n]) => `${NOME_RARIDADE[r]}: ${n}`).join(' · ')}\n\nUm item: *${p}desmontar #código*\nVários: *${p}desmontar comuns* (ou raros, épicos). Equipados e travados 🔒 nunca são desmontados.`,
            [{ id: `${p}desmontar comuns`, texto: '✨ Desmontar comuns' }, { id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
        if (ATE[arg]) {
            const ate = ATE[arg]
            const alvos = arsenalDe(h).filter((f) => !f.equipado && !f.travado && ordemRaridade(f.raridade) <= ordemRaridade(ate))
            if (!alvos.length) return ctx.responderComBotoes(`✨ Nada pra desmontar até ${NOME_RARIDADE[ate]} (equipados e travados ficam de fora).`, [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
            const poeira = alvos.reduce((t, f) => t + POEIRA_DO_DESMONTE[f.raridade], 0)
            if (sem(ctx.args[1]) !== 'confirmar') {
                return ctx.responderComBotoes(`✨ Desmontar *${alvos.length}* ${alvos.length === 1 ? 'item' : 'itens'} (até ${NOME_RARIDADE[ate]}) vira *${poeira}* de Poeira Rúnica.\n\n${alvos.slice(0, 12).map((f) => `• ${nomeCompleto(f)} · ${f.qualidade}%`).join('\n')}${alvos.length > 12 ? `\n_+${alvos.length - 12} mais_` : ''}\n\n_Trave o que quiser guardar com ${p}travar #código._`,
                    [{ id: `${p}desmontar ${arg} confirmar`, texto: `✨ Confirmar (${alvos.length})` }, { id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
            }
            const r = desmontarAte(h, ate)
            return ctx.responderComBotoes(`✨ Desmontou *${r.qtd}* ${r.qtd === 1 ? 'item' : 'itens'}: +*${r.poeira}* Poeira Rúnica (agora ${quantidadeDoItem(ctx.usuarioId, POEIRA)}).`, [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
        }
        const f = itemDoHeroi(h, arg)
        const r = desmontar(h, f)
        if (r.erro === 'nao_achou') return ctx.responder(`✨ Não achei *${ctx.args[0]}* no seu arsenal.`)
        if (r.erro === 'equipado') return ctx.responder('✨ Esse item está equipado. Troque por outro antes de desmontar.')
        if (r.erro === 'travado') return ctx.responderComBotoes(`🔒 ${nomeCompleto(f)} está travado.`, [{ id: `${p}travar ${f.codigo}`, texto: '🔓 Destravar' }])
        await ctx.responderComBotoes(`✨ ${nomeCompleto(f)} virou *${r.poeira}* de Poeira Rúnica (agora ${quantidadeDoItem(ctx.usuarioId, POEIRA)}).`, [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
    }
}
