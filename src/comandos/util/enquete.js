const MAX_OPCOES = 12 // limite do WhatsApp
const MAX_PERGUNTA = 250
const MAX_OPCAO = 100

// "pergunta | a | b | c" (ou só a pergunta, que vira Sim/Não). -multi no começo deixa votar em várias opções.
export function lerEnquete(texto) {
    let multi = false
    let resto = texto.trim()
    const m = resto.match(/^-(multi|varias|várias)\b\s*/i)
    if (m) { multi = true; resto = resto.slice(m[0].length) }
    const [pergunta, ...opcoes] = resto.split('|').map((p) => p.trim()).filter(Boolean)
    if (!pergunta) return { erro: 'faltou a pergunta' }
    if (pergunta.length > MAX_PERGUNTA) return { erro: `pergunta grande demais (máx. ${MAX_PERGUNTA} caracteres)` }
    const valores = opcoes.length ? opcoes : ['👍 Sim', '👎 Não']
    if (valores.length < 2) return { erro: 'precisa de pelo menos 2 opções' }
    if (valores.length > MAX_OPCOES) return { erro: `no máximo ${MAX_OPCOES} opções` }
    if (valores.some((v) => v.length > MAX_OPCAO)) return { erro: `cada opção pode ter até ${MAX_OPCAO} caracteres` }
    if (new Set(valores.map((v) => v.toLowerCase())).size !== valores.length) return { erro: 'tem opção repetida' }
    return { pergunta, valores, multi }
}

export default {
    nome: 'enquete',
    apelidos: ['votacao', 'poll', 'votar'],
    descricao: 'Cria uma enquete de verdade do WhatsApp. Separe as opções com | (sem opções vira Sim/Não). Com -multi cada um pode votar em várias',
    uso: 'enquete Qual pizza? | Calabresa | Mussarela | Portuguesa',
    cooldown: 10,

    async executar(ctx) {
        const p = ctx.config.prefixo
        const texto = ctx.texto.replace(/^\S+\s*/, '')
        const e = lerEnquete(texto)
        if (e.erro) return ctx.responder(`📊 ${e.erro[0].toUpperCase()}${e.erro.slice(1)}.\nUse: *${p}enquete Qual pizza? | Calabresa | Mussarela*\n_Só a pergunta vira Sim/Não. Com *${p}enquete -multi ...* dá pra votar em várias._`)
        await ctx.enviar({ poll: { name: e.pergunta, values: e.valores, selectableCount: e.multi ? 0 : 1 } })
    }
}
