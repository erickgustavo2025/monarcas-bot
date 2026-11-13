import makeWASocket, { DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys'
import { Boom } from '@hapi/boom'
import qrcode from 'qrcode-terminal'
import pino from 'pino'

const logger = pino({ level: 'silent' })

async function conectar() {
    // Sessão salva nessa pasta (fica no .gitignore, é como chave privada)
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys')

    const sock = makeWASocket({ auth: state, logger })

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
            if (m.key.fromMe || !m.message) continue
            const texto = m.message.conversation || m.message.extendedTextMessage?.text || ''
            if (texto.trim().toLowerCase() === '!ping') {
                await sock.sendMessage(m.key.remoteJid, { text: 'pong 👑' })
            }
        }
    })
}

conectar()
