import { obterUsuario, mudarMoedas } from '../../banco.js'
import { escolher, formatarMoedas } from '../../util.js'
import { jogoAtivo, ocupar, liberar } from '../../jogoAtivo.js'

const PALAVRAS = {
    Animal: ['elefante', 'girafa', 'cachorro', 'golfinho', 'borboleta', 'crocodilo', 'papagaio', 'tartaruga', 'morcego', 'cavalo', 'macaco', 'coelho'],
    Fruta: ['abacaxi', 'morango', 'melancia', 'banana', 'laranja', 'maracujá', 'goiaba', 'jabuticaba', 'pitanga', 'mamão'],
    País: ['brasil', 'argentina', 'portugal', 'japão', 'alemanha', 'canadá', 'méxico', 'austrália', 'espanha', 'colômbia'],
    Objeto: ['geladeira', 'computador', 'telefone', 'ventilador', 'televisão', 'cadeira', 'escova', 'mochila', 'guarda-chuva', 'travesseiro'],
    Profissão: ['professor', 'médico', 'bombeiro', 'engenheiro', 'motorista', 'cozinheiro', 'advogado', 'pedreiro', 'dentista']
}
const MAX_ERROS = 6
const RECOMPENSA = 150
const TEMPO_MAX = 10 * 60 * 1000
const BONECO = ['😐', '😟', '😨', '😰', '😱', '💀', '☠️']

const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '')
const partidas = new Map() // jid -> { palavra, dica, tentativas:Set, erros, inicio }

const mostrar = (p) => [...p.palavra].map((c) => (!/[a-zà-ú]/i.test(c) || p.tentativas.has(semAcento(c).toLowerCase()) ? c.toUpperCase() : '＿')).join(' ')
const completa = (p) => [...p.palavra].every((c) => !/[a-zà-ú]/i.test(c) || p.tentativas.has(semAcento(c).toLowerCase()))
const quadro = (p) => `${BONECO[p.erros]} Erros: *${p.erros}/${MAX_ERROS}*\n\n${mostrar(p)}\n\n_Letras usadas: ${[...p.tentativas].join(' ').toUpperCase() || '—'}_`

async function jogarLetra(ctx, letra) {
    const p = partidas.get(ctx.jid)
    letra = semAcento(letra).toLowerCase()
    if (p.tentativas.has(letra)) { await ctx.responder(`Você já tentou a letra *${letra.toUpperCase()}*.`); return }
    p.tentativas.add(letra)

    if (!semAcento(p.palavra).includes(letra)) p.erros++

    if (completa(p)) {
        partidas.delete(ctx.jid); liberar(ctx.jid, 'forca')
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        mudarMoedas(ctx.usuarioId, RECOMPENSA)
        return ctx.responder(`🎉 *${ctx.nome} completou a palavra!*\n\n${mostrar(p)}\n\n+${formatarMoedas(RECOMPENSA)} · Saldo: ${formatarMoedas(u.moedas + RECOMPENSA)}`)
    }
    if (p.erros >= MAX_ERROS) {
        partidas.delete(ctx.jid); liberar(ctx.jid, 'forca')
        return ctx.responder(`💀 *Enforcou!* A palavra era *${p.palavra.toUpperCase()}*.`)
    }
    await ctx.responder(quadro(p))
}

export default {
    nome: 'forca',
    apelidos: ['hangman'],
    descricao: `Jogo da forca em grupo: todo mundo manda letras soltas. Quem completa ganha ${RECOMPENSA} moedas`,
    uso: 'forca [letra|parar]',
    soGrupo: true,

    async executar(ctx) {
        const arg = ctx.args[0]?.toLowerCase()
        const atual = partidas.get(ctx.jid)

        if (arg === 'parar') {
            if (!atual) return ctx.responder('Não tem forca rolando.')
            partidas.delete(ctx.jid); liberar(ctx.jid, 'forca')
            return ctx.responder(`🛑 Forca cancelada. A palavra era *${atual.palavra.toUpperCase()}*.`)
        }
        if (atual && Date.now() - atual.inicio > TEMPO_MAX) { partidas.delete(ctx.jid); liberar(ctx.jid, 'forca') }

        if (partidas.has(ctx.jid)) {
            if (arg && /^[a-zà-ú]$/i.test(arg)) return jogarLetra(ctx, arg)
            return ctx.responder(quadro(partidas.get(ctx.jid)))
        }
        const outro = jogoAtivo(ctx.jid)
        if (outro) return ctx.responder(`🎮 Já tem uma partida de *${outro}* rolando nesse grupo. Termine ela primeiro.`)

        const dica = escolher(Object.keys(PALAVRAS))
        const p = { palavra: escolher(PALAVRAS[dica]), dica, tentativas: new Set(), erros: 0, inicio: Date.now() }
        partidas.set(ctx.jid, p)
        ocupar(ctx.jid, 'forca')
        await ctx.responder(`🔤 *FORCA!* Dica: *${dica}*\n\n${quadro(p)}\n\nMandem uma letra por mensagem!`)
    },

    async escutar(ctx) {
        const p = partidas.get(ctx.jid)
        if (!p || !/^[a-zA-Zà-úÀ-Ú]$/.test(ctx.texto)) return false
        if (Date.now() - p.inicio > TEMPO_MAX) { partidas.delete(ctx.jid); liberar(ctx.jid, 'forca'); return false }
        await jogarLetra(ctx, ctx.texto)
        return true
    }
}
