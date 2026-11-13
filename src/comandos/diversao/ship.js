import { createHash } from 'node:crypto'

const frase = (p) => p >= 90 ? '💞 Almas gêmeas!' : p >= 70 ? '😍 Combinam demais!' : p >= 50 ? '🙂 Tem potencial.' : p >= 30 ? '😬 Vai precisar de esforço.' : '💔 Melhor ficar só na amizade...'

export default {
    nome: 'ship',
    apelidos: ['par', 'shipar'],
    descricao: 'Calcula a compatibilidade entre duas pessoas marcadas (o resultado é sempre o mesmo pro mesmo par)',
    uso: 'ship @pessoa1 @pessoa2',
    soGrupo: true,
    cooldown: 5,

    async executar(ctx) {
        const alvos = await ctx.alvos()
        if (alvos.length < 2) return ctx.responder(`💘 Marca duas pessoas: *${ctx.config.prefixo}ship @fulano @ciclano*`)
        const [a, b] = alvos
        // resultado fixo pro par, independente da ordem
        const par = [a.usuarioId, b.usuarioId].sort().join('|')
        const pct = createHash('sha256').update(par).digest()[0] % 101
        const barra = '❤️'.repeat(Math.round(pct / 10)) + '🖤'.repeat(10 - Math.round(pct / 10))
        await ctx.responder({ text: `💘 *SHIP*\n${ctx.textoMencao(a.jid)} + ${ctx.textoMencao(b.jid)}\n\n${barra}\n*${pct}%* — ${frase(pct)}`, mentions: [a.jid, b.jid] })
    }
}
