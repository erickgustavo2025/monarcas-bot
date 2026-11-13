import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const pastaComandos = path.join(path.dirname(fileURLToPath(import.meta.url)), 'comandos')

// Lê todos os arquivos de src/comandos/<categoria>/*.js e registra sozinho.
// Retorna { comandos: Map(nome ou apelido -> comando), lista: [comandos] }
export async function carregarComandos() {
    const comandos = new Map()
    const lista = []

    const arquivos = await readdir(pastaComandos, { recursive: true })
    for (const arquivo of arquivos.filter((a) => a.endsWith('.js')).sort()) {
        const modulo = await import(pathToFileURL(path.join(pastaComandos, arquivo)).href)
        // um arquivo pode exportar um comando (default) e outros parecidos em `extras`
        for (const cmd of [modulo.default, ...(modulo.extras ?? [])]) {
            if (!cmd?.nome || typeof cmd.executar !== 'function') {
                console.warn('Comando ignorado (formato inválido):', arquivo)
                continue
            }
            // categoria = nome da pasta
            cmd.categoria = path.dirname(arquivo)
            cmd.apelidos ??= []

            for (const nome of [cmd.nome, ...cmd.apelidos]) {
                if (comandos.has(nome)) console.warn('Nome de comando repetido:', nome)
                comandos.set(nome, cmd)
            }
            lista.push(cmd)
        }
    }
    return { comandos, lista }
}
