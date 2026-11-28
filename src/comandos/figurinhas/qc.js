import sharp from 'sharp'
import { comMetadados } from '../../figurinha.js'
import { buscarBuffer } from '../../http.js'
import { quebrar } from '../../util.js'
import { buscarUsuario } from '../../banco.js'
import { contextInfoDe } from '../../mensagem.js'

const MAX = 200
const CORES = ['#ff6b6b', '#feca57', '#1dd1a1', '#48dbfb', '#ff9ff3', '#a29bfe', '#fd9644', '#26de81']
const escapar = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const corDe = (texto) => CORES[[...texto].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES.length]

// Balão de conversa (estilo WhatsApp escuro) com foto, nome e texto. Retorna um PNG de até 512x512.
async function desenhar({ nome, texto, avatar }) {
    const largura = 512; const lado = 84; const bolhaX = 14 + lado + 12
    const linhas = quebrar(texto, 22).slice(0, 9)
    const altura = Math.max(lado + 28, 66 + linhas.length * 34 + 22)
    const cor = corDe(nome)
    const svg = `<svg width="${largura}" height="${altura}" xmlns="http://www.w3.org/2000/svg">
        <rect x="${bolhaX}" y="8" width="${largura - bolhaX - 8}" height="${altura - 16}" rx="22" fill="#1f2c34"/>
        <polygon points="${bolhaX},34 ${bolhaX - 14},44 ${bolhaX},58" fill="#1f2c34"/>
        <text x="${bolhaX + 20}" y="44" font-family="DejaVu Sans, sans-serif" font-weight="bold" font-size="25" fill="${cor}">${escapar([...nome].slice(0, 20).join(''))}</text>
        ${linhas.map((l, i) => `<text x="${bolhaX + 20}" y="${84 + i * 34}" font-family="DejaVu Sans, sans-serif" font-size="27" fill="#e9edef">${escapar(l)}</text>`).join('')}
        ${avatar ? '' : `<circle cx="${14 + lado / 2}" cy="${14 + lado / 2}" r="${lado / 2}" fill="${cor}"/><text x="${14 + lado / 2}" y="${14 + lado / 2 + 16}" font-family="DejaVu Sans, sans-serif" font-weight="bold" font-size="46" text-anchor="middle" fill="#fff">${escapar([...nome][0]?.toUpperCase() ?? '?')}</text>`}
    </svg>`
    let img = sharp(Buffer.from(svg)).png()
    if (avatar) {
        const foto = await sharp(avatar).resize(lado, lado, { fit: 'cover' })
            .composite([{ input: Buffer.from(`<svg width="${lado}" height="${lado}"><circle cx="${lado / 2}" cy="${lado / 2}" r="${lado / 2}" fill="#fff"/></svg>`), blend: 'dest-in' }]).png().toBuffer()
        img = sharp(await img.toBuffer()).composite([{ input: foto, left: 14, top: 14 }]).png()
    }
    return img.toBuffer()
}

export default {
    nome: 'qc',
    apelidos: ['quote', 'balao', 'citacao'],
    descricao: 'Cria uma figurinha de balão de conversa (foto, nome e texto). Use com um texto ou respondendo uma mensagem de alguém',
    uso: 'qc texto  |  (respondendo) qc',
    cooldown: 8,
    async executar(ctx) {
        let texto = ctx.texto.replace(/^\S+\s*/, '').trim()
        const citada = contextInfoDe(ctx.m.message)?.quotedMessage
        const textoCitado = citada?.conversation || citada?.extendedTextMessage?.text || citada?.imageMessage?.caption || citada?.videoMessage?.caption || ''

        // quem aparece no balão: o autor da mensagem respondida, ou você mesmo se escreveu o texto
        let jid = ctx.m.key.participant || ctx.m.key.remoteJid
        let nome = ctx.nome
        if (!texto && textoCitado) {
            texto = textoCitado
            const [alvo] = ctx.ehGrupo ? await ctx.alvos() : []
            if (alvo) { jid = alvo.jid; nome = buscarUsuario(alvo.usuarioId)?.nome ?? `+${alvo.jid.split('@')[0]}` }
        }
        if (!texto) return ctx.responder(`💬 Escreva um texto (*${ctx.config.prefixo}qc bom dia!*) ou responda a mensagem de alguém com *${ctx.config.prefixo}qc*.`)
        if (texto.length > MAX) return ctx.responder(`💬 Texto grande demais (máx. ${MAX} caracteres).`)

        let avatar
        try { avatar = (await buscarBuffer(await ctx.sock.profilePictureUrl(jid, 'image'), { maxBytes: 3 * 1024 * 1024 })).buffer } catch { /* sem foto ou privada: desenha a inicial */ }

        const balao = await desenhar({ nome, texto, avatar })
        const webp = await sharp(balao).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 85 }).toBuffer()
        await ctx.responder({ sticker: comMetadados(webp, ctx.config.pacoteFigurinha, ctx.config.autorFigurinha) })
    }
}
