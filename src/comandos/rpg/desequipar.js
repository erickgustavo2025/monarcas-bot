import { carregarHeroi } from '../../rpg.js'
import { desequipar, equipadosFicha, nomeCompleto, ACESSORIOS_SLOTS } from '../../arsenal.js'
import { NOME_SLOT, EMOJI_SLOT } from '../../loot.js'

const sem = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const SLOT = { cabeca: 'cabeca', elmo: 'cabeca', capacete: 'cabeca', capa: 'capa', manto: 'capa', anel: 'anel', bracelete: 'bracelete', pulseira: 'bracelete', amuleto: 'amuleto', colar: 'amuleto' }

// Tira um acessório e devolve pro arsenal. Arma e armadura não saem: só se trocam.
export default {
    nome: 'desequipar',
    apelidos: ['tirar', 'unequip'],
    descricao: 'Tira um acessório (cabeça, capa, anel, bracelete ou amuleto) e devolve pro arsenal',
    uso: 'desequipar anel',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${p}rpg*.`)
        const alvo = sem(ctx.args[0])
        if (['arma', 'armadura'].includes(alvo)) return ctx.responderComBotoes('⚒️ Arma e armadura não saem: você troca por outra (do arsenal ou da Ferreira).', [{ id: `${p}arsenal arma`, texto: '🗃️ Armas guardadas' }, { id: `${p}lojarpg`, texto: '⚒️ Ferreira' }])
        const eq = equipadosFicha(h)
        const usando = ACESSORIOS_SLOTS.filter((s) => eq[s])
        // sem dizer qual (ou "acessorio", do jeito antigo): se só tem um, tira ele; senão pergunta
        const slot = SLOT[alvo] ?? (usando.length === 1 ? usando[0] : null)
        if (!slot) {
            if (!usando.length) return ctx.responderComBotoes('💍 Você não está usando nenhum acessório.', [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
            return ctx.responderComBotoes(`💍 Qual tirar?\n${usando.map((s) => `${EMOJI_SLOT[s]} ${NOME_SLOT[s]}: ${nomeCompleto(eq[s])}`).join('\n')}`, usando.map((s) => ({ id: `${p}desequipar ${s}`, texto: `${EMOJI_SLOT[s]} ${NOME_SLOT[s]}` })))
        }
        const r = desequipar(h, slot)
        if (r.erro) return ctx.responder(`💍 Nada equipado em ${NOME_SLOT[slot]}.`)
        await ctx.responderComBotoes(`💍 Você tirou ${nomeCompleto(r.item)}. Ele voltou pro arsenal.`, [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }, { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }])
    }
}
