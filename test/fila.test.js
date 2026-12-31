import test from 'node:test'
import assert from 'node:assert/strict'
import { Boom } from '@hapi/boom'
import { banco } from './apoio.js'

const { entregarLembretes } = await import('../src/lembretes.js')
const { entregarResultados } = await import('../src/enquetes.js')
const HORA = 3600 * 1000

// erros iguais aos que o Baileys levanta
const proibido = () => new Boom('forbidden', { data: 403 })
const semConexao = () => new Boom('Connection Closed', { statusCode: 428 })

function sockCom(erros) {
    const enviadas = []
    return { enviadas, sendMessage: async (jid, c) => { if (erros[jid]) throw erros[jid](); enviadas.push([jid, c.text]) } }
}
const lembrar = (jid, texto, atraso = 1000) => banco.criarLembrete({ jid, usuario: 'fila@lid', mencao: '1@lid', quando: Date.now() - atraso, texto })
const naFila = () => banco.lembretesDe('fila@lid').map((l) => l.texto)
const limpar = () => banco.apagarLembretesDe('fila@lid')

test('lembrete num grupo de onde o bot saiu é descartado e o próximo chega na mesma hora', async () => {
    limpar(); lembrar('fora@g.us', 'perdido', 2000); lembrar('ok@g.us', 'chega')
    const sock = sockCom({ 'fora@g.us': proibido })
    await entregarLembretes(sock)
    assert.equal(sock.enviadas.length, 1)
    assert.match(sock.enviadas[0][1], /chega/)
    assert.deepEqual(naFila(), [])
})

test('sem conexão a fila inteira espera, mesmo o que já passou de 24 horas', async () => {
    limpar(); lembrar('a@g.us', 'velho', 30 * HORA); lembrar('b@g.us', 'novo')
    await entregarLembretes(sockCom({ 'a@g.us': semConexao, 'b@g.us': semConexao }))
    assert.deepEqual(naFila(), ['velho', 'novo'])
    const sock = sockCom({})
    await entregarLembretes(sock)
    assert.equal(sock.enviadas.length, 2)
    assert.deepEqual(naFila(), [])
})

test('erro desconhecido não trava os outros: tenta de novo e desiste depois de 24 horas', async () => {
    limpar(); lembrar('x@g.us', 'recente', 2000); lembrar('x@g.us', 'antigo', 25 * HORA); lembrar('ok@g.us', 'chega')
    const sock = sockCom({ 'x@g.us': () => new Error('algo estranho') })
    await entregarLembretes(sock)
    assert.equal(sock.enviadas.length, 1)
    assert.deepEqual(naFila(), ['recente'])
    limpar()
})

test('enquete num grupo proibido não segura o resultado da outra', async () => {
    const criar = (id, jid) => banco.criarEnquete({ id, jid, criador: 'fila@lid', segredo: 'x', pergunta: id, opcoes: ['sim', 'não'], multi: false, fim: Date.now() - 1000 })
    criar('proibida', 'fora@g.us'); criar('normal', 'ok@g.us')
    const parado = sockCom({ 'fora@g.us': semConexao, 'ok@g.us': semConexao })
    await entregarResultados(parado)
    assert.equal(banco.enquetesVencidas().length, 2)
    const sock = sockCom({ 'fora@g.us': proibido })
    await entregarResultados(sock)
    assert.equal(sock.enviadas.length, 1)
    assert.match(sock.enviadas[0][1], /ENQUETE ENCERRADA/)
    assert.equal(banco.enquetesVencidas().length, 0)
})

test('uma página cheia de lembretes com erro temporário não impede a próxima', async () => {
    limpar()
    for(let i=0;i<20;i++) lembrar('falha@g.us', 'falha '+i, 5000+i)
    lembrar('saudavel@g.us','saudavel')
    const sock=sockCom({'falha@g.us':()=>new Error('temporario')})
    await entregarLembretes(sock)
    assert.equal(sock.enviadas.length,1)
    assert.match(sock.enviadas[0][1],/saudavel/)
    assert.equal(naFila().length,20)
    limpar()
})

test('prazo do envio libera outros lembretes e uma resposta tardia não repete o aviso', async () => {
    limpar()
    lembrar('lento@g.us','lento',2000);lembrar('normal@g.us','normal')
    const chamadas=[]
    let soltar
    const sock={sendMessage:(jid,c,o)=>{
        chamadas.push({jid,id:o.messageId})
        if(jid==='lento@g.us') return new Promise(resolve=>{soltar=resolve})
        return Promise.resolve()
    }}
    await entregarLembretes(sock,{timeoutMs:10})
    assert.deepEqual(chamadas.map(c=>c.jid),['lento@g.us','normal@g.us'])
    assert.deepEqual(naFila(),['lento'])
    await entregarLembretes(sock,{timeoutMs:10})
    assert.equal(chamadas.length,2)
    soltar()
    await new Promise(resolve=>setImmediate(resolve))
    assert.deepEqual(naFila(),[])
})

test('erro tardio mantém lembrete e nova tentativa reaproveita ID persistido', async t => {
    limpar()
    let agora=Date.now()
    t.mock.method(Date,'now',()=>agora)
    lembrar('tardio@g.us','pendente')
    const ids=[]
    let falhar
    const sock={sendMessage:(_jid,_c,o)=>{
        ids.push(o.messageId)
        return ids.length===1 ? new Promise((_resolve,reject)=>{falhar=reject}) : Promise.resolve()
    }}
    await entregarLembretes(sock,{timeoutMs:10})
    assert.equal(ids.length,1)
    falhar(new Error('temporario'))
    await new Promise(resolve=>setImmediate(resolve))
    assert.deepEqual(naFila(),['pendente'])
    agora+=61_000
    await entregarLembretes(sock,{timeoutMs:10})
    assert.equal(ids.length,2)
    assert.equal(ids[0],ids[1])
    assert.match(ids[0],/^3EB0[0-9A-F]{18}$/)
    assert.deepEqual(naFila(),[])
})

test('uma página cheia de resultados com erro não impede a enquete saudável',async t=>{
    let agora=Date.now()
    t.mock.method(Date,'now',()=>agora)
    const criar=(id,jid,atraso)=>banco.criarEnquete({id,jid,criador:'fila@lid',segredo:'x',pergunta:id,opcoes:['sim','não'],multi:false,fim:agora-atraso})
    for(let i=0;i<10;i++)criar('cheia-'+i,'falha@g.us',5000+i)
    criar('saudavel','ok@g.us',1000)
    const sock=sockCom({'falha@g.us':()=>new Error('temporario')})
    await entregarResultados(sock)
    assert.equal(sock.enviadas.length,1)
    assert.match(sock.enviadas[0][1],/saudavel/)
    for(let i=0;i<10;i++) {
        const e=banco.buscarEnquete('cheia-'+i)
        assert.equal(e.encerrada,1)
        assert.equal(e.resultado_pendente,1)
    }
    agora+=61_000
    await entregarResultados(sockCom({}))
    for(let i=0;i<10;i++)assert.equal(banco.buscarEnquete('cheia-'+i).resultado_pendente,0)
})

test('fechamento manual e relógio não enviam duas vezes; falha deixa resultado retryável com mesmo ID',async t=>{
    const {encerrar}=await import('../src/enquetes.js')
    let agora=Date.now()
    t.mock.method(Date,'now',()=>agora)
    const criar=(id,fim)=>banco.criarEnquete({id,jid:'ok@g.us',criador:'fila@lid',segredo:'x',pergunta:id,opcoes:['sim','não'],multi:false,fim})
    criar('corrida',agora-1000)
    let soltar
    const chamadas=[]
    const sock={sendMessage:(_jid,_c,o)=>{chamadas.push(o.messageId);return new Promise(resolve=>{soltar=resolve})}}
    const manual=encerrar(sock,banco.buscarEnquete('corrida'),{timeoutMs:10})
    await manual
    await entregarResultados(sock,{timeoutMs:10})
    assert.equal(chamadas.length,1)
    assert.equal(banco.buscarEnquete('corrida').encerrada,1)
    assert.equal(banco.buscarEnquete('corrida').resultado_pendente,1)
    soltar()
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(banco.buscarEnquete('corrida').resultado_pendente,0)
    criar('retry-manual',agora+120000)
    const ids=[]
    const sockRetry={sendMessage:async(_jid,_c,o)=>{ids.push(o.messageId);if(ids.length===1)throw Error('temporario')}}
    assert.equal(await encerrar(sockRetry,banco.buscarEnquete('retry-manual')),'pendente')
    assert.equal(banco.buscarEnquete('retry-manual').resultado_pendente,1)
    agora+=61_000
    await entregarResultados(sockRetry)
    assert.equal(ids.length,2)
    assert.equal(ids[0],ids[1])
    assert.equal(banco.buscarEnquete('retry-manual').resultado_pendente,0)
})

test('enquete só pertence ao próprio chat; votos após prazo ou mais antigos não alteram o placar',async t=>{
    const { registrarVoto }=await import('../src/enquetes.js')
    const { extras }=await import('../src/comandos/util/enquete.js')
    let agora=Date.now()
    t.mock.method(Date,'now',()=>agora)
    banco.criarEnquete({id:'privada-fixture',jid:'a@g.us',criador:'criador@lid',segredo:'x',pergunta:'privada',opcoes:['sim','não'],multi:false,fim:agora+1000})
    assert.equal(banco.salvarVoto('privada-fixture','a@lid',['a@lid'],['opcao1'],agora,'b@g.us'),false)
    assert.equal(banco.salvarVoto('privada-fixture','a@lid',['a@lid'],['opcao2'],agora,'a@g.us'),true)
    assert.equal(banco.salvarVoto('privada-fixture','a@lid',['a@lid'],['opcao1'],agora-1,'a@g.us'),false)
    assert.deepEqual(banco.votosDaEnquete('privada-fixture')[0].selecionadas,['opcao2'])
    const respostas=[]
    const ctx={jid:'b@g.us',m:{message:{extendedTextMessage:{contextInfo:{stanzaId:'privada-fixture'}}}},config:{prefixo:'!'},usuarioId:'criador@lid',
        souAdmin:async()=>true,responder:async r=>respostas.push(r),sock:{sendMessage:()=>assert.fail('outro chat')}}
    await extras.find(c=>c.nome==='resultado').executar(ctx)
    await extras.find(c=>c.nome==='encerrar').executar(ctx)
    assert.match(respostas[0],/Não tem enquete/)
    assert.match(respostas[1],/Não achei/)
    assert.equal(banco.buscarEnquete('privada-fixture').encerrada,0)
    agora+=1001
    assert.equal(banco.salvarVoto('privada-fixture','b@lid',['b@lid'],['opcao2'],agora,'a@g.us'),false)
    assert.equal(registrarVoto({}, {key:{remoteJid:'a@g.us'},message:{pollUpdateMessage:{pollCreationMessageKey:{id:'privada-fixture'},vote:{}}}}),false)
    assert.equal(banco.votosDaEnquete('privada-fixture').length,1)
    await entregarResultados(sockCom({}))
})

test('Boom permanente pelo status é descartado, sem depender do texto',async()=>{
    limpar();lembrar('fora@g.us','perdido');lembrar('ok@g.us','chega')
    const sock=sockCom({'fora@g.us':()=>new Boom('erro do destino',{statusCode:403})})
    await entregarLembretes(sock)
    assert.equal(sock.enviadas.length,1)
    assert.deepEqual(naFila(),[])
})
