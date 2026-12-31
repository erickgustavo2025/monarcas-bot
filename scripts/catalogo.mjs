// O README reflete exatamente o registro de comandos do runtime.
// Não abre socket nem usa banco/credenciais reais durante a geração.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.env.MONARCAS_DB = ':memory:'
const { carregarComandos } = await import('../src/carregador.js')
const { categorias, config } = await import('../src/config.js')
const { lista, comandos } = await carregarComandos()

const arquivo = fileURLToPath(new URL('../README.md', import.meta.url))
const original = readFileSync(arquivo, 'utf8')
const inicio = original.indexOf('## Comandos\n')
const fim = original.indexOf('## Como adicionar um comando\n', inicio)
if (inicio < 0 || fim < 0) throw Error('Seção de comandos do README não encontrada.')

const campo = valor => String(valor).replace(/\s+/g, ' ').replace(/\|/g, '\\|')
const codigo = valor => '\x60' + campo(valor).replace(/\x60/g, '\\x60') + '\x60'
const vistos = new Map()
for (const cmd of lista) {
    if (!categorias[cmd.categoria] || !cmd.descricao?.trim()) throw Error('Comando sem categoria/descrição: ' + cmd.nome)
    for (const nome of new Set([cmd.nome, ...cmd.apelidos])) {
        if (vistos.has(nome) || comandos.get(nome) !== cmd) throw Error('Nome de comando repetido/inacessível: ' + nome)
        vistos.set(nome, cmd)
    }
}
const linhas = [
    '## Comandos', '',
    `<!-- Catálogo gerado por npm run docs:catalog. Não editar manualmente. -->`,
    '',
    `Prefixo principal: ${codigo(config.prefixo)}. ${lista.length} comandos registrados pelo carregador, listados por categoria. Use ${codigo(config.prefixo + 'ajuda <comando>')} para detalhes.`,
    ''
]
for (const [id, categoria] of Object.entries(categorias)) {
    const cmds = lista.filter(c => c.categoria === id)
    if (!cmds.length) continue
    linhas.push(`### ${categoria.emoji} ${categoria.nome} (${cmds.length})`, '',
        '| Comando | Apelidos | O que faz | Exige |',
        '|---|---|---|---|')
    for (const c of cmds) {
        const requisitos = [c.soGrupo && !c.soAdmin && '👥 grupo', c.soAdmin && '👮 admin', c.botAdmin && '🤖 bot admin'].filter(Boolean)
        linhas.push(`| ${codigo(config.prefixo + (c.uso ?? c.nome))} | ${c.apelidos.map(a => codigo(config.prefixo + a)).join(' ') || '—'} | ${campo(c.descricao)} | ${requisitos.join(', ') || '—'} |`)
    }
    linhas.push('')
}
const esperado = original.slice(0, inicio) + linhas.join('\n') + '\n' + original.slice(fim)
if (process.argv.includes('--check')) {
    if (original !== esperado) {
        console.error('Catálogo desatualizado: rode npm run docs:catalog e inclua README.md.')
        process.exitCode = 1
    } else console.log(`Catálogo conferido: ${lista.length} comandos, ${comandos.size} nomes/apelidos.`)
} else {
    writeFileSync(arquivo, esperado)
    console.log(`Catálogo atualizado: ${lista.length} comandos.`)
}
