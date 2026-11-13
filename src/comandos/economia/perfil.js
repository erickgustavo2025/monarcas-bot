import { obterUsuario, buscarUsuario, garantirUsuario, posicaoNoRank, nivelDoXp, xpDoNivel, buscarHeroi, clanDe, casalDe, conquistasDe } from '../../banco.js'
import { CLASSES, nivelDoClan } from '../../rpg.js'
import { CONQUISTAS } from '../../conquistas.js'
import { formatarMoedas } from '../../util.js'

const barra = (parte, total) => {
    const cheio = Math.max(0, Math.min(10, Math.round((parte / total) * 10)))
    return '█'.repeat(cheio) + '░'.repeat(10 - cheio)
}

export default {
    nome: 'perfil',
    apelidos: ['profile', 'xp', 'eu', 'p'],
    descricao: 'Seu perfil completo: nível, moedas, herói, PvP, clã, casamento e conquistas. Marque alguém pra ver o perfil dele',
    uso: 'perfil [@pessoa]',
    cooldown: 4,
    async executar(ctx) {
        const [alvo] = ctx.ehGrupo ? await ctx.alvos() : []
        const id = alvo?.usuarioId ?? ctx.usuarioId
        const u = alvo ? (buscarUsuario(id) ?? garantirUsuario(id)) : obterUsuario(ctx.usuarioId, ctx.nome)
        const nivel = nivelDoXp(u.xp)
        const base = xpDoNivel(nivel); const proximo = xpDoNivel(nivel + 1)
        const h = buscarHeroi(id); const clan = clanDe(id); const casal = casalDe(id)
        const conquistas = conquistasDe(id)
        const ultima = CONQUISTAS.find((c) => c[0] === conquistas.at(-1)?.id)
        const mencoes = [alvo?.jid, casal?.parceiro].filter(Boolean)

        await ctx.responder({
            text: [
                `╭━━━〔 🪪 *PERFIL* 〕━━━⬣`,
                `┃ 👤 *${u.nome}*${clan ? ` [${clan.tag}]` : ''}${ultima ? `  ${ultima[1]} _${ultima[2]}_` : ''}`,
                ...(u.bio ? [`┃ 💭 _${u.bio}_`] : []),
                '┃',
                `┃ ⭐ Nível *${nivel}*  ${barra(u.xp - base, proximo - base)} ${u.xp - base}/${proximo - base}`,
                `┃ 👛 ${formatarMoedas(u.moedas)} · 🏦 ${formatarMoedas(u.banco)}`,
                `┃ 🏆 ${posicaoNoRank(u.moedas)}º mais rico · 📅 daily há ${u.sequencia} ${u.sequencia === 1 ? 'dia' : 'dias'} seguidos`,
                '┃',
                h ? `┃ ${CLASSES[h.classe].emoji} Herói ${h.classe} nv *${h.nivel}* · 📖 cap. ${h.capitulo}${h.ciclo ? ` NG+${h.ciclo}` : ''}` : '┃ 🐉 Sem herói (!rpgcriar)',
                ...(h ? [`┃ 🤺 PvP *${h.rating}* (${h.pvp_v}V/${h.pvp_d}D)`] : []),
                clan ? `┃ 🛡️ Clã *${clan.nome}* nv ${nivelDoClan(clan.xp)}${clan.dono === id ? ' 👑' : ''}` : '┃ 🛡️ Sem clã',
                casal ? `┃ 💍 Casado(a) com ${ctx.textoMencao(casal.parceiro)}` : '┃ 💔 Solteiro(a)',
                `┃ 🏅 Conquistas: ${conquistas.length}/${CONQUISTAS.length}`,
                '╰━━━━━━━━━━━━━━━━⬣'
            ].join('\n'),
            mentions: mencoes
        })
    }
}
