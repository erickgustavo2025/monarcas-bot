import { randomInt } from 'node:crypto'

const CARACTERES = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*?'

export default {
    nome: 'senha',
    apelidos: ['password', 'gerarsenha'],
    descricao: 'Gera uma senha forte aleatória (8 a 40 caracteres). Evite usar em contas importantes pelo WhatsApp!',
    uso: 'senha [tamanho]',
    cooldown: 5,

    async executar(ctx) {
        const tamanho = Math.max(8, Math.min(Number(ctx.args[0]) || 16, 40))
        const senha = Array.from({ length: tamanho }, () => CARACTERES[randomInt(CARACTERES.length)]).join('')
        await ctx.responder(`🔐 Senha de ${tamanho} caracteres:\n\n\`\`\`${senha}\`\`\`\n\n_Dica: apague essa mensagem depois de copiar._`)
    }
}
