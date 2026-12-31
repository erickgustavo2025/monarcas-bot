// Sem --aplicar, apenas mostra a contagem. Não lê credenciais nem inicia o bot.
import { DatabaseSync } from 'node:sqlite'
import { planejarInventario, aplicarInventario } from '../src/migracao-inventario.js'

const args=process.argv.slice(2), aplicar=args[0]==='--aplicar', arquivo=args[aplicar?1:0]
if(args.length!==(aplicar?2:1) || !arquivo || arquivo.startsWith('-') || arquivo===':memory:') {
    console.error('Uso: node scripts/migrar-inventario.mjs [--aplicar] CAMINHO.sqlite')
    process.exitCode=2
} else {
    try {
        if(aplicar) console.log(JSON.stringify(aplicarInventario(arquivo)))
        else {
            const db=new DatabaseSync(arquivo,{readOnly:true})
            try { console.log(JSON.stringify(planejarInventario(db))) } finally {db.close()}
        }
    } catch {
        console.error('Não foi possível validar ou concluir a migração do inventário. Nada foi confirmado.')
        process.exitCode=1
    }
}
