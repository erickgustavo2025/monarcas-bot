// Usado pelo Docker; somente requisição de loopback, sem acessar o WhatsApp.
import http from 'node:http'
const porta=Number(process.env.MONARCAS_HEALTH_PORT??8787)
const req=http.get({hostname:'127.0.0.1',port:porta,path:'/health',timeout:2000},res=>{
    res.resume()
    res.once('end',()=>process.exit(res.statusCode===200?0:1))
})
req.once('error',()=>process.exit(1))
req.once('timeout',()=>req.destroy())
