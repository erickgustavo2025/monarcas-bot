import makeWASocket, { DisconnectReason, useMultiFileAuthState, fetchLatestWaWebVersion } from '@whiskeysockets/baileys'
import { Boom } from '@hapi/boom'
import qrcode from 'qrcode-terminal'
import pino from 'pino'
import { carregarComandos } from './src/carregador.js'
import { criarTratador } from './src/tratador.js'
import { registrarEventos } from './src/eventos.js'
import { iniciarLembretes } from './src/lembretes.js'
import { devolverPendentes, iniciarAvisosEstorno } from './src/apostas.js'
import { iniciarEnquetes, registrarVoto } from './src/enquetes.js'
import { metadadosParaBaileys, aquecerGrupos } from './src/grupo.js'
import { desligarGpu, matarTudoSincrono, gpuAtiva } from './src/gpu.js'
import { codigoDono, temDono } from './src/dono.js'
import { criarLimiteComandos } from './src/limite-comandos.js'
import { criarFilaEnvios } from './src/fila-envios.js'
import { criarSaude } from './src/saude.js'
import { criarReconexao } from './src/reconexao.js'
import { copiarBanco, diretorioBackupsPadrao, limparIaAntiga } from './src/banco.js'
import { expirarConversas } from './src/conversa.js'
import { iniciarBackups } from './src/backups.js'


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
let reconexao, saude, relogioBackup, relogioRetencao
async function encerrar(sinal) {
    if (encerrando) return
    encerrando = true
    reconexao?.parar()
    saude?.marcarConectado(false)
    if(relogioBackup) clearInterval(relogioBackup)
    if(relogioRetencao) clearInterval(relogioRetencao)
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

// O limite e a fila de entrada sobrevivem à troca de socket. A entrada é
// admitida antes de esperar na fila; um toque de turno válido tem prioridade
// sobre mensagens ainda pendentes, sem reentrar num comando em execução.
const limiteUsuarios = criarLimiteComandos()
const filaEntrada = criarFilaEnvios({ somenteGrupos:false })
let sockAtual
saude = criarSaude()
await saude.pronto
relogioBackup = iniciarBackups({
    diretorio: diretorioBackupsPadrao() ? (process.env.MONARCAS_BACKUP_DIR || diretorioBackupsPadrao()) : null,
    copiar: copiarBanco
})

// Retenção local proposta: expira memória persistida e contexto RAM.
const expirarIa=()=>{try{limparIaAntiga();expirarConversas()}catch{console.warn('Falha na retenção local da IA.')}}
expirarIa()
relogioRetencao=setInterval(expirarIa,60*60_000)
relogioRetencao.unref?.()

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
    sockAtual = sock
    const tratar = criarTratador(sock, registro, { limiteComandos: limiteUsuarios })
    registrarEventos(sock)

    sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
        if (sock !== sockAtual || encerrando) return
        if (qr) qrcode.generate(qr, { small: true })

        if (connection === 'close') {
            const codigo = lastDisconnect?.error instanceof Boom
                ? lastDisconnect.error.output.statusCode
                : undefined
            const reconectar = codigo !== DisconnectReason.loggedOut
            saude.marcarConectado(false)
            sockAtual = undefined
            console.log('Conexão fechada (código', codigo, ') - reconectando:', reconectar)
            reconexao.caiu({reconectar})
        } else if (connection === 'open') {
            saude.marcarConectado(true)
            reconexao.abriu()
            iniciarLembretes(sock)
            iniciarEnquetes(sock)
            iniciarAvisosEstorno(sock)
            console.log('Monarcas Bot conectado!')
            devolverPendentes(sock).then((n) => { if (n) console.log(`${n} aposta(s) de partidas interrompidas devolvida(s)`) }).catch((e) => console.error('Erro ao devolver apostas:', e))
            aquecerGrupos(sock).then((n) => console.log(`${n} grupos em cache`)).catch((e) => console.warn('Não consegui aquecer o cache dos grupos:', e.message))
        }
    })

    sock.ev.on('creds.update', saveCreds)

    // Um comando em execução por chat, com prioridade aos toques válidos da vez.
    sock.ev.on('messages.upsert', ({ messages, type }) => {
        if (type !== 'notify' || sock !== sockAtual || encerrando) return
        for (const m of messages) {
            // voto em enquete: o bot conta (a biblioteca não decifra mais) e não precisa passar pelo tratador
            if (m.message?.pollUpdateMessage) {
                try { registrarVoto(sock, m) } catch (erro) { console.error('Erro ao registrar voto:', erro.message) }
                continue
            }
            const chat = m.key?.remoteJid
            if (!chat) continue
            let admissao
            try { admissao = tratar.admitir(m) } catch { continue }
            if (!admissao.permitido) continue
            const recebido = Date.now()
            filaEntrada(chat, async () => {
                if (sock !== sockAtual || encerrando) return
                const espera = Date.now() - recebido
                const viagem = m.messageTimestamp ? recebido - Number(m.messageTimestamp) * 1000 : 0
                if (espera > 1500 || viagem > 5000) console.warn(`[lento] mensagem esperou ${(espera / 1000).toFixed(1)}s na fila do chat; chegou ${(viagem / 1000).toFixed(1)}s depois de enviada`)
                await tratar(m)
            }, {prioritario: Boolean(admissao.toque)}).catch(() => console.error('Erro ao tratar mensagem ou fila do chat cheia.'))
        }
    })
}

reconexao = criarReconexao(conectar, {
    aoErro: () => { saude.marcarConectado(false); console.warn('Conexão indisponível; nova tentativa com backoff.') }
})
await reconexao.iniciar()
