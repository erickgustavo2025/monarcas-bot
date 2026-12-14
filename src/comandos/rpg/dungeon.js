import { carregarHeroi, statsDe, monstroPara, lutar, pocoesDaLuta, gastarPocoes, somarPocoes, guardar, chefe, gastarEnergia, recompensar, ESSENCIA, NIVEL_ESSENCIA } from '../../rpg.js'
import { darItem } from '../../banco.js'
import { formatarMoedas } from '../../util.js'

export default {
    nome: 'dungeon',
    cooldown: 3, // segundos: evita tocar nos botões várias vezes seguidas
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['masmorra', 'torre'],
    descricao: 'Masmorra: 4 monstros seguidos e um chefe no fim (sem descanso!). Recompensa em dobro. Gasta 3 de energia e exige HP acima de 60%',
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpg*.`, [{ id: `${ctx.config.prefixo}rpg`, texto: '🐉 Criar herói' }])
        const s = statsDe(h)
        if (h.nivel < 3) return ctx.responder('🏰 A masmorra exige herói de nível 3 ou mais. Treine com *!batalhar*.')
        if (h.hp < s.hpMax * 0.6) return ctx.responder(`🩹 Cure-se antes! Precisa de pelo menos 60% do HP (${h.hp}/${s.hpMax}).`)

        if (!gastarEnergia(h, 3)) return ctx.responder(`⚡ A masmorra gasta 3 de energia (você tem ${h.energia}). Veja *${ctx.config.prefixo}energia*.`)
        // Os 4 primeiros um pouco abaixo do herói (a masmorra é seguida, sem descanso); a Hidra no fim
        const inimigos = [monstroPara(h.nivel - 3), monstroPara(h.nivel - 3), monstroPara(h.nivel - 3), monstroPara(h.nivel - 2), chefe(h.nivel)]
        const linhas = []; let xp = 0; let moedas = 0; let chegou = 0
        // até 3 poções na masmorra toda (sem descanso entre as lutas)
        const estoque = pocoesDaLuta(h); let bebidas = 0
        for (const m of inimigos) {
            const r = lutar(h, m, { pocoes: estoque, limite: 3 - bebidas })
            for (const [id, n] of Object.entries(r.pocoesUsadas)) estoque[id] -= n
            bebidas += somarPocoes(r.pocoesUsadas)
            gastarPocoes(ctx.usuarioId, r.pocoesUsadas)
            if (!r.venceu) { linhas.push(`${m.nome}: 💀 derrota`); break }
            chegou++; xp += m.xp * 2; moedas += m.moedas * 2
            linhas.push(`${m.nome}: ✅ (❤️ ${Math.max(0, h.hp)})`)
        }
        const zerou = chegou === inimigos.length
        let subiu = 0
        if (chegou > 0) { const g = recompensar(h, { xp, moedas: Math.round(moedas / 2), xpClan: 5 * chegou }); subiu = g.subiu; xp = g.xp; moedas = g.moedas; h.vitorias++ } else h.derrotas++
        if (!zerou) { h.hp = Math.max(1, h.hp); h.derrotas += chegou > 0 ? 1 : 0 }
        // quem zera do nível 20 em diante leva 1 ou 2 Essências Sombrias (refino)
        const essencias = zerou && h.nivel >= NIVEL_ESSENCIA ? 1 + (Math.random() < 0.5 ? 1 : 0) : 0
        if (essencias) darItem(ctx.usuarioId, ESSENCIA, essencias)
        guardar(h)
        const p = ctx.config.prefixo
        await ctx.responderComBotoes(`🏰 *MASMORRA*\n\n${linhas.join('\n')}\n\n${zerou ? '👑 *Você zerou a masmorra!*' : `😵 Você caiu no monstro ${chegou + 1}.`}\n+${xp} XP · +${formatarMoedas(moedas)}${essencias ? `\n🌑 +${essencias} Essência${essencias > 1 ? 's' : ''} Sombria${essencias > 1 ? 's' : ''}` : ''}${bebidas ? `\n🧪 Bebeu ${bebidas} ${bebidas === 1 ? 'poção' : 'poções'}` : ''}${subiu ? `\n🆙 Nível ${h.nivel}!` : ''}\n❤️ HP: ${Math.max(1, h.hp)}/${statsDe(h).hpMax}`,
            [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}energia`, texto: '⚡ Energia' }, { id: `${p}rpgperfil`, texto: '🧙 Meu herói' }])
    }
}
