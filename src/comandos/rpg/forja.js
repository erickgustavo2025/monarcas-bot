import { carregarHeroi } from '../../rpg.js'
import { forjar, POEIRA } from '../../arsenal.js'
import { RUNAS, TIPOS_RUNA, FORJA_MINIMO, FORJA_TETO, ESCOLHER_TIPO, chancesDaForja, nomeDaRuna, textoDaRuna } from '../../runas.js'
import { RARIDADES, NOME_RARIDADE, EMOJI_RARIDADE, ordemRaridade } from '../../loot.js'
import { quantidadeDoItem } from '../../banco.js'
import { cartaoForja, cartaoRuna } from '../../cartoesrpg.js'

const chance = (c) => (c >= 0.1 ? `${Math.round(c * 100)}%` : c >= 0.01 ? `${(c * 100).toFixed(1).replace('.0', '')}%` : `${(c * 100).toFixed(2).replace(/0+$/, '')}%`)
const normalizar = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const acharTipo = (t) => (t ? TIPOS_RUNA.find((id) => id === normalizar(t) || normalizar(RUNAS[id].nome).includes(normalizar(t))) ?? null : null)

export default {
    nome: 'forja',
    cooldown: 3,
    apelidos: ['forjarunas', 'runaforja', 'forjaruna'],
    descricao: 'Forja Rúnica: transforma Poeira Rúnica (de bosses e de desmontar itens) numa runa. 100 de poeira: até Rara; 500: até Épica; 1000 ou mais: Lendária, Mítica e Secreta ficam possíveis. Quanto mais poeira, mais chance',
    uso: 'forja [quantidade] [tipo] [confirmar]',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${p}rpg*.`, [{ id: `${p}rpg`, texto: '🐉 Criar herói' }])
        const tem = quantidadeDoItem(ctx.usuarioId, POEIRA)
        const args = ctx.args.map((a) => a.toLowerCase())
        const confirmar = args.includes('confirmar')
        const numero = args.map((a) => (a === 'tudo' ? tem : Number(a.replace(/\D/g, '')))).find((n) => n > 0)
        const tipoId = acharTipo(args.find((a) => !/^\d+$/.test(a) && a !== 'confirmar' && a !== 'tudo'))
        const poeira = Math.min(numero ?? Math.max(FORJA_MINIMO, Math.min(tem, 1000)), FORJA_TETO)
        const custo = tipoId ? Math.ceil(poeira * ESCOLHER_TIPO) : poeira
        const chances = chancesDaForja(poeira)

        if (!confirmar || !chances) {
            if (!chances || (numero === undefined && tem < FORJA_MINIMO)) return ctx.responderComBotoes(`🔮 A forja pede pelo menos *${FORJA_MINIMO}* de Poeira Rúnica (você tem ${tem}). Ganhe nos bosses (*${p}boss*) ou desmontando itens (*${p}desmontar*).`, [{ id: `${p}boss`, texto: '👹 Bosses' }, { id: `${p}desmontar`, texto: '✨ Desmontar' }])
            const texto = [
                '🔮 *FORJA RÚNICA*', `_A poeira vira runa. Quanto mais você põe, melhor a chance._`, '',
                `✨ Você tem *${tem.toLocaleString('pt-BR')}* de Poeira Rúnica`,
                `Forjando com *${poeira.toLocaleString('pt-BR')}*${tipoId ? ` escolhendo ${RUNAS[tipoId].emoji} *${RUNAS[tipoId].nome}* (custa ${custo.toLocaleString('pt-BR')})` : ' (tipo sorteado)'}:`,
                ...[...RARIDADES].reverse().filter((r) => chances[r] > 0).map((r) => `${EMOJI_RARIDADE[r]} ${NOME_RARIDADE[r]}: *${chance(chances[r])}*`),
                '', '*Quanto pôr:* 100 = até Rara · 500 = até Épica · 1000+ = Lendária, Mítica e Secreta. Até 5.000 a chance continua subindo.',
                `*Escolher o tipo* custa +50%: *${p}forja ${poeira} chuva*`,
                `Tipos: ${TIPOS_RUNA.map((t) => `${RUNAS[t].emoji} ${RUNAS[t].nome}`).join(', ')}`
            ].join('\n')
            const opcoes = [100, 500, 1000, 2500, 5000].filter((n) => n !== poeira && n <= Math.max(tem, 100)).slice(0, 3)
            const botoes = [
                ...(tem >= custo ? [{ id: `${p}forja ${poeira}${tipoId ? ` ${tipoId}` : ''} confirmar`, texto: `🔨 Forjar (${custo.toLocaleString('pt-BR')})` }] : []),
                ...opcoes.map((n) => ({ id: `${p}forja ${n}${tipoId ? ` ${tipoId}` : ''}`, texto: `🔮 Ver com ${n.toLocaleString('pt-BR')}` })),
                { id: `${p}runa`, texto: '💠 Minhas runas' }
            ]
            const imagem = await cartaoForja({ poeira, chances, tem, custo, tipo: tipoId ? { id: tipoId, ...RUNAS[tipoId] } : null })
            return ctx.responderComBotoes(tem >= custo ? texto : `${texto}\n\n⚠️ Falta poeira: precisa de ${custo.toLocaleString('pt-BR')}.`, botoes, { imagem })
        }

        const r = forjar(h, poeira, tipoId)
        if (r.erro === 'sem_poeira') return ctx.responder(`✨ Falta poeira: precisa de ${r.custo.toLocaleString('pt-BR')} e você tem ${r.tem.toLocaleString('pt-BR')}.`)
        if (r.erro) return ctx.responder(`🔮 Não deu pra forjar (${r.erro}).`)
        const especial = ordemRaridade(r.raridade) >= ordemRaridade('lendario')
        const imagem = await cartaoRuna({ ...r, etiqueta: 'FORJADA!' })
        await ctx.responderComBotoes([
            `🔨 A forja brilha${especial ? ' MUITO' : ''}... ${especial ? '🌟' : ''}`,
            '', `${nomeDaRuna(r)} · qualidade ${r.qualidade}%`, `_${textoDaRuna(r)}_`, `💡 Rende mais com: *${r.rende}*`,
            '', `-${r.custo.toLocaleString('pt-BR')} de poeira (sobrou ${quantidadeDoItem(ctx.usuarioId, POEIRA).toLocaleString('pt-BR')})`
        ].join('\n'), [
            { id: `${p}runa ${r.codigo} encaixar`, texto: '💠 Encaixar na arma' },
            { id: `${p}build`, texto: '📊 Minha build' },
            { id: `${p}forja ${poeira}${tipoId ? ` ${tipoId}` : ''}`, texto: '🔮 Forjar outra' }
        ], { imagem })
        if (ordemRaridade(r.raridade) >= ordemRaridade('mitico')) {
            await ctx.responder(`📣📣 *ATENÇÃO, REINO!* 📣📣\n\n${EMOJI_RARIDADE[r.raridade]} *${ctx.nome}* forjou uma ${r.emoji} *${r.nome}* ${NOME_RARIDADE[r.raridade]}!`)
        }
    }
}
