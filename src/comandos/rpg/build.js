import { carregarHeroi, statsDe } from '../../rpg.js'
import { analisarBuild } from '../../build.js'
import { bossRecomendado, acharBoss } from '../../bosses.js'
import { itemDoHeroi, comItem, nomeCompleto, resumoDoItem } from '../../arsenal.js'
import { BOSSES, SETS } from '../../loot.js'
import { cartaoBuild } from '../../cartoesrpg.js'
import { CORES_CLASSE } from '../../cartoes.js'
import { fichaDaRuna, nomeDaRuna, textoDaRuna } from '../../runas.js'

const pct = (v) => `${Math.round((v ?? 0) * 100)}%`

function linhasDeStats(s) {
    return [
        ['❤️ Vida', s.hpMax], ['⚔️ Ataque', s.atk], ['🛡️ Defesa', s.def],
        ['🎯 Chance de crítico', pct(s.crit)], ['💥 Dano crítico', `+${pct(s.critDano)}`], ['🗡️ Perfuração', pct(s.perfuracao)],
        ['🩸 Roubo de vida', pct(s.roubo)], ['💨 Esquiva', pct(s.esquiva)], ['✨ Bônus de habilidade', `+${pct(s.habilidade)}`]
    ]
}

export default {
    nome: 'build',
    cooldown: 3,
    apelidos: ['minhabuild', 'atributos'],
    descricao: 'Mostra a sua build: todos os atributos, o dano médio contra um boss, e o que rende mais investir agora. "comparar #código" mostra o que muda com um item',
    uso: 'build [comparar #código] [boss]',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${p}rpg*.`, [{ id: `${p}rpg`, texto: '🐉 Criar herói' }])
        const args = ctx.args.map((a) => a.toLowerCase())
        const comparando = args[0] === 'comparar'
        const item = comparando ? itemDoHeroi(h, args[1]) : null
        if (comparando && !item) return ctx.responderComBotoes(`❔ Não achei esse item no seu arsenal. Veja os códigos em *${p}arsenal*.`, [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
        const bossId = acharBoss(args.find((a) => !a.startsWith('#') && a !== 'comparar')) ?? bossRecomendado(h).id
        const a = analisarBuild(h, bossId)
        const s = statsDe(h)
        const hab = a.c.habilidade
        let comparar = null
        const texto = [`📊 *SUA BUILD* (${h.classe}, nível ${h.nivel})`, '', ...linhasDeStats(s).map(([r, v]) => `${r}: *${v}*`)]
        if (s.runas?.length) texto.push('', ...s.runas.map((r) => `💠 ${nomeDaRuna(fichaDaRuna(r))}: _${textoDaRuna(r)}_`))
        if (s.sets.length) texto.push('', ...s.sets.map((x) => `🧩 ${SETS[x.set].nome} ${x.n}/4${x.n >= 4 ? ' ✅✅' : x.n >= 2 ? ' ✅' : ''}`))
        texto.push('', `👹 Contra *${BOSSES[bossId].nome}*:`, `⚔️ Ataque: ~*${a.normal}* de dano · ${hab.emoji} ${hab.nome}: ~*${a.habilidade}*`,
            `⏱️ ~${a.turnosPraVencer} ataques pra derrubar · ele precisa de ~${a.turnosPraCair} golpes pra te derrubar`)
        if (item) {
            const h2 = comItem(h, item)
            const s2 = statsDe(h2)
            const b = analisarBuild(h2, bossId)
            comparar = { nome: `Com ${item.codigo}`, antes: a.normal, depois: b.normal }
            const dif = linhasDeStats(s2).map(([r, v], i) => [r, linhasDeStats(s)[i][1], v]).filter(([, x, y]) => x !== y)
            texto.push('', `🔍 *Trocando por ${nomeCompleto(item)}* (${resumoDoItem(item)}):`,
                ...(dif.length ? dif.map(([r, x, y]) => `${r}: ${x} → *${y}*`) : ['_nada muda nos atributos_']),
                `⚔️ Dano médio: ${a.normal} → *${b.normal}* (${b.normal >= a.normal ? '+' : ''}${Math.round((b.normal / a.normal - 1) * 100)}%)`,
                `⏱️ Aguenta: ${a.turnosPraCair} → *${b.turnosPraCair}* golpes`)
        }
        texto.push('', '📈 *O que rende mais agora* (no ataque normal):', ...a.ganhos.map((g, i) => `${i === 0 ? '🥇' : '▫️'} ${g.nome}: +${(g.ganho * 100).toFixed(1)}%`),
            '_Muda com a sua build e a runa: muito crítico deixa o dano crítico valendo mais; boss com muita defesa valoriza a perfuração; cada runa puxa pra um lado._')
        const imagem = await cartaoBuild({
            heroi: { nome: ctx.nome, classe: h.classe }, cor: CORES_CLASSE[h.classe], boss: { nome: BOSSES[bossId].nome }, normal: a.normal, habilidade: a.habilidade, nomeHab: hab.nome,
            turnosPraVencer: a.turnosPraVencer, turnosPraCair: a.turnosPraCair, linhas: linhasDeStats(s).map(([r, v]) => [r.replace(/^\S+\s/, ''), String(v)]), ganhos: a.ganhos, comparar
        })
        const botoes = item
            ? [{ id: `${p}equipar ${item.codigo}`, texto: '✅ Equipar' }, { id: `${p}arsenal ${item.codigo}`, texto: '🔎 Ver item' }, { id: `${p}arsenal`, texto: '🗃️ Arsenal' }]
            : [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }, { id: `${p}boss`, texto: '👹 Bosses' }, { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }]
        return ctx.responderComBotoes(texto.join('\n'), botoes, { imagem })
    }
}
