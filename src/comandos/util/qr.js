import QRCode from 'qrcode'

export default {
    nome: 'qr',
    apelidos: ['qrcode'],
    descricao: 'Gera um QR code a partir de um texto ou link',
    uso: 'qr texto',
    cooldown: 5,

    async executar(ctx) {
        const texto = ctx.texto.replace(/^\S+\s*/, '').trim()
        if (!texto) return ctx.responder(`📱 Use: *${ctx.config.prefixo}qr https://meusite.com*`)
        if (texto.length > 500) return ctx.responder('📱 Texto grande demais (máx. 500 caracteres).')
        const png = await QRCode.toBuffer(texto, { width: 600, margin: 2 })
        await ctx.responder({ image: png, caption: '📱 Aqui está seu QR code!' })
    }
}
