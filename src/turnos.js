// Lutas por turnos acontecendo no chat (PvP e história). Guarda quem está lutando, de quem é a vez
// e o relógio de cada jogada. Quem demora joga no automático.
import { executarAcao, escolherAcaoIA, painel, validarAcao, AJUDA_ACOES } from './combate.js'
import { tirarItem } from './banco.js'
import { textoMencao } from './grupo.js'
import { config } from './config.js'

// Botões da vez (mesmos comandos do AJUDA_ACOES): o id é o comando, então vale pra quem tocar (o resto é recusado)
const BOTOES_ACOES = [['atacar', '⚔️ Atacar'], ['defender', '🛡️ Defender'], ['hab', '✨ Habilidade'], ['pocao', '🧪 Poção'], ['auto', '🤖 Automático']]

export const TEMPO_TURNO = { ms: 60_000 } // objeto pra os testes poderem encurtar
const sessoes = new Map() // usuarioId -> sessão

export const sessaoDe = (usuarioId) => sessoes.get(usuarioId)

// Só um toque de um dos botões reais, na vez atual e com ação válida, ganha
// prioridade/isenção do limite. Digitar um comando ou tocar fora da vez não ganha.
export function turnoParaToque(usuarioId, jid, nome) {
    const s = sessoes.get(usuarioId)
    if (!s || s.jid !== jid || s.bat.fim) return null
    const lado = s.bat.lados[s.bat.vez]
    if (!lado?.humano || lado.usuarioId !== usuarioId || lado.auto) return null
    const acoes = { atacar:'atacar', defender:'defender', hab:'habilidade', pocao:'pocao', auto:'auto' }
    if (!Object.hasOwn(acoes,nome) || validarAcao(lado, acoes[nome])) return null
    return { sessao: s, turno: `${s.bat.rodada}:${s.bat.vez}` }
}

// Junta as linhas da luta; se for muita coisa (luta inteira no automático), resume o meio.
function resumir(linhas) {
    if (linhas.length <= 16) return linhas.join('\n')
    return [...linhas.slice(0, 4), `_... ${linhas.length - 12} ações ..._`, ...linhas.slice(-8)].join('\n')
}

function encerrar(s) {
    clearTimeout(s.timer)
    for (const lado of s.bat.lados) {
        if (!lado.humano) continue
        if (sessoes.get(lado.usuarioId) === s) sessoes.delete(lado.usuarioId)
        if (lado.pocoesUsadas) tirarItem(lado.usuarioId, 'pocao', lado.pocoesUsadas)
    }
}

async function finalizar(s, linhas) {
    encerrar(s)
    const resultado = await s.aoTerminar(s)
    await s.enviar({ text: `${s.titulo}\n\n${resumir(linhas)}\n\n${painel(s.bat)}\n\n${resultado.texto}`, mentions: resultado.mencoes ?? [] }, { prioritario:true })
}

// Roda as jogadas automáticas (inimigos e quem está no auto) até chegar a vez de um humano.
async function avancar(s, linhas = []) {
    clearTimeout(s.timer)
    let passos = 0
    while (!s.bat.fim && passos++ < 300) {
        const ator = s.bat.lados[s.bat.vez]
        if (ator.humano && !ator.auto) break
        linhas.push(...executarAcao(s.bat, escolherAcaoIA(ator, s.bat.lados[1 - s.bat.vez])))
    }
    if (s.bat.fim) return finalizar(s, linhas)

    const ator = s.bat.lados[s.bat.vez]
    const texto = [s.titulo, '', ...(linhas.length ? [resumir(linhas), ''] : []), painel(s.bat), '',
        `👉 Vez de ${textoMencao(ator.jid)} (rodada ${s.bat.rodada})`, AJUDA_ACOES, `⏳ ${Math.round(TEMPO_TURNO.ms / 1000)}s pra jogar`].join('\n')
    if (s.enviarComBotoes) await s.enviarComBotoes(texto, BOTOES_ACOES.map(([cmd, rotulo]) => ({ id: `${config.prefixo}${cmd}`, texto: rotulo })), { mencoes: [ator.jid], prioritario:true })
    else await s.enviar({ text: texto, mentions: [ator.jid] }, { prioritario:true })
    s.timer = setTimeout(() => expirou(s).catch((e) => console.error('Erro no turno:', e)), TEMPO_TURNO.ms)
    s.timer.unref?.()
}

async function expirou(s) {
    if (s.bat.fim) return
    const ator = s.bat.lados[s.bat.vez]
    ator.afk++
    const linhas = [`⏰ ${ator.nome} demorou demais: jogada automática.`]
    if (ator.afk >= 2) { ator.auto = true; linhas.push(`🤖 Modo automático ligado pra ${ator.nome}.`) }
    linhas.push(...executarAcao(s.bat, escolherAcaoIA(ator, s.bat.lados[1 - s.bat.vez])))
    await avancar(s, linhas)
}

// s: { bat, jid, titulo, enviar(conteudo), aoTerminar(s) => { texto, mencoes } }
export async function iniciarLuta(s) {
    for (const lado of s.bat.lados) if (lado.humano) sessoes.set(lado.usuarioId, s)
    await avancar(s, s.introducao ? [s.introducao] : [])
}

function localizar(ctx) {
    const s = sessoes.get(ctx.usuarioId)
    if (!s) return { erro: `⚔️ Você não está em nenhuma luta. Comece com *${ctx.config.prefixo}historia jogar* ou *${ctx.config.prefixo}pvp @pessoa*.` }
    if (s.jid !== ctx.jid) return { erro: '⚔️ Sua luta está acontecendo em outro chat.' }
    const indice = s.bat.lados.findIndex((l) => l.humano && l.usuarioId === ctx.usuarioId)
    return { s, indice, lado: s.bat.lados[indice] }
}

// Jogada manual. Retorna uma mensagem de erro (sem gastar o turno) ou undefined.
export async function jogar(ctx, acao) {
    const { s, indice, lado, erro } = localizar(ctx)
    if (erro) return erro
    if (s.bat.vez !== indice) return '⏳ Não é a sua vez. Espera o outro lado jogar.'
    const invalida = validarAcao(lado, acao)
    if (invalida) return invalida
    lado.afk = 0
    await avancar(s, executarAcao(s.bat, acao))
}

// Liga/desliga o automático. Se for a vez da pessoa, já joga.
export async function alternarAuto(ctx) {
    const { s, indice, lado, erro } = localizar(ctx)
    if (erro) return erro
    lado.auto = !lado.auto
    lado.afk = 0
    if (lado.auto && s.bat.vez === indice) return avancar(s, [`🤖 ${lado.nome} ligou o modo automático.`])
    await s.enviar(lado.auto ? `🤖 Modo automático *ligado* pra ${lado.nome}. A IA joga por você.` : `🎮 Modo automático *desligado* pra ${lado.nome}. Você volta a jogar.`)
}

export async function desistir(ctx) {
    const { s, indice, lado, erro } = localizar(ctx)
    if (erro) return erro
    s.bat.fim = { vencedor: 1 - indice, motivo: 'desistencia' }
    await finalizar(s, [`🏳️ ${lado.nome} desistiu!`])
}
