import { carregarHeroi, statsDe, monstroPara, lutar, ganharXpHeroi, guardar, chefe } from '../../rpg.js'
import { mudarMoedas, buscarUsuario } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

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
    descricao: 'Luta contra um monstro do seu nível. Ganha XP e moedas; se perder, desmaia',
    cooldown: 45,
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpgcriar*.`)
        const s = statsDe(h)
        if (h.hp < s.hpMax * 0.25) return ctx.responder(`🩹 Você está muito ferido (${h.hp}/${s.hpMax} HP). Use *${ctx.config.prefixo}curar* ou espere regenerar.`)

        const monstro = monstroPara(h.nivel)
        const r = lutar(h, monstro)
        let moedas = 0; let subiu = 0
        if (r.venceu) {
            h.vitorias++; moedas = monstro.moedas; subiu = ganharXpHeroi(h, monstro.xp)
            mudarMoedas(ctx.usuarioId, moedas)
        } else {
            h.derrotas++; h.hp = 1
            moedas = Math.min(buscarUsuario(ctx.usuarioId)?.moedas ?? 0, Math.max(20, h.nivel * 15))
            mudarMoedas(ctx.usuarioId, -moedas)
        }
        guardar(h)
        await ctx.responder(relatorio(ctx, h, monstro, r, subiu, moedas, monstro.xp))
    }
}
export { chefe }
