// Grupo de mentira pros testes: banco na memória, sem rede e sem WhatsApp

process.env.MONARCAS_DB = ':memory:'
process.env.MONARCAS_PAUSA_LOTE_MS = '0'
globalThis.fetch = async () => { throw new Error('sem rede nos testes') }

export const banco = await import('../src/banco.js')
const { carregarComandos } = await import('../src/carregador.js')
const { criarTratador } = await import('../src/tratador.js')
export const registro = await carregarComandos()

export const GRUPO = '1@g.us'
export const ADMIN = '100@lid'
export const MEMBRO = '200@lid'

export function criarGrupo({ pedidos = [] } = {}) {
    const g = { pedidos, enviadas: [], apagadas: 0, removidos: [], resolvidos: [] }
    const sock = {
        user: { id: '999@s.whatsapp.net', lid: '999@lid' },
        groupMetadata: async () => ({ id: GRUPO, subject: 'g', participants: [{ id: ADMIN, admin: 'admin' }, { id: MEMBRO }, { id: '999@lid', admin: 'admin' }] }),
        sendMessage: async (jid, c) => { if (c.delete) g.apagadas++; else { g.enviadas.push(c); g.aoEnviar?.(c, jid) } return { key: { id: `bot${Math.random()}` } } },
        // mensagens com botões e listas saem por aqui (interativo.js)
        relayMessage: async (jid, c) => { g.enviadas.push(c); g.aoEnviar?.(c, jid); return `bot${Math.random()}` },
        groupParticipantsUpdate: async (jid, quem, acao) => { if (acao === 'remove') g.removidos.push(...quem); return quem.map((x) => ({ jid: x, status: '200' })) },
        groupRequestParticipantsList: async () => g.pedidos,
        groupRequestParticipantsUpdate: async (jid, quem, acao) => {
            g.resolvidos.push(...quem.map((x) => `${acao} ${x}`))
            g.pedidos = g.pedidos.filter((x) => !quem.includes(x.jid))
            return quem.map((x) => ({ jid: x, status: '200' }))
        }
    }
    const tratar = criarTratador(sock, registro)
    let n = 0
    const mandar = async (quem, message, chat = GRUPO) => {
        if (!g.manterEspera) tratar.limparCooldowns() // g.manterEspera = true: testa o tempo de espera de verdade
        g.enviadas = []; g.apagadas = 0; g.resolvidos = []
        await tratar({ key: { remoteJid: chat, participant: quem, id: `m${n++}` }, pushName: 'Teste', messageTimestamp: Date.now() / 1000, message })
        // tudo que saiu, incluindo os ids dos botões e das linhas
        g.saida = JSON.stringify(g.enviadas, (k, v) => (v?.type === 'Buffer' ? undefined : v))
        return g.saida
    }
    g.sock = sock
    g.mandar = mandar
    g.digitar = (quem, texto, chat) => mandar(quem, { conversation: texto }, chat)
    g.tocar = (quem, id, chat) => mandar(quem, { buttonsResponseMessage: { selectedButtonId: id, selectedDisplayText: 'x' } }, chat)
    return g
}

