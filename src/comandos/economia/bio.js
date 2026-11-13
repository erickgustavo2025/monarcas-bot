import { obterUsuario, definirBio } from '../../banco.js'

export default {
    nome: 'bio',
    apelidos: ['setbio'],
    descricao: 'Define a frase que aparece no seu perfil (até 60 caracteres)',
    uso: 'bio sua frase',
    cooldown: 10,

    async executar(ctx) {
        obterUsuario(ctx.usuarioId, ctx.nome)
        const bio = ctx.texto.replace(/^\S+\s*/, '').trim().replace(/\s+/g, ' ')
        if (!bio) return ctx.responder(`💭 Escreve sua frase: *${ctx.config.prefixo}bio Rei do grupo*`)
        if (bio.length > 60) return ctx.responder('💭 Máximo de 60 caracteres.')
        definirBio(ctx.usuarioId, bio)
        await ctx.responder('✅ Bio atualizada! Veja em *!perfil*.')
    }
}
