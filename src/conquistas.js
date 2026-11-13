// Conquistas: checadas depois de cada comando. Cada uma dá moedas uma única vez.
import { buscarUsuario, buscarHeroi, clanDe, casalDe, conquistasDe, darConquista, mudarMoedas, quantidadeDoItem } from './banco.js'
import { ACESSORIOS } from './rpg.js'

const LENDARIOS = Object.entries(ACESSORIOS).filter(([, a]) => a.raridade === 'lendario').map(([id]) => id)

// [id, emoji, nome, como conseguir, recompensa, condição(dados)]
export const CONQUISTAS = [
    ['heroi', '🐣', 'Aventureiro', 'Crie seu herói', 200, (d) => !!d.h],
    ['nivel10', '⭐', 'Veterano', 'Herói nível 10', 1000, (d) => d.h?.nivel >= 10],
    ['nivel25', '🌟', 'Lenda Viva', 'Herói nível 25', 4000, (d) => d.h?.nivel >= 25],
    ['cap1', '📖', 'Primeiro Fragmento', 'Termine o capítulo 1 da história', 500, (d) => d.h && (d.h.capitulo > 1 || d.h.ciclo > 0)],
    ['zerou', '👑', 'Salvador do Reino', 'Zere o modo história', 5000, (d) => d.h?.ciclo >= 1],
    ['ciclo2', '🔥', 'Incansável', 'Zere o Novo Jogo+', 10000, (d) => d.h?.ciclo >= 2],
    ['pvp1', '🤺', 'Primeiro Sangue', 'Vença 1 PvP', 300, (d) => d.h?.pvp_v >= 1],
    ['pvp25', '🏆', 'Gladiador', 'Vença 25 PvPs', 3000, (d) => d.h?.pvp_v >= 25],
    ['elite', '💠', 'Elite', 'Chegue a 1300 de rating no PvP', 2500, (d) => d.h?.rating >= 1300],
    ['rico', '💰', 'Rico', 'Tenha 10 mil moedas (carteira + banco)', 500, (d) => d.u.moedas + d.u.banco >= 10_000],
    ['milionario', '💎', 'Milionário', 'Tenha 1 milhão de moedas', 20_000, (d) => d.u.moedas + d.u.banco >= 1_000_000],
    ['clan', '🛡️', 'Irmandade', 'Entre em um clã', 300, (d) => !!d.clan],
    ['casado', '💍', 'Felizes Para Sempre', 'Case com alguém', 300, (d) => !!d.casal],
    ['fiel', '📅', 'Fiel', 'Pegue o daily 7 dias seguidos', 1500, (d) => d.u.sequencia >= 7],
    ['lendario', '🟡', 'Tesouro Lendário', 'Consiga um acessório lendário', 2000, (d) => d.lendario]
]

// Retorna as mensagens das conquistas novas (e já paga as recompensas)
export function checarConquistas(usuario) {
    const u = buscarUsuario(usuario)
    if (!u) return []
    const ja = new Set(conquistasDe(usuario).map((c) => c.id))
    if (ja.size === CONQUISTAS.length) return []
    const h = buscarHeroi(usuario)
    const d = {
        u, h, clan: clanDe(usuario), casal: casalDe(usuario),
        lendario: LENDARIOS.includes(h?.acessorio) || LENDARIOS.some((id) => quantidadeDoItem(usuario, id) > 0)
    }
    const msgs = []
    for (const [id, emoji, nome, , recompensa, cond] of CONQUISTAS) {
        if (ja.has(id) || !cond(d)) continue
        if (!darConquista(usuario, id)) continue
        mudarMoedas(usuario, recompensa)
        msgs.push(`🏆 *Conquista desbloqueada:* ${emoji} *${nome}*  +${recompensa.toLocaleString('pt-BR')} 🪙`)
    }
    return msgs
}
