// O Pollinations (gratuito) só aceita 1 imagem a cada 45s por conexão de internet: esse limite vale pro
// BOT INTEIRO (todas as pessoas e grupos), então o controle é global, não por usuário.
const INTERVALO = 46_000
let liberaEm = 0 // quando o gerador pode ser usado de novo
let gerando = false

const segundos = (ms) => Math.max(1, Math.ceil(ms / 1000))

export default {
    nome: 'imagine',
    apelidos: ['imagem-ia', 'gerarimagem', 'ia-img'],
    descricao: 'Gera uma imagem por inteligência artificial a partir de um texto. O gerador gratuito aceita 1 imagem a cada ~45s pro bot todo, então pode pedir pra esperar. Em inglês costuma sair melhor',
    uso: 'imagine um gato astronauta na lua',
    async executar(ctx) {
        const prompt = ctx.texto.replace(/^\S+\s*/, '').trim()
        if (!prompt) return ctx.responder(`🎨 Descreva a imagem: *${ctx.config.prefixo}imagine um gato astronauta na lua*`)
        if (prompt.length > 200) return ctx.responder('🎨 Descrição grande demais (máx. 200 caracteres).')

        if (gerando || Date.now() < liberaEm) {
            const falta = gerando ? 20_000 : liberaEm - Date.now()
            return ctx.responder(`🎨 O gerador de imagens é gratuito e só faz *1 imagem a cada 45s* pro bot inteiro, e tem alguém usando agora.\n⏳ Tenta de novo em *${segundos(falta)}s*.`)
        }

        gerando = true
        liberaEm = Date.now() + INTERVALO // já reserva o intervalo, mesmo se o pedido falhar
        ctx.reagir('🎨').catch(() => {})
        try {
            const r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&nologo=true&seed=${Math.floor(Math.random() * 1e6)}`, {
                signal: AbortSignal.timeout(45_000), headers: { 'user-agent': 'MonarcasBot/1.0' }
            })
            if (r.status === 402 || r.status === 429) {
                // o serviço diz quanto falta: "Retry after 39s"
                const corpo = await r.text().catch(() => '')
                const espera = Number(corpo.match(/retry after (\d+)s/i)?.[1] ?? 45) + 1
                liberaEm = Date.now() + espera * 1000
                return ctx.responder(`🎨 Limite do gerador gratuito atingido (1 imagem a cada 45s). ⏳ Tenta de novo em *${espera}s*.`)
            }
            if (!r.ok) throw new Error(`HTTP ${r.status}`)
            const tipo = r.headers.get('content-type') ?? ''
            if (!tipo.startsWith('image/')) throw new Error(`resposta não é imagem (${tipo})`)
            const imagem = Buffer.from(await r.arrayBuffer())
            if (imagem.length > 8 * 1024 * 1024) throw new Error('imagem grande demais')
            await ctx.responder({ image: imagem, caption: `🎨 _${prompt}_` })
        } catch (erro) {
            console.error('Erro no !imagine:', erro.message)
            liberaEm = Date.now() + 10_000 // falha de rede: tenta de novo logo
            await ctx.responder(erro.name === 'TimeoutError' ? '🎨 O gerador demorou demais (mais de 45s). Tenta de novo daqui a pouco.' : '🎨 O gerador de imagens falhou agora. Tenta de novo daqui a pouco.')
        } finally {
            gerando = false
        }
    }
}
