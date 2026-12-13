import { CLASSES } from '../../rpg.js'
import { buscarHeroi, criarHeroi } from '../../banco.js'
import { obterUsuario } from '../../banco.js'

export default {
    nome: 'rpgcriar',
    apelidos: ['criarguerreiro', 'criarheroi', 'rpgstart'],
    descricao: 'Cria seu herói do RPG escolhendo a classe (guerreiro, mago, arqueiro, ladino, clerigo)',
    uso: 'rpgcriar classe',
    cooldown: 1,
    async executar(ctx) {
        obterUsuario(ctx.usuarioId, ctx.nome)
        if (buscarHeroi(ctx.usuarioId)) return ctx.responder(`🐉 Você já tem um herói! Veja com *${ctx.config.prefixo}rpgperfil*.`)
        const classe = ctx.args[0]?.toLowerCase().replace('é', 'e').replace('í', 'i')
        if (!Object.hasOwn(CLASSES, classe ?? '')) {
            const texto = `🐉 Escolha sua classe: *${ctx.config.prefixo}rpgcriar mago*\n\n${Object.entries(CLASSES).map(([n, c]) => `${c.emoji} *${n}* — ${c.perk}\n    ❤️ ${c.hp}  ⚔️ ${c.atk}  🛡️ ${c.def}`).join('\n')}`
            // lista das classes: tocar cria o herói, igual a digitar "!rpgcriar mago"
            return ctx.responderComLista(texto, {
                botao: 'Escolher classe',
                secoes: [{ titulo: 'Classes', linhas: Object.entries(CLASSES).map(([n, c]) => ({ id: `${ctx.config.prefixo}rpgcriar ${n}`, titulo: `${c.emoji} ${n}`, descricao: `${c.perk} · ❤️${c.hp} ⚔️${c.atk} 🛡️${c.def}` })) }]
            })
        }
        criarHeroi(ctx.usuarioId, classe, CLASSES[classe].hp)
        const p = ctx.config.prefixo
        await ctx.responderComBotoes(`🐉 *HERÓI CRIADO!*\n\n${CLASSES[classe].emoji} *${ctx.nome}*, o ${classe}\n\nPróximos passos:\n• *${ctx.config.prefixo}batalhar* — luta contra um monstro\n• *${ctx.config.prefixo}lojarpg* — equipamentos\n• *${ctx.config.prefixo}rpgperfil* — seus status`,
            [{ id: `${p}batalhar`, texto: '⚔️ Batalhar' }, { id: `${p}historia`, texto: '📖 História' }, { id: `${p}lojarpg`, texto: '🛒 Loja RPG' }])
    }
}
