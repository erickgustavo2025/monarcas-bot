// Grupo de mentira pros testes: banco na memória, sem rede e sem WhatsApp

import path from 'node:path'
import { tmpdir } from 'node:os'

// Não usar MONARCAS_DB herdado da máquina. Só o teste de reinício pode
// pedir, explicitamente, seu arquivo temporário recém-criado.
const fixture = new URL(import.meta.url).searchParams.get('fixture-db')
if (fixture && (path.dirname(path.dirname(path.resolve(fixture))) !== path.resolve(tmpdir()) ||
    !path.basename(path.dirname(fixture)).startsWith('monarcas-') || path.basename(fixture) !== 'teste.sqlite')) {
    throw new Error('Fixture de teste não autorizada.')
}
process.env.MONARCAS_DB = fixture || ':memory:'
process.env.MONARCAS_PAUSA_LOTE_MS = '0'
globalThis.fetch = async () => { throw new Error('sem rede nos testes') }

export const banco = await import('../src/banco.js')
const { carregarComandos } = await import('../src/carregador.js')
const { criarTratador } = await import('../src/tratador.js')
const { CONQUISTAS } = await import('../src/conquistas.js')
const { TIPOS, garantirMissoes, hoje } = await import('../src/missoes.js')
export const registro = await carregarComandos()

export const GRUPO = '1@g.us'
export const ADMIN = '100@lid'
export const MEMBRO = '200@lid'

// Deixa a pessoa com um saldo exato e sem conquista nem missão pra cair no meio da conta
export function saldoExato(quem, moedas) {
    banco.obterUsuario(quem, 'Teste')
    for (const [id] of CONQUISTAS) banco.darConquista(quem, id)
    garantirMissoes(quem)
    for (const tipo of Object.keys(TIPOS)) for (let i = 0; i < 5; i++) banco.avancarMissao(quem, hoje(), tipo, 1_000_000)
    banco.mudarMoedas(quem, moedas - banco.buscarUsuario(quem).moedas)
}

export function criarGrupo({ pedidos = [] } = {}) {
    const g = { pedidos, enviadas: [], apagadas: 0, removidos: [], resolvidos: [] }
    const sock = {
        user: { id: '999@s.whatsapp.net', lid: '999@lid' },
        groupMetadata: async () => ({ id: GRUPO, subject: 'g', participants: [{ id: ADMIN, admin: 'admin' }, { id: MEMBRO }, { id: '999@lid', admin: 'admin' }] }),
        sendMessage: async (jid, c) => { if (c.delete) g.apagadas++; else { g.enviadas.push(c); g.aoEnviar?.(c, jid) } return { key: { id: `bot${Math.random()}` } } },
        // mensagens com botões e listas saem por aqui (interativo.js)
        relayMessage: async (jid, c) => { g.enviadas.push(c); g.aoEnviar?.(c, jid); return `bot${Math.random()}` },
        groupParticipantsUpdate: async (jid, quem, acao) => { if (acao === 'remove') g.removidos.push(...quem); return quem.map((x) => ({ jid: x, status: '200' })) },
        groupSettingUpdate: async () => {},
        groupInviteCode: async () => 'CONVITE',
        groupRevokeInvite: async () => 'NOVOCONVITE',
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
        if (!g.manterEspera) { tratar.limparCooldowns(); banco.limparEsperasTeste() } // não apaga banco em disco
        if (!g.manterLimites) tratar.limparLimites() // testes de limites mantêm os créditos reais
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

