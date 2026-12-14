import { CLASSES, energiaMax } from '../../rpg.js'
import { buscarHeroi, criarHeroi, salvarHeroi } from '../../banco.js'
import { cartaoNpc } from '../../cartoesrpg.js'
import { LUGAR } from '../../mundo.js'
import { obterUsuario } from '../../banco.js'
import { cartaoItem, CORES_CLASSE } from '../../cartoes.js'

export default {
    nome: 'rpgcriar',
    apelidos: ['criarguerreiro', 'criarheroi', 'rpgstart'],
    descricao: 'Cria seu herói do RPG escolhendo a classe (guerreiro, mago, arqueiro, ladino, clerigo)',
    uso: 'rpgcriar classe',
    async executar(ctx) {
        obterUsuario(ctx.usuarioId, ctx.nome)
        if (buscarHeroi(ctx.usuarioId)) return ctx.responder(`🐉 Você já tem um herói! Veja com *${ctx.config.prefixo}rpgperfil*.`)
        const classe = ctx.args[0]?.toLowerCase().replace('é', 'e').replace('í', 'i')
        if (!Object.hasOwn(CLASSES, classe ?? '')) {
            const texto = `🐉 Escolha sua classe: *${ctx.config.prefixo}rpgcriar mago*\n\n${Object.entries(CLASSES).map(([n, c]) => `*${n}* — ${c.perk}\n    ❤️ ${c.hp}  ⚔️ ${c.atk}  🛡️ ${c.def}`).join('\n')}`
            // carrossel das classes: tocar em Escolher cria o herói, igual a digitar "!rpgcriar mago"
            const cartoes = await Promise.all(Object.entries(CLASSES).map(async ([n, c]) => ({
                imagem: await cartaoItem({ emoji: c.emoji, sprite: `classes/${n}`, nome: n[0].toUpperCase() + n.slice(1), descricao: c.perk, bonus: `Vida ${c.hp} · Ataque ${c.atk} · Defesa ${c.def}`, cor: CORES_CLASSE[n] }),
                titulo: n[0].toUpperCase() + n.slice(1),
                texto: `${c.perk}\n❤️ ${c.hp}  ⚔️ ${c.atk}  🛡️ ${c.def}`,
                botoes: [{ id: `${ctx.config.prefixo}rpgcriar ${n}`, texto: '✅ Escolher' }]
            })))
            return ctx.responderComCarrossel(`🐉 *Escolha sua classe*\nArraste pro lado pra ver cada uma e toque em *Escolher*.`, cartoes, { reserva: texto })
        }
        criarHeroi(ctx.usuarioId, classe, CLASSES[classe].hp)
        // herói novo começa na vila, no 1º passo do tutorial do Ancião
        const h = buscarHeroi(ctx.usuarioId)
        Object.assign(h, { local: 'vila', tutorial: 1, energia: energiaMax(h) }) // começa com a energia cheia
        salvarHeroi(h)
        const p = ctx.config.prefixo
        const npc = LUGAR.vila.npc
        const fala = `Então você é ${ctx.nome}, o ${classe}. A Coroa dos Monarcas foi partida em cinco, e o reino precisa de alguém. Vou te mostrar o caminho.`
        const imagem = await cartaoNpc({ cenario: LUGAR.vila.cenario, cor: LUGAR.vila.cor, npc, fala })
        await ctx.responderComBotoes(`🐉 *HERÓI CRIADO!* *${ctx.nome}*, o ${classe}\n\n💬 *${npc.nome}:* "${fala}"\n\nTudo do RPG fica em *${p}rpg*.`,
            [{ id: `${p}rpg tutorial`, texto: '▶️ Começar' }, { id: `${p}rpg pular`, texto: '⏭️ Já sei jogar' }], { imagem })
    }
}
