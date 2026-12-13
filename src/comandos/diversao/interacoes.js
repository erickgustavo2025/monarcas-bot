// !abracar, !beijar, !tapa... gerados da tabela. Precisa marcar alguém (ou responder a pessoa).
import { escolher } from '../../util.js'

const ACOES = {
    abracar: ['🤗', ['abraco', 'hug'], ['deu um abraço apertado em', 'abraçou forte', 'deu um abraço de urso em']],
    beijar: ['😘', ['beijo', 'kiss'], ['deu um beijinho em', 'mandou um beijo pra']],
    tapa: ['👋', ['slap'], ['deu um tapão em', 'acertou um tapa em', 'passou a mão na cara de']],
    cafune: ['🥰', ['carinho'], ['fez cafuné em', 'fez carinho em']],
    matar: ['💀', ['kill'], ['mandou pro além (de brincadeira) o(a)', 'derrubou com um golpe o(a)']],
    morder: ['😬', ['bite'], ['mordeu', 'deu uma mordidinha em']],
    chutar: ['🦵', ['kick2'], ['chutou', 'deu um chute em']],
    cutucar: ['👉', ['poke'], ['cutucou', 'ficou cutucando']],
    elogiar: ['🌟', ['elogio'], ['elogiou', 'disse que é incrível o(a)']],
    aplaudir: ['👏', ['clap'], ['aplaudiu de pé', 'bateu palmas pra']],
    dancar: ['💃', ['dance'], ['chamou pra dançar', 'dançou coladinho com']],
    mimar: ['🍼', ['mimo'], ['mimou', 'deu colo pra']],
    zoar: ['🤡', ['troll'], ['zoou', 'tirou onda com']],
    cumprimentar: ['🤝', ['oi', 'salve'], ['deu um salve em', 'cumprimentou']],
    parabenizar: ['🎂', ['parabens'], ['deu os parabéns pra', 'mandou um feliz aniversário pra']],
    consolar: ['🫂', ['consolo'], ['consolou', 'deu um ombro amigo pra']]
}

// o que aparece no menu/ajuda: "Abraça alguém do grupo"
const VERBOS = {
    abracar: 'Abraça', beijar: 'Dá um beijo em', tapa: 'Dá um tapa em', cafune: 'Faz cafuné em', matar: 'Mata (de brincadeira)',
    morder: 'Morde', chutar: 'Chuta', cutucar: 'Cutuca', elogiar: 'Elogia', aplaudir: 'Aplaude', dancar: 'Dança com',
    mimar: 'Mima', zoar: 'Zoa', cumprimentar: 'Cumprimenta', parabenizar: 'Dá os parabéns pra', consolar: 'Consola'
}

const comandos = Object.entries(ACOES).map(([nome, [emoji, apelidos, textos]]) => ({
    nome, apelidos,
    descricao: `${emoji} ${VERBOS[nome] ?? nome} alguém do grupo (marque a pessoa)`,
    uso: `${nome} @pessoa`,
    soGrupo: true,
    async executar(ctx) {
        const [alvo] = await ctx.alvos()
        if (!alvo) return ctx.responder(`${emoji} Marca alguém: *${ctx.config.prefixo}${nome} @pessoa*`)
        await ctx.responder({ text: `${emoji} *${ctx.nome}* ${escolher(textos)} ${ctx.textoMencao(alvo.jid)}!`, mentions: [alvo.jid] })
    }
}))

export default comandos[0]
export const extras = comandos.slice(1)
