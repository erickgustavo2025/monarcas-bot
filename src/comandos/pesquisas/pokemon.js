import { buscarJson, buscarBuffer } from '../../http.js'

const NOMES_STATS = { hp: '❤️ HP', attack: '⚔️ Ataque', defense: '🛡️ Defesa', 'special-attack': '🔮 Atq. Esp.', 'special-defense': '✨ Def. Esp.', speed: '💨 Veloc.' }

export default {
    nome: 'pokemon',
    apelidos: ['pokedex', 'pkm'],
    descricao: 'Mostra a ficha de um Pokémon (nome ou número). Sem nome, sorteia um',
    uso: 'pokemon pikachu',
    cooldown: 8,
    async executar(ctx) {
        const busca = ctx.args[0]?.toLowerCase().replace(/[^a-z0-9-]/g, '') || String(1 + Math.floor(Math.random() * 1025))
        let p
        try { p = await buscarJson(`https://pokeapi.co/api/v2/pokemon/${busca}`) } catch (e) { return ctx.responder(e.status === 404 ? '🔴 Não achei esse Pokémon.' : '🔴 Não consegui consultar agora.') }
        const legenda = [`🔴 *#${p.id} ${p.name[0].toUpperCase() + p.name.slice(1)}*`, `🏷️ Tipo: ${p.types.map((t) => t.type.name).join(' / ')}`, `📏 ${p.height / 10} m · ⚖️ ${p.weight / 10} kg`, '', ...p.stats.map((s) => `${NOMES_STATS[s.stat.name] ?? s.stat.name}: ${s.base_stat}`)].join('\n')
        const arte = p.sprites?.other?.['official-artwork']?.front_default ?? p.sprites?.front_default
        if (!arte) return ctx.responder(legenda)
        try {
            const { buffer } = await buscarBuffer(arte)
            await ctx.responder({ image: buffer, caption: legenda })
        } catch { await ctx.responder(legenda) }
    }
}
