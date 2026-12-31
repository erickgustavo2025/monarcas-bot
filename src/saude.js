import { createServer } from 'node:http'

// Só um endpoint local, sem nomes, contatos, códigos, segredos ou dados de sessão.
export function criarSaude({porta=Number(process.env.MONARCAS_HEALTH_PORT ?? 8787)}={}) {
    let conectado=false
    const server=createServer((req,res)=>{
        if(req.method!=='GET'||req.url!=='/health') {res.writeHead(404);res.end();return}
        res.writeHead(conectado?200:503,{'Content-Type':'application/json','Cache-Control':'no-store'})
        res.end(JSON.stringify({conectado}))
    })
    const pronto = new Promise((resolve,reject)=>{
        server.once('error',reject)
        server.listen(porta,'127.0.0.1',()=>resolve(server.address().port))
    })
    return {
        pronto,
        marcarConectado(valor){ conectado=Boolean(valor) },
        fechar(){ return new Promise((resolve,reject)=>server.close(erro=>erro?reject(erro):resolve())) }
    }
}
