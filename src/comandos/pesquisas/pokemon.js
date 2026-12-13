import { buscarJson, buscarBuffer } from '../../http.js'
import { botoesLigados } from '../../interativo.js'

const ULTIMO = 1025 // último Pokémon da Pokédex nacional

const NOMES_STATS = { hp: '❤️ HP', attack: '⚔️ Ataque', defense: '🛡️ Defesa', 'special-attack': '🔮 Atq. Esp.', 'special-defense': '✨ Def. Esp.', speed: '💨 Veloc.' }

const TIPOS = {
    normal: 'Normal', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', ice: 'Gelo', fighting: 'Lutador',
    poison: 'Venenoso', ground: 'Terra', flying: 'Voador', psychic: 'Psíquico', bug: 'Inseto', rock: 'Pedra', ghost: 'Fantasma',
    dragon: 'Dragão', dark: 'Sombrio', steel: 'Aço', fairy: 'Fada'
}

export default {
    nome: 'pokemon',
    apelidos: ['pokedex', 'pkm'],
    descricao: 'Mostra a ficha de um Pokémon (nome ou número). Sem nome, sorteia um. "shiny" no fim mostra a versão brilhante',
    uso: 'pokemon pikachu [shiny]',
    async executar(ctx) {
        const busca = ctx.args[0]?.toLowerCase().replace(/[^a-z0-9-]/g, '') || String(1 + Math.floor(Math.random() * 1025))
        let p
        try { p = await buscarJson(`https://pokeapi.co/api/v2/pokemon/${busca}`) } catch (e) { return ctx.responder(e.status === 404 ? '🔴 Não achei esse Pokémon.' : '🔴 Não consegui consultar agora.') }
        const legenda = [`🔴 *#${p.id} ${p.name[0].toUpperCase() + p.name.slice(1)}*`, `🏷️ Tipo: ${p.types.map((t) => TIPOS[t.type.name] ?? t.type.name).join(' / ')}`, `📏 ${p.height / 10} m · ⚖️ ${p.weight / 10} kg`, '', ...p.stats.map((s) => `${NOMES_STATS[s.stat.name] ?? s.stat.name}: ${s.base_stat}`)].join('\n')
        const shiny = ctx.args[1]?.toLowerCase() === 'shiny'
        const artes = p.sprites?.other?.['official-artwork'] ?? {}
        const arte = (shiny ? artes.front_shiny ?? p.sprites?.front_shiny : null) ?? artes.front_default ?? p.sprites?.front_default
        let buffer
        try { if (arte) ({ buffer } = await buscarBuffer(arte)) } catch { /* vai sem imagem */ }
        if (!buffer) return ctx.responder(legenda)
        if (!botoesLigados(ctx.jid)) return ctx.responder({ image: buffer, caption: legenda })
        // botões: anterior, próximo, versão shiny (ou normal) e um aleatório
        const px = ctx.config.prefixo
        const botoes = [
            ...(p.id > 1 && p.id <= ULTIMO ? [{ id: `${px}pokemon ${p.id - 1}`, texto: `⬅️ #${p.id - 1}` }] : []),
            ...(p.id < ULTIMO ? [{ id: `${px}pokemon ${p.id + 1}`, texto: `➡️ #${p.id + 1}` }] : []),
            shiny ? { id: `${px}pokemon ${p.id}`, texto: '🔴 Normal' } : { id: `${px}pokemon ${p.id} shiny`, texto: '✨ Shiny' },
            { id: `${px}pokemon`, texto: '🎲 Aleatório' }
        ]
        await ctx.responderComBotoes(shiny ? legenda.replace('*\n', ' ✨*\n') : legenda, botoes, { imagem: buffer })
    }
}
