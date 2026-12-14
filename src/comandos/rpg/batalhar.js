import { carregarHeroi, statsDe, monstroPara, monstroDaDificuldade, DIFICULDADES, lutar, pocoesDaLuta, gastarPocoes, somarPocoes, guardar, chefe, gastarEnergia, recompensar, tempoProximaEnergia } from '../../rpg.js'
import { cartaoMonstro } from '../../cartoes.js'
import { mudarMoedas, buscarUsuario } from '../../banco.js'
import { formatarMoedas, formatarTempo } from '../../util.js'

const NOMES_DIF = { facil: ['FÁCIL', '#1e8449', '🟢 Fácil'], normal: ['NORMAL', '#b9770e', '🟡 Normal'], dificil: ['DIFÍCIL', '#922b21', '🔴 Difícil'] }
const ACHAR_DIF = { facil: 'facil', fácil: 'facil', normal: 'normal', dificil: 'dificil', difícil: 'dificil' }

// Sem dificuldade: mostra os 3 monstros num carrossel pra escolher
async function escolherMonstro(ctx, h) {
    const p = ctx.config.prefixo
    const cartoes = await Promise.all(Object.keys(DIFICULDADES).map(async (dif) => {
        const m = monstroDaDificuldade(h.nivel, dif)
        const [etiqueta, cor, rotulo] = NOMES_DIF[dif]
        return {
            imagem: await cartaoMonstro({ emoji: m.emoji, nome: m.nome, nivel: m.nivel, hp: m.hp, hpMax: m.hp, recompensa: `+${m.xp} XP · até +${m.moedas} moedas`, etiqueta, cor }),
            titulo: `${rotulo}: ${m.nome}`,
            texto: `❤️ ${m.hp} · ⚔️ ${m.atk} · 🛡️ ${m.def}\n+${m.xp} XP`,
            botoes: [{ id: `${p}batalhar ${dif}`, texto: '⚔️ Lutar' }]
        }
    }))
    const reserva = `⚔️ *Escolha o monstro:*\n\n${Object.keys(DIFICULDADES).map((d) => { const m = monstroDaDificuldade(h.nivel, d); return `${NOMES_DIF[d][2]}: *${m.nome}* (❤️ ${m.hp} ⚔️ ${m.atk})\n   *${p}batalhar ${d}*` }).join('\n')}`
    return ctx.responderComCarrossel(`⚔️ *Escolha o monstro* (gasta 1 de energia)\nQuanto mais difícil, mais XP. Arraste e toque em *Lutar*.`, cartoes, { reserva })
}

export function relatorio(ctx, h, monstro, r, subiu, moedas, xp) {
    const s = statsDe(h)
    const bebeu = somarPocoes(r.pocoesUsadas)
    const topo = `*${monstro.nome}* (❤️ ${monstro.hp} ⚔️ ${monstro.atk})  —  ${r.rodadas} rodadas${bebeu ? `\n🧪 Bebeu ${bebeu} poção no meio da luta` : ''}`
    if (r.venceu) {
        return `⚔️ *BATALHA*\n\n${topo}\n\n🏆 *Vitória!* +${xp} XP · +${formatarMoedas(moedas)}${subiu ? `\n🆙 *Subiu para o nível ${h.nivel}!*` : ''}\n❤️ HP: ${h.hp}/${s.hpMax}`
    }
    return `⚔️ *BATALHA*\n\n${topo}\n\n💀 *Derrota...* Você desmaiou e perdeu ${formatarMoedas(moedas)}.\n❤️ HP: ${h.hp}/${s.hpMax} _(descanse ou use ${ctx.config.prefixo}curar)_`
}

export default {
    nome: 'batalhar',
    cooldown: 3, // segundos: evita tocar nos botões várias vezes seguidas
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['lutar', 'cacar', 'hunt'],
    descricao: 'Luta rápida (automática) contra um monstro do seu nível. Sem nada, mostra 3 monstros (fácil, normal, difícil) pra escolher; "rapido" luta contra um qualquer. Gasta 1 de energia; ganha XP e moedas; se perder, desmaia',
    uso: 'batalhar [facil|normal|dificil|rapido]',
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responderComBotoes(`🐉 Crie seu herói primeiro: *${ctx.config.prefixo}rpg*.`, [{ id: `${ctx.config.prefixo}rpg`, texto: '🐉 Criar herói' }])
        const s = statsDe(h)
        if (h.hp < s.hpMax * 0.25) return ctx.responder(`🩹 Você está muito ferido (${h.hp}/${s.hpMax} HP). Use *${ctx.config.prefixo}curar* ou espere regenerar.`)

        if (h.energia < 1) return ctx.responder(`⚡ Sem energia! +1 em ${formatarTempo(tempoProximaEnergia(h))}. Veja *${ctx.config.prefixo}energia*.`)
        const pedido = ctx.args[0]?.toLowerCase()
        const dif = ACHAR_DIF[pedido]
        if (!dif && !['rapido', 'rápido'].includes(pedido)) return escolherMonstro(ctx, h)
        if (!gastarEnergia(h, 1)) return ctx.responder(`⚡ Sem energia! +1 em ${formatarTempo(tempoProximaEnergia(h))}. Veja *${ctx.config.prefixo}energia*.`)
        const monstro = dif ? monstroDaDificuldade(h.nivel, dif) : monstroPara(h.nivel)
        const r = lutar(h, monstro, { pocoes: pocoesDaLuta(h), limite: 1 })
        gastarPocoes(ctx.usuarioId, r.pocoesUsadas)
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
            ? [{ id: `${p}batalhar ${dif ?? 'rapido'}`, texto: '⚔️ Lutar de novo' }, { id: `${p}batalhar`, texto: '👹 Outro monstro' }, { id: `${p}rpgperfil`, texto: '🧙 Meu herói' }]
            : [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}energia`, texto: '⚡ Energia' }])
        if (r.venceu) await ctx.progredir('batalha')
    }
}
export { chefe }
