import { lerDuracao } from './lembrar.js'

const FUSO = '-03:00' // Brasília (sem horário de verão desde 2019)
const UM_ANO = 365 * 86_400_000
const MAX_NOME = 100
const MAX_DESCRICAO = 2000

const doisDig = (n) => String(n).padStart(2, '0')

// Data de hoje em Brasília: { a, m, d }
function hojeBR(agora = Date.now()) {
    const t = new Date(agora - 3 * 3_600_000)
    return { a: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

function montar({ a, m, d }, hora, min) {
    if (m < 1 || m > 12 || d < 1 || d > 31 || hora > 23 || min > 59) return null
    const data = new Date(`${a}-${doisDig(m)}-${doisDig(d)}T${doisDig(hora)}:${doisDig(min)}:00${FUSO}`)
    if (Number.isNaN(data.getTime())) return null
    // 31/02 viraria março: confere se o dia continua o mesmo em Brasília
    return new Date(data.getTime() - 3 * 3_600_000).getUTCDate() === d ? data : null
}

// Lê o "quando" no começo dos argumentos. Aceita:  25/12 20:00 · 25/12/2026 20h30 · hoje 21h · amanhã 19:30 · 2h · 1d12h
// Retorna { data, usados } (usados = quantos argumentos foram consumidos) ou { erro }.
export function lerQuando(args, agora = Date.now()) {
    const [a0, a1] = args
    if (!a0) return { erro: 'faltou o dia e a hora' }

    // relativo: "2h", "1d12h"
    const dur = lerDuracao(a0)
    if (!Number.isNaN(dur)) return validar(new Date(agora + dur), 1, agora)

    const semAcento = a0.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    let dia
    let semAno = false
    const hoje = hojeBR(agora)
    if (semAcento === 'hoje') dia = hoje
    else if (semAcento === 'amanha') {
        const t = new Date(Date.UTC(hoje.a, hoje.m - 1, hoje.d + 1))
        dia = { a: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
    } else {
        const m = a0.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/)
        if (!m) return { erro: `não entendi "${a0}" como dia (use 25/12, hoje, amanhã ou um tempo tipo 2h)` }
        semAno = !m[3]
        const ano = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : hoje.a
        dia = { a: ano, m: Number(m[2]), d: Number(m[1]) }
    }

    const h = (a1 ?? '').match(/^(\d{1,2})(?::(\d{2})|h(\d{2})?)$/i)
    if (!h) return { erro: 'faltou a hora (use 20:00, 20h ou 20h30)' }
    const hora = Number(h[1]); const min = Number(h[2] ?? h[3] ?? 0)

    let data = montar(dia, hora, min)
    if (!data) return { erro: 'essa data ou hora não existe' }
    // dia/mês sem ano que já passou: é do ano que vem
    if (semAno && data.getTime() < agora) data = montar({ ...dia, a: dia.a + 1 }, hora, min)
    if (!data) return { erro: 'essa data ou hora não existe' }
    return validar(data, 2, agora)
}

function validar(data, usados, agora) {
    if (data.getTime() < agora + 60_000) return { erro: 'essa hora já passou (o evento precisa ser no futuro)' }
    if (data.getTime() > agora + UM_ANO) return { erro: 'só dá pra marcar evento até 1 ano pra frente' }
    return { data, usados }
}

export const formatarQuando = (data) => data.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

// "Nome do evento | local | descrição"
export function lerDetalhes(texto) {
    const [nome, local, ...desc] = texto.split('|').map((p) => p.trim())
    if (!nome) return { erro: 'faltou o nome do evento' }
    if (nome.length > MAX_NOME) return { erro: `nome grande demais (máx. ${MAX_NOME} caracteres)` }
    const descricao = desc.join(' | ')
    if (descricao.length > MAX_DESCRICAO) return { erro: `descrição grande demais (máx. ${MAX_DESCRICAO} caracteres)` }
    return { nome, local: local || undefined, descricao: descricao || undefined }
}

export default {
    nome: 'evento',
    apelidos: ['marcar-evento', 'agendar', 'event'],
    descricao: 'Cria um evento de verdade do WhatsApp no grupo (o pessoal confirma presença). Dia: 25/12, hoje, amanhã ou um tempo (2h). Hora: 20:00 ou 20h30. Local e descrição são opcionais, separados por |',
    uso: 'evento 25/12 20:00 Ceia de Natal | Casa da vó | Cada um leva um prato',
    soGrupo: true,
    cooldown: 10,

    async executar(ctx) {
        const p = ctx.config.prefixo
        const ajuda = `📅 Use: *${p}evento 25/12 20:00 Ceia de Natal | Casa da vó | Leva um prato*\n_Dia: 25/12, hoje, amanhã ou 2h · Hora: 20:00 ou 20h30 · local e descrição são opcionais._`
        const q = lerQuando(ctx.args)
        if (q.erro) return ctx.responder(`📅 ${q.erro[0].toUpperCase()}${q.erro.slice(1)}.\n${ajuda}`)
        const d = lerDetalhes(ctx.args.slice(q.usados).join(' '))
        if (d.erro) return ctx.responder(`📅 ${d.erro[0].toUpperCase()}${d.erro.slice(1)}.\n${ajuda}`)

        try {
            await ctx.enviar({ event: { name: d.nome, description: d.descricao, startDate: q.data, location: d.local ? { name: d.local } : undefined } })
        } catch (erro) {
            // se o WhatsApp não aceitar o evento nativo, manda o aviso em texto pra não perder o combinado
            console.error('Erro ao enviar evento nativo:', erro.message)
            await ctx.responder(`📅 *${d.nome}*\n🕐 ${formatarQuando(q.data)}${d.local ? `\n📍 ${d.local}` : ''}${d.descricao ? `\n\n${d.descricao}` : ''}`)
        }
    }
}
