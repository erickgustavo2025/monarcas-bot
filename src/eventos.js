import { lerConfigGrupo } from './banco.js'
import { metadados, recarregarGrupo, guardarMetadados, textoMencao, botEhAdmin } from './grupo.js'
import { lerLista } from './listas.js'
import { PADRAO_BOAS_VINDAS } from './comandos/grupo/boasvindas.js'
import { PADRAO_DESPEDIDA } from './comandos/grupo/despedida.js'

function montar(modelo, jid, nomeGrupo) {
    return modelo.replaceAll('{nome}', textoMencao(jid)).replaceAll('{grupo}', nomeGrupo)
}

const digitos = (jid) => String(jid ?? '').split('@')[0].split(':')[0].replace(/\D/g, '')
const ACOES_X9 = { add: '➕ adicionou', remove: '➖ removeu', promote: '⭐ promoveu a admin', demote: '⬇️ tirou o admin de' }

// Entrada e saída de membros: boas-vindas, despedida, lista negra e x9 (se o grupo ligou).
export function registrarEventos(sock) {
    sock.ev.on('group-participants.update', async ({ id, participants, action, author }) => {
        try {
            recarregarGrupo(sock, id)
            const jids = participants.map((p) => (typeof p === 'string' ? p : p.id))

            // lista negra: quem está nela é removido ao entrar
            if (action === 'add') {
                const negra = lerLista(id, 'listanegra')
                if (negra.length) {
                    const bloqueados = participants.filter((p) => [p.id, p.phoneNumber, p.lid, p].some((x) => typeof x === 'string' && negra.includes(digitos(x))))
                    if (bloqueados.length) {
                        const meta = await metadados(sock, id)
                        if (botEhAdmin(sock, meta)) {
                            const alvos = bloqueados.map((p) => (typeof p === 'string' ? p : p.id))
                            await sock.groupParticipantsUpdate(id, alvos, 'remove')
                            recarregarGrupo(sock, id)
                            await sock.sendMessage(id, { text: `⛔ ${alvos.map(textoMencao).join(', ')} ${alvos.length > 1 ? 'estão na lista negra e foram removidos' : 'está na lista negra e foi removido(a)'}.`, mentions: alvos })
                            return
                        }
                    }
                }
            }

            // x9: conta o que aconteceu e quem fez
            if (ACOES_X9[action] && lerConfigGrupo(id, 'x9') === '1' && author) {
                const quem = typeof author === 'string' ? author : author.id
                await sock.sendMessage(id, { text: `👀 *X9*: ${textoMencao(quem)} ${ACOES_X9[action]} ${jids.map(textoMencao).join(', ')}`, mentions: [quem, ...jids] })
            }

            if (action !== 'add' && action !== 'remove') return
            const chave = action === 'add' ? 'boasvindas' : 'despedida'
            if (lerConfigGrupo(id, chave) !== '1') return

            const modelo = lerConfigGrupo(id, `${chave}_msg`) ?? (action === 'add' ? PADRAO_BOAS_VINDAS : PADRAO_DESPEDIDA)
            const meta = await metadados(sock, id)
            for (const jid of jids) await sock.sendMessage(id, { text: montar(modelo, jid, meta.subject), mentions: [jid] })
        } catch (erro) {
            console.error('Erro no evento de participantes:', erro)
        }
    })

    // pedidos de entrada: aprova sozinho se o grupo ligou a autoaprovação
    sock.ev.on('group.join-request', async ({ id, participant, action }) => {
        try {
            if (action !== 'created' || lerConfigGrupo(id, 'autoaprovacao') !== '1') return
            const meta = await metadados(sock, id)
            if (!botEhAdmin(sock, meta)) return
            if (lerLista(id, 'listanegra').includes(digitos(participant))) return
            await sock.groupRequestParticipantsUpdate(id, [participant], 'approve')
            recarregarGrupo(sock, id)
        } catch (erro) {
            console.error('Erro ao aprovar pedido de entrada:', erro)
        }
    })

    // mudou nome/descrição/configuração: atualiza o cache
    sock.ev.on('groups.update', (mudancas) => mudancas.forEach((g) => g.id && recarregarGrupo(sock, g.id)))
    sock.ev.on('groups.upsert', (grupos) => grupos.forEach((g) => g.id && guardarMetadados(g.id, g)))
}
