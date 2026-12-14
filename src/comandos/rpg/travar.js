import { carregarHeroi } from '../../rpg.js'
import { itemDoHeroi, travar, nomeCompleto } from '../../arsenal.js'

export default {
    nome: 'travar',
    apelidos: ['trancar', 'destravar', 'lock'],
    descricao: 'Trava (ou destrava) um item do arsenal: travado não é desmontado nem por engano',
    uso: 'travar #código',
    async executar(ctx) {
        const p = ctx.config.prefixo
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return ctx.responder(`🐉 Crie seu herói primeiro: *${p}rpg*.`)
        const f = itemDoHeroi(h, ctx.args[0])
        if (!f) return ctx.responderComBotoes(`🔒 Diga o código do item, tipo *${p}travar #A3F* (veja no *${p}arsenal*).`, [{ id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
        const travado = travar(f)
        await ctx.responderComBotoes(`${travado ? '🔒' : '🔓'} ${nomeCompleto(f)} ${travado ? 'travado: não é desmontado nem no "desmontar todos"' : 'destravado'}.`, [{ id: `${p}arsenal ${f.codigo}`, texto: '🔍 Ver item' }, { id: `${p}arsenal`, texto: '🗃️ Arsenal' }])
    }
}
