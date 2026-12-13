import { carregarHeroi, statsDe, monstroPara, lutar, guardar, chefe, gastarEnergia, recompensar, tempoProximaEnergia } from '../../rpg.js'
import { mudarMoedas, buscarUsuario } from '../../banco.js'
import { formatarMoedas, formatarTempo } from '../../util.js'

export function relatorio(ctx, h, monstro, r, subiu, moedas, xp) {
    const s = statsDe(h)
    const topo = `${monstro.emoji} *${monstro.nome}* (❤️ ${monstro.hp} ⚔️ ${monstro.atk})  —  ${r.rodadas} rodadas`
    if (r.venceu) {
        return `⚔️ *BATALHA*\n\n${topo}\n\n🏆 *Vitória!* +${xp} XP · +${formatarMoedas(moedas)}${subiu ? `\n🆙 *Subiu para o nível ${h.nivel}!*` : ''}\n❤️ HP: ${h.hp}/${s.hpMax}`
    }
    return `⚔️ *BATALHA*\n\n${topo}\n\n💀 *Derrota...* Você desmaiou e perdeu ${formatarMoedas(moedas)}.\n❤️ HP: ${h.hp}/${s.hpMax} _(descanse ou use ${ctx.config.prefixo}curar)_`
}

export default {
    nome: 'batalhar',
    apelidos: ['lutar', 'cacar', 'hunt'],
    descricao: 'Luta rápida (automática) contra um monstro do seu nível. Gasta 1 de energia; ganha XP e moedas; se perder, desmaia',
    cooldown: 1,
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpgcriar*.`, [{ id: `${ctx.config.prefixo}rpgcriar`, texto: '🐉 Criar herói' }])
        const s = statsDe(h)
        if (h.hp < s.hpMax * 0.25) return ctx.responder(`🩹 Você está muito ferido (${h.hp}/${s.hpMax} HP). Use *${ctx.config.prefixo}curar* ou espere regenerar.`)

        if (!gastarEnergia(h, 1)) return ctx.responder(`⚡ Sem energia! +1 em ${formatarTempo(tempoProximaEnergia(h))}. Veja *${ctx.config.prefixo}energia*.`)
        const monstro = monstroPara(h.nivel)
        const r = lutar(h, monstro)
        let moedas = 0; let subiu = 0; let xp = monstro.xp
        if (r.venceu) {
            h.vitorias++
            const g = recompensar(h, { xp: monstro.xp, moedas: Math.round(monstro.moedas / 2), xpClan: 5 })
            moedas = g.moedas; subiu = g.subiu; xp = g.xp
        } else {
            h.derrotas++; h.hp = 1
            moedas = Math.min(buscarUsuario(ctx.usuarioId)?.moedas ?? 0, Math.max(20, h.nivel * 15))
            mudarMoedas(ctx.usuarioId, -moedas)
        }
        guardar(h)
        const p = ctx.config.prefixo
        await ctx.responderComBotoes(relatorio(ctx, h, monstro, r, subiu, moedas, xp), r.venceu
            ? [{ id: `${p}batalhar`, texto: '⚔️ Batalhar de novo' }, { id: `${p}rpgperfil`, texto: '🧙 Meu herói' }]
            : [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}energia`, texto: '⚡ Energia' }])
        if (r.venceu) await ctx.progredir('batalha')
    }
}
export { chefe }
