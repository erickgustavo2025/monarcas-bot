import makeWASocket, { DisconnectReason, useMultiFileAuthState, fetchLatestWaWebVersion } from '@whiskeysockets/baileys'
import { Boom } from '@hapi/boom'
import qrcode from 'qrcode-terminal'
import pino from 'pino'
import { carregarComandos } from './src/carregador.js'
import { criarTratador } from './src/tratador.js'
import { registrarEventos } from './src/eventos.js'
import { iniciarLembretes } from './src/lembretes.js'
import { devolverPendentes } from './src/apostas.js'
import { iniciarEnquetes, registrarVoto } from './src/enquetes.js'
import { metadadosParaBaileys, aquecerGrupos } from './src/grupo.js'
import { desligarGpu, matarTudoSincrono, gpuAtiva } from './src/gpu.js'
import { codigoDono, temDono } from './src/dono.js'

// chaves e segredos ficam no .env (que não vai pro Git)
try { process.loadEnvFile() } catch { /* sem .env: a IA fica desligada, o resto funciona */ }

const logger = pino({ level: 'silent' })

// A biblioteca de criptografia imprime a sessão inteira (com chaves) toda vez que troca de sessão com um contato.
// É normal, mas é ruído e não deve ir parar em logs guardados.
const ruidoDaCripto = /^(Closing session|Removing old closed session|Opening session|Decrypted message with closed session)/
for (const nivel of ['info', 'warn', 'log']) {
    const original = console[nivel].bind(console)
    console[nivel] = (...args) => { if (typeof args[0] === 'string' && ruidoDaCripto.test(args[0])) return; original(...args) }
}

// Quando o bot encerrar (Ctrl+C, fechar o terminal, kill), a GPU do Kaggle é desligada junto.
let encerrando = false
async function encerrar(sinal) {
    if (encerrando) return
    encerrando = true
    if (gpuAtiva()) {
        console.log(`\n${sinal}: desligando a GPU do Kaggle antes de sair...`)
        await Promise.race([desligarGpu('o bot foi encerrado'), new Promise((r) => setTimeout(r, 8000))])
    }
    matarTudoSincrono()
    process.exit(0)
}
for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sinal, () => encerrar(sinal))
process.on('exit', matarTudoSincrono)
const registro = await carregarComandos()
console.log(temDono() ? '👑 Dono já definido. Para adicionar outro dono, mande no WhatsApp:' : '👑 Ainda não há dono. Para virar dono, mande no WhatsApp:', `!dono ${codigoDono}`)
console.log(`${registro.lista.length} comandos carregados:`, registro.lista.map((c) => c.nome).join(', '))

async function conectar() {
    // Sessão salva nessa pasta (fica no .gitignore, é como chave privada)
    const { state, saveCreds } = await useMultiFileAuthState(process.env.MONARCAS_AUTH ?? 'auth_info_baileys')

    // A versão do WhatsApp Web embutida no Baileys envelhece e o WhatsApp passa a recusar (erro 405).
    // Pega a versão atual direto do WhatsApp Web; se falhar, usa a do Baileys.
    const { version } = await fetchLatestWaWebVersion().catch(() => ({}))
    const sock = makeWASocket({
        ...(version ? { version } : {}),
        auth: state,
        logger,
        cachedGroupMetadata: metadadosParaBaileys, // envio em grupo sem consultar o WhatsApp a cada mensagem
        markOnlineOnConnect: false, // não aparece "online" sempre (e não rouba as notificações do celular)
        syncFullHistory: false // não baixa o histórico antigo: conexão mais leve
    })
    const tratar = criarTratador(sock, registro)
    registrarEventos(sock)
    iniciarLembretes(sock)
    iniciarEnquetes(sock)

    sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
        if (qr) qrcode.generate(qr, { small: true })

        if (connection === 'close') {
            const codigo = lastDisconnect?.error instanceof Boom
                ? lastDisconnect.error.output.statusCode
                : undefined
            const reconectar = codigo !== DisconnectReason.loggedOut
            console.log('Conexão fechada (código', codigo, ') - reconectando:', reconectar)
            if (reconectar) conectar()
        } else if (connection === 'open') {
            console.log('Monarcas Bot conectado!')
            devolverPendentes(sock).then((n) => { if (n) console.log(`${n} aposta(s) de partidas interrompidas devolvida(s)`) }).catch((e) => console.error('Erro ao devolver apostas:', e))
            aquecerGrupos(sock).then((n) => console.log(`${n} grupos em cache`)).catch((e) => console.warn('Não consegui aquecer o cache dos grupos:', e.message))
        }
    })

    sock.ev.on('creds.update', saveCreds)

    // Uma fila por chat: as mensagens de um mesmo chat seguem em ordem, mas um comando lento
    // (clima, download, IA de outra pessoa...) não segura os outros chats nem os outros membros do grupo.
    const filas = new Map()
    sock.ev.on('messages.upsert', ({ messages, type }) => {
        if (type !== 'notify') return
        for (const m of messages) {
            // voto em enquete: o bot conta (a biblioteca não decifra mais) e não precisa passar pelo tratador
            if (m.message?.pollUpdateMessage) {
                try { registrarVoto(sock, m) } catch (erro) { console.error('Erro ao registrar voto:', erro.message) }
                continue
            }
            const chat = m.key.remoteJid
            const recebido = Date.now()
            const anterior = filas.get(chat) ?? Promise.resolve()
            const atual = anterior.then(async () => {
                const espera = Date.now() - recebido
                // atraso entre o envio da mensagem no celular e agora (rede/WhatsApp)
                const viagem = m.messageTimestamp ? recebido - Number(m.messageTimestamp) * 1000 : 0
                if (espera > 1500 || viagem > 5000) console.warn(`[lento] mensagem esperou ${(espera / 1000).toFixed(1)}s na fila do chat; chegou ${(viagem / 1000).toFixed(1)}s depois de enviada`)
                await tratar(m)
            }).catch((erro) => console.error('Erro ao tratar mensagem:', erro))
            filas.set(chat, atual)
            atual.finally(() => { if (filas.get(chat) === atual) filas.delete(chat) })
        }
    })
}

conectar()
