import { obterUsuario, mudarMoedas } from '../../banco.js'
import { formatarMoedas, sortear } from '../../util.js'

const TRABALHOS = [
    'entregou pizza de moto 🛵',
    'programou um bot de WhatsApp 🤖',
    'vendeu coxinha na porta da escola 🥟',
    'passeou com os cachorros do vizinho 🐕',
    'consertou o Wi-Fi da tia 📶',
    'fez uma arte pra um cliente 🎨',
    'lavou carros no sol quente 🚗',
    'tocou violão na praça 🎸'
]

export default {
    nome: 'trabalhar',
    apelidos: ['work', 'trampar'],
    descricao: 'Trabalha e ganha entre 80 e 200 moedas (a cada 30 min)',
    cooldown: 30 * 60,

    async executar(ctx) {
        const u = obterUsuario(ctx.usuarioId, ctx.nome)
        const ganho = sortear(80, 200)
        if (!mudarMoedas(ctx.usuarioId, ganho)) return ctx.recusar('💸 Não deu pra concluir o trabalho.')
        ctx.confirmarEfeito()
        const trabalho = TRABALHOS[sortear(0, TRABALHOS.length - 1)]

        await ctx.responder([
            '💼 *TRABALHO FEITO!*',
            '',
            `Você ${trabalho}`,
            `+${formatarMoedas(ganho)}`,
            `💰 Saldo: ${formatarMoedas(u.moedas + ganho)}`
        ].join('\n'))
        await ctx.progredir('trabalho')
    }
}
