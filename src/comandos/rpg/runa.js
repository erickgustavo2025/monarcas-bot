import { carregarHeroi } from '../../rpg.js'
import { runasDoHeroi, runaDoHeroi, encaixar, tirarRuna, desmontarRuna, alternarTravaRuna, runasEquipadas, POEIRA_DA_RUNA } from '../../arsenal.js'
import { nomeDaRuna } from '../../runas.js'
import { cartaoRuna } from '../../cartoesrpg.js'

export default {
    nome: 'runa',
    cooldown: 2,
    apelidos: ['runas', 'minhasrunas'],
    descricao: 'Suas runas: ver, encaixar na arma equipada, tirar, travar ou desmontar (vira poeira). A arma tem 1 encaixe (Mítica e Secreta: 2)',
    uso: 'runa [#código] [encaixar|tirar|travar|desmontar]',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${p}rpg*.`, [{ id: `${p}rpg`, texto: '🐉 Criar herói' }])
        const f = runaDoHeroi(h, ctx.args[0])
        const acao = ctx.args[1]?.toLowerCase()
        if (ctx.args[0] && !f) return ctx.responderComBotoes(`❔ Não achei essa runa. Os códigos de runa começam com R (tipo *#R1A*).`, [{ id: `${p}runa`, texto: '💠 Minhas runas' }])

        if (f && acao === 'encaixar') {
            const r = encaixar(h, f)
            if (r.erro === 'sem_arma') return ctx.responder('🗡️ Equipe uma arma primeiro.')
            if (r.erro === 'ja') return ctx.responder('💠 Essa runa já está na sua arma.')
            if (r.erro === 'cheia') {
                const eq = runasEquipadas(h)
                return ctx.responderComBotoes(`💠 A arma tem ${r.encaixes} encaixe${r.encaixes > 1 ? 's' : ''} e está cheia. Tire uma runa antes:`, eq.runas.map((x) => ({ id: `${p}runa ${x.codigo} tirar`, texto: `↩️ Tirar ${x.emoji} ${x.nome.replace('Runa ', '')}` })))
            }
            return ctx.responderComBotoes(`💠 ${nomeDaRuna(f)} encaixada na *${r.arma.nome}*!\n_${f.texto}_`, [{ id: `${p}build`, texto: '📊 Ver a build' }, { id: `${p}runa`, texto: '💠 Minhas runas' }])
        }
        if (f && acao === 'tirar') {
            const r = tirarRuna(h, f)
            if (r.erro) return ctx.responder('💠 Essa runa não está encaixada.')
            return ctx.responderComBotoes(`↩️ ${nomeDaRuna(f)} voltou pras suas runas.`, [{ id: `${p}runa`, texto: '💠 Minhas runas' }])
        }
        if (f && acao === 'travar') {
            const travada = alternarTravaRuna(f)
            return ctx.responder(`${travada ? '🔒' : '🔓'} ${nomeDaRuna(f)} ${travada ? 'travada' : 'destravada'}.`)
        }
        if (f && acao === 'desmontar') {
            if (!ctx.args.map((a) => a.toLowerCase()).includes('confirmar')) {
                return ctx.responderComBotoes(`✨ Desmontar ${nomeDaRuna(f)}? Vira *${POEIRA_DA_RUNA[f.raridade]}* de poeira.`, [{ id: `${p}runa ${f.codigo} desmontar confirmar`, texto: '✅ Confirmar' }, { id: `${p}runa`, texto: '↩️ Voltar' }])
            }
            const r = desmontarRuna(h, f)
            if (r.erro === 'encaixada') return ctx.responder('💠 Tire da arma antes de desmontar.')
            if (r.erro === 'travado') return ctx.responder('🔒 Essa runa está travada.')
            return ctx.responder(`✨ Virou *${r.poeira}* de Poeira Rúnica.`)
        }
        if (f) {
            const eq = runasEquipadas(h)
            const naArma = eq.runas.some((x) => x.id === f.id)
            const imagem = await cartaoRuna({ ...f, arma: naArma ? eq.arma?.nome : f.arma ? 'outra arma' : null })
            return ctx.responderComBotoes([
                `${nomeDaRuna(f)} · qualidade ${f.qualidade}%`, `_${f.texto}_`, `💡 Rende mais com: *${f.rende}*`,
                naArma ? `💠 Encaixada na ${eq.arma.nome}` : f.arma ? '💠 Encaixada em outra arma (não a equipada)' : '💠 Solta'
            ].join('\n'), [
                f.arma ? { id: `${p}runa ${f.codigo} tirar`, texto: '↩️ Tirar' } : { id: `${p}runa ${f.codigo} encaixar`, texto: '💠 Encaixar' },
                { id: `${p}runa ${f.codigo} travar`, texto: f.travado ? '🔓 Destravar' : '🔒 Travar' },
                ...(f.arma ? [] : [{ id: `${p}runa ${f.codigo} desmontar`, texto: '✨ Desmontar' }]),
                { id: `${p}runa`, texto: '💠 Minhas runas' }
            ], { imagem })
        }
        // lista
        const todas = runasDoHeroi(h)
        const eq = runasEquipadas(h)
        if (!todas.length) {
            return ctx.responderComBotoes(`💠 Você ainda não tem runas. Forje na *${p}forja* com Poeira Rúnica (dos bosses e de desmontar itens).`, [{ id: `${p}forja`, texto: '🔮 Forja' }, { id: `${p}boss`, texto: '👹 Bosses' }])
        }
        const texto = [
            '💠 *SUAS RUNAS*', '',
            `🗡️ ${eq.arma ? `*${eq.arma.nome}*: ${eq.runas.length}/${eq.encaixes} encaixe${eq.encaixes > 1 ? 's' : ''}` : 'Sem arma equipada'}`,
            ...eq.runas.map((x) => `   💠 ${nomeDaRuna(x)} · ${x.qualidade}%`),
            '', '*Guardadas:*',
            ...todas.filter((x) => !eq.runas.some((y) => y.id === x.id)).slice(0, 25).map((x) => `${nomeDaRuna(x)} · ${x.qualidade}%${x.arma ? ' (em outra arma)' : ''}${x.travado ? ' 🔒' : ''}`),
            '', `Ver uma: *${p}runa #código* · Forjar: *${p}forja*`
        ].join('\n')
        const soltas = todas.filter((x) => !x.arma).slice(0, 3)
        await ctx.responderComBotoes(texto, [
            ...soltas.map((x) => ({ id: `${p}runa ${x.codigo}`, texto: `${x.emoji} ${x.nome.replace('Runa ', '')} ${x.codigo}` })),
            { id: `${p}forja`, texto: '🔮 Forja' }, { id: `${p}build`, texto: '📊 Build' }
        ])
    }
}
