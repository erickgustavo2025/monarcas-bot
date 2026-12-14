import { carregarHeroi, statsDe, gastarEnergia, guardar, estoquePocoes, pocoesDaLuta, energiaMax } from '../../rpg.js'
import { combatenteDoHeroi, combatenteInimigo, novaBatalha } from '../../combate.js'
import { iniciarLuta, sessaoDe } from '../../turnos.js'
import { BOSSES, BASES, NOME_RARIDADE, EMOJI_RARIDADE, ordemRaridade } from '../../loot.js'
import { listaDeBosses, bossRecomendado, acharBoss, bossLiberado, montarBoss, tabelaDeDrop, textoChance, premiarVitoria, faltamProGarantido, setsDoBoss, avulsasDoBoss, ENERGIA_BOSS, NIVEL_ANTES, PITY } from '../../bosses.js'
import { nomeCompleto, resumoDoItem } from '../../arsenal.js'
import { LUGAR } from '../../mundo.js'
import { cartaoBoss, cartaoItemUnico } from '../../cartoesrpg.js'
import { spriteDoMonstro } from '../../cartoes.js'
import { formatarMoedas } from '../../util.js'

const p_ = (ctx) => ctx.config.prefixo
// "nível 42 e ★1"
const requisito = (b) => `nível ${b.nivel - NIVEL_ANTES}${b.renascer ? ` e ★${b.renascer}` : ''}`

async function cartaoDoBoss(h, id) {
    const b = BOSSES[id]
    const lugar = LUGAR[b.regiao] ?? LUGAR.castelo
    return cartaoBoss({
        nome: b.nome, nivel: b.nivel, sprite: spriteDoMonstro(b.nome), cenario: lugar.cenario, cor: lugar.cor, tabela: tabelaDeDrop(id),
        sets: setsDoBoss(id).map((s) => s.nome), faltam: faltamProGarantido(h.usuario, id), liberado: bossLiberado(h, id), precisa: `Pede ${requisito(b)}`
    })
}

// Ficha de um boss: história, tabela de drop com as chances, sets e peças
async function ficha(ctx, h, id) {
    const p = p_(ctx)
    const b = BOSSES[id]
    const m = montarBoss(id)
    const liberado = bossLiberado(h, id)
    const texto = [
        `${b.emoji} *${b.nome.toUpperCase()}* · nível ${b.nivel}`, `_${b.texto}_`, '',
        `❤️ ${m.hp} · ⚔️ ${m.atk} · 🛡️ ${m.def} · ${b.habilidade.emoji} ${b.habilidade.nome}`,
        `Luta por turnos · ${ENERGIA_BOSS} de energia · vida acima de 50%`, '',
        '🎲 *Tabela de drop* (1 item garantido, 25% de chance de um 2º)',
        ...tabelaDeDrop(id).map((t) => `${t.oculto ? '❔' : EMOJI_RARIDADE[t.raridade]} ${t.nome}: ${t.oculto ? '???' : textoChance(t.chance)}`),
        `🛡️ Lendário garantido em no máximo *${faltamProGarantido(h.usuario, id)}* vitórias (a cada ${PITY} sem Lendário)`, '',
        ...setsDoBoss(id).flatMap((s) => [`🧩 *${s.nome}* (${s.estilo}): ${s.pecas.map((x) => BASES[x].nome).join(', ')}`, `   (2) ${Object.keys(s[2]).length ? Object.entries(s[2]).map(([k, v]) => `+${Math.round(v * 100)}% ${k}`).join(', ') : ''} · (4) ${s[4].texto}`]),
        `🎒 Avulsas: ${avulsasDoBoss(id).map((x) => BASES[x].nome).join(', ')}`,
        `✨ +${b.poeira[0]}–${b.poeira[1]} Poeira Rúnica por vitória`
    ].join('\n')
    const botoes = liberado
        ? [{ id: `${p}boss ${id} lutar`, texto: `⚔️ Enfrentar (${ENERGIA_BOSS}⚡)` }, { id: `${p}boss ${id} auto`, texto: '🤖 Automático' }, { id: `${p}boss`, texto: '👹 Outros bosses' }]
        : [{ id: `${p}boss`, texto: '👹 Outros bosses' }]
    return ctx.responderComBotoes(liberado ? texto : `${texto}\n\n🔒 Libera com ${requisito(b)} (você: nível ${h.nivel}${h.renascimentos ? ` ★${h.renascimentos}` : ''}).`, botoes, { imagem: await cartaoDoBoss(h, id) })
}

async function lutar(ctx, h, id, auto) {
    const p = p_(ctx)
    if (!bossLiberado(h, id)) return ficha(ctx, h, id)
    if (sessaoDe(ctx.usuarioId)) return ctx.responder('⚔️ Você já está numa luta! Termine ela primeiro.')
    const s = statsDe(h)
    if (h.hp < s.hpMax * 0.5) return ctx.responderComBotoes(`🩹 Boss não é brincadeira: chegue com pelo menos metade da vida (${h.hp}/${s.hpMax}).`, [{ id: `${p}curar`, texto: '🩹 Curar' }])
    if (!gastarEnergia(h, ENERGIA_BOSS)) return ctx.responderComBotoes(`⚡ O boss pede ${ENERGIA_BOSS} de energia e você tem ${h.energia}/${energiaMax(h)}.`, [{ id: `${p}energia`, texto: '⚡ Energia' }])
    guardar(h)
    const b = BOSSES[id]
    const dados = montarBoss(id)
    const eu = combatenteDoHeroi(h, { nome: ctx.nome, jid: ctx.m.key.participant || ctx.jid, usuarioId: ctx.usuarioId, pocoes: auto ? pocoesDaLuta(h) : estoquePocoes(ctx.usuarioId) })
    eu.auto = auto
    const bat = novaBatalha(eu, combatenteInimigo(dados), { primeiro: 0 })
    const nivelAntes = h.nivel
    await iniciarLuta({
        bat, jid: ctx.jid, enviar: ctx.enviar, enviarComBotoes: ctx.enviarComBotoes,
        titulo: `${b.emoji} *BOSS: ${b.nome}* (nível ${b.nivel})`, introducao: `_${b.texto}_`,
        async aoTerminar(sessao) {
            const heroi = carregarHeroi(ctx.usuarioId)
            const venceu = sessao.bat.fim.vencedor === 0
            heroi.hp = Math.max(1, sessao.bat.lados[0].hp)
            if (!venceu) {
                heroi.derrotas++
                guardar(heroi)
                return { texto: `💀 *${b.nome}* venceu desta vez. Melhore a build (*${p}build*), leve poções e volte.` }
            }
            const r = premiarVitoria(heroi, id)
            this.premio = r
            this.heroi = heroi
            const melhor = [...r.itens].sort((a, c) => ordemRaridade(c.raridade) - ordemRaridade(a.raridade))[0]
            const especial = ordemRaridade(melhor.raridade) >= ordemRaridade('mitico')
            return {
                texto: [
                    `🏆 *${b.nome.toUpperCase()} DERROTADO!*`,
                    ...(especial ? ['', `${EMOJI_RARIDADE[melhor.raridade]}${EMOJI_RARIDADE[melhor.raridade]} *DROP ${NOME_RARIDADE[melhor.raridade].toUpperCase()}!* ${EMOJI_RARIDADE[melhor.raridade]}${EMOJI_RARIDADE[melhor.raridade]}`] : []),
                    ...(r.primeiroSecreto ? [`🌈 *É O PRIMEIRO SECRETO DO REINO!* A raridade Secreta agora aparece nas tabelas.`] : []),
                    '', ...r.itens.map((f) => `🎁 ${nomeCompleto(f)} · ${f.qualidade}%${f.garantido ? ' _(garantido)_' : ''}\n   ${resumoDoItem(f)}`),
                    `✨ +${r.poeira} Poeira Rúnica · +${r.xp} XP · +${formatarMoedas(r.moedas)}`,
                    ...(r.subiu ? [`🆙 Nível *${heroi.nivel}*!`] : []),
                    `🛡️ Lendário garantido em no máximo ${r.pity.faltam} vitórias`
                ].join('\n')
            }
        },
        async depois() {
            if (!this.premio) return
            const melhor = [...this.premio.itens].sort((a, c) => ordemRaridade(c.raridade) - ordemRaridade(a.raridade))[0]
            const imagem = await cartaoItemUnico({ ...melhor, etiqueta: 'DROP!' })
            // Mítico ou Secreto: anúncio pro grupo, com o cartão
            if (ordemRaridade(melhor.raridade) >= ordemRaridade('mitico')) {
                await ctx.responder(`📣📣 *ATENÇÃO, REINO!* 📣📣\n\n${EMOJI_RARIDADE[melhor.raridade]} *${ctx.nome}* derrotou ${b.emoji} *${b.nome}* e tirou *${nomeCompleto(melhor)}* (${NOME_RARIDADE[melhor.raridade]}, qualidade ${melhor.qualidade}%)!${this.premio.primeiroSecreto ? '\n🌈 É o *primeiro item Secreto* que alguém achou!' : ''}`)
            }
            await ctx.responderComBotoes(`🎁 ${nomeCompleto(melhor)}`, [
                { id: `${p}equipar ${melhor.codigo}`, texto: '✅ Equipar' }, { id: `${p}build comparar ${melhor.codigo}`, texto: '📊 Comparar' },
                { id: `${p}boss ${id} lutar`, texto: '⚔️ Lutar de novo' }, { id: `${p}arsenal`, texto: '🗃️ Arsenal' }
            ], { imagem })
            if (this.heroi.nivel > nivelAntes) await ctx.progredir?.('nivel', 0)
        }
    })
}

export default {
    nome: 'boss',
    cooldown: 3,
    apelidos: ['bosses', 'chefao', 'chefão', 'raid'],
    descricao: 'Bosses do mundo: luta por turnos, cada um com a sua tabela de drop (Comum a Secreto) e os seus sets',
    uso: 'boss [nome] [lutar|auto]',
    async executar(ctx) {
        const p = p_(ctx)
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${p}rpg*.`, [{ id: `${p}rpg`, texto: '🐉 Criar herói' }])
        const id = acharBoss(ctx.args[0])
        const acao = ctx.args[1]?.toLowerCase()
        if (id && (acao === 'lutar' || acao === 'jogar')) return lutar(ctx, h, id, false)
        if (id && acao === 'auto') return lutar(ctx, h, id, true)
        if (id) return ficha(ctx, h, id)
        // lista
        const lista = listaDeBosses(h)
        const rec = bossRecomendado(h)
        const texto = [
            '👹 *BOSSES DO REINO*', '_Cada boss solta peças dos seus sets. A loja não chega perto disso._', '',
            ...lista.map((b) => `${b.liberado ? b.emoji : '🔒'} *${b.nome}* · nível ${b.nivel}${b.liberado ? '' : ` (libera com ${requisito(b)})`}\n   Sets: ${setsDoBoss(b.id).map((s) => s.nome).join(', ')}`),
            '', `Ver a tabela de drop: *${p}boss nome*`
        ].join('\n')
        return ctx.responderComBotoes(texto, [...lista.filter((b) => b.liberado).slice(-6).map((b) => ({ id: `${p}boss ${b.id}`, texto: `${b.emoji} ${b.nome}` })), { id: `${p}arsenal`, texto: '🗃️ Arsenal' }, { id: `${p}rpg`, texto: '↩️ Voltar' }], { imagem: await cartaoDoBoss(h, rec.id) })
    }
}
