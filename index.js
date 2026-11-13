import makeWASocket, { DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys'
import { Boom } from '@hapi/boom'
import qrcode from 'qrcode-terminal'
import pino from 'pino'
import { carregarComandos } from './src/carregador.js'
import { criarTratador } from './src/tratador.js'
import { registrarEventos } from './src/eventos.js'
import { iniciarLembretes } from './src/lembretes.js'

// chaves e segredos ficam no .env (que não vai pro Git)
try { process.loadEnvFile() } catch { /* sem .env: a IA fica desligada, o resto funciona */ }

const logger = pino({ level: 'silent' })
const registro = await carregarComandos()
console.log(`${registro.lista.length} comandos carregados:`, registro.lista.map((c) => c.nome).join(', '))

async function conectar() {
    // Sessão salva nessa pasta (fica no .gitignore, é como chave privada)
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys')

    const sock = makeWASocket({ auth: state, logger })
    const tratar = criarTratador(sock, registro)
    registrarEventos(sock)
    iniciarLembretes(sock)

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
        }
    })

    sock.ev.on('creds.update', saveCreds)

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return
        for (const m of messages) {
            await tratar(m)
        }
    })
}

conectar()
