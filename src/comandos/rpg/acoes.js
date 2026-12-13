// Comandos usados durante uma luta por turnos (PvP e chefes). Ficam fora do menu: na luta eles vêm como botões,
// e digitados continuam funcionando.
import { jogar, alternarAuto, desistir } from '../../turnos.js'

const acao = (nome, apelidos, descricao, tipo) => ({
    nome, apelidos, descricao, oculto: true,
    async executar(ctx) {
        const erro = await jogar(ctx, tipo)
        if (erro) await ctx.responder(erro)
    }
})

export default acao('atacar', ['atk', 'atacar1', 'a'], '⚔️ Na luta por turnos: ataque normal', 'atacar')
export const extras = [
    acao('defender', ['def', 'defesa'], '🛡️ Na luta por turnos: reduz o próximo dano pela metade e recupera mana', 'defender'),
    acao('hab', ['habilidade', 'skill', 'especial'], '✨ Na luta por turnos: usa a habilidade da sua classe (gasta mana)', 'habilidade'),
    acao('pocao', ['pot', 'poção', 'beber'], '🧪 Na luta por turnos: bebe uma poção (cura 35%)', 'pocao'),
    {
        nome: 'auto', apelidos: ['automatico', 'modoauto'], descricao: '🤖 Liga/desliga o modo automático na luta atual: a IA joga por você', oculto: true,
        async executar(ctx) { const erro = await alternarAuto(ctx); if (erro) await ctx.responder(erro) }
    },
    {
        nome: 'desistir', apelidos: ['fugir', 'render', 'gg'], descricao: '🏳️ Desiste da luta atual (conta como derrota)', oculto: true,
        async executar(ctx) { const erro = await desistir(ctx); if (erro) await ctx.responder(erro) }
    }
]
