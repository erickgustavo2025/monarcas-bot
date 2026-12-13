import { CLASSES } from '../../rpg.js'

export default {
    nome: 'classes',
    oculto: true, // fica no !rpg; continua funcionando digitado
    apelidos: ['classe', 'rpgajuda'],
    descricao: 'Mostra as classes do RPG e como começar',
    async executar(ctx) {
        await ctx.responder([
            '╭━━━〔 🐉 *RPG* 〕━━━⬣',
            ...Object.entries(CLASSES).map(([n, c]) => `┃ ${c.emoji} *${n}* — ${c.perk}\n┃     ❤️ ${c.hp}  ⚔️ ${c.atk}  🛡️ ${c.def}`),
            '┃',
            `┃ Comece com *${ctx.config.prefixo}rpgcriar <classe>*`,
            '╰━━━━━━━━━━━━━━━━⬣'
        ].join('\n'))
    }
}
