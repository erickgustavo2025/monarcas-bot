import { ehDono } from '../../dono.js'
import { ligarGpu, desligarGpu, estadoGpu } from '../../gpu.js'

export default {
    nome: 'gpu',
    apelidos: ['kaggle', 'gpuligar'],
    descricao: 'Liga ou desliga a GPU do Kaggle (Juggernaut XL carregado). Só o dono do bot. Desliga sozinha por inatividade e quando o bot encerra',
    uso: 'gpu ligar|desligar|status',
    cooldown: 3,
    async executar(ctx) {
        if (!ehDono(ctx)) return ctx.responder(`🔒 Só o dono do bot usa isso. (Quem manda no bot: *${ctx.config.prefixo}dono CODIGO*, com o código do terminal.)`)
        const p = ctx.config.prefixo
        const sub = ctx.args[0]?.toLowerCase() ?? 'status'
        const e = estadoGpu()

        if (sub === 'ligar') {
            if (e.fase !== 'desligada') return ctx.responder(`🖥️ A GPU já está *${e.fase}*. Veja *${p}gpu status*.`)
            try {
                await ctx.responder('🖥️ Ligando a GPU do Kaggle... Abro o túnel, mando a sessão e ela carrega o modelo (costuma levar de 3 a 6 minutos, e o Kaggle às vezes demora a começar). Aviso quando estiver pronta.')
                await ligarGpu({ avisar: (texto) => ctx.enviar(texto) })
            } catch (erro) {
                console.error('Erro ao ligar a GPU:', erro.message)
                await ctx.responder(`❌ Não consegui ligar a GPU: ${erro.message}`)
            }
            return
        }
        if (sub === 'desligar' || sub === 'parar') {
            if (e.fase === 'desligada') return ctx.responder('🖥️ A GPU já está desligada.')
            await ctx.responder('🔌 Desligando a GPU...')
            return desligarGpu('pedido do dono')
        }
        const texto = {
            desligada: '🔌 *Desligada.* Use *!gpu ligar*. O !imagine usa o Pollinations.',
            iniciando: `⏳ *Iniciando* há ${e.minutos} min (carregando o modelo no Kaggle).`,
            pronta: `🟢 *Pronta* há ${e.minutos} min · ${e.geradas} imagem(ns) · fila ${e.fila} · parada há ${e.ociosoMin} min\n_Modelo: ${e.modelo}_`,
            desligando: '⏳ Desligando...'
        }[e.fase]
        await ctx.responder(`🖥️ ${texto}`)
    }
}
