// Gera !abracar, !tapa, !beijo e !cafune a partir de uma tabela
import { escolher } from '../../util.js'

const ACOES = {
    abracar: { apelidos: ['abraco', 'hug'], emoji: '🤗', textos: ['deu um abraço apertado em', 'abraçou forte'] },
    tapa: { apelidos: ['slap'], emoji: '👋', textos: ['deu um tapão em', 'acertou um tapa em'] },
    cafune: { apelidos: ['carinho'], emoji: '🥰', textos: ['fez cafuné em', 'fez carinho em'] }
}

const comandos = Object.entries(ACOES).map(([nome, a]) => ({
    nome,
    apelidos: a.apelidos,
    descricao: `${a.emoji} Interage com alguém marcado`,
    uso: `${nome} @pessoa`,
    soGrupo: true,
    cooldown: 5,
    async executar(ctx) {
        const [alvo] = await ctx.alvos()
        if (!alvo) return ctx.responder(`${a.emoji} Marca alguém: *${ctx.config.prefixo}${nome} @pessoa*`)
        await ctx.responder({ text: `${a.emoji} *${ctx.nome}* ${escolher(a.textos)} ${ctx.textoMencao(alvo.jid)}!`, mentions: [alvo.jid] })
    }
}))

export default comandos[0]
export const extras = comandos.slice(1)
