import { lerConfigGrupo } from './banco.js'
import { metadados, esquecerGrupo, textoMencao } from './grupo.js'
import { PADRAO_BOAS_VINDAS } from './comandos/grupo/boasvindas.js'
import { PADRAO_DESPEDIDA } from './comandos/grupo/despedida.js'

function montar(modelo, jid, nomeGrupo) {
    return modelo.replaceAll('{nome}', textoMencao(jid)).replaceAll('{grupo}', nomeGrupo)
}

// Entrada e saída de membros: boas-vindas e despedida (se o grupo ligou).
export function registrarEventos(sock) {
    sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
        try {
            esquecerGrupo(id)
            if (action !== 'add' && action !== 'remove') return

            const chave = action === 'add' ? 'boasvindas' : 'despedida'
            if (lerConfigGrupo(id, chave) !== '1') return

            const modelo = lerConfigGrupo(id, `${chave}_msg`) ?? (action === 'add' ? PADRAO_BOAS_VINDAS : PADRAO_DESPEDIDA)
            const meta = await metadados(sock, id)
            for (const p of participants) {
                const jid = typeof p === 'string' ? p : p.id
                await sock.sendMessage(id, { text: montar(modelo, jid, meta.subject), mentions: [jid] })
            }
        } catch (erro) {
            console.error('Erro no evento de participantes:', erro)
        }
    })

    // mudou nome/descrição/configuração: atualiza o cache
    sock.ev.on('groups.update', (mudancas) => mudancas.forEach((g) => g.id && esquecerGrupo(g.id)))
}
