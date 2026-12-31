import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { banco, criarGrupo, ADMIN, MEMBRO } from './apoio.js'

test('MB-063/062 proposta: grupo off, admin, consentimento, opt-out de contexto/citação e tom seguro', async t => {
    const anterior=process.env.GROQ_API_KEY
    process.env.GROQ_API_KEY='somente-fixture-sem-rede'
    t.after(()=>{if(anterior===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=anterior})
    const pedidos=[]
    t.mock.method(globalThis,'fetch',async(_,opts)=>{
        pedidos.push(JSON.parse(opts.body))
        return {ok:true,json:async()=>({choices:[{message:{content:'Resposta fictícia.'}}]})}
    })
    const g=criarGrupo(), chat='privacidade@g.us'
    const dig=(u,txt)=>g.digitar(u,txt,chat)
    const ultimo=()=>JSON.stringify(pedidos.at(-1))
    assert.match(await dig(MEMBRO,'!ia pergunta sem consentimento'), /desligada|consent/i)
    assert.equal(pedidos.length,0)
    assert.match(await dig(MEMBRO,'!ia ligar'), /admin/i)
    assert.equal(pedidos.length,0)
    assert.match(await dig(ADMIN,'!ia ligar'), /ligada/i)
    await dig(MEMBRO,'CANARIO_ANTES_DE_CONSENTIR')
    assert.match(await dig(MEMBRO,'!ia quero testar'), /consent/i)
    assert.equal(pedidos.length,0)
    banco.lembrarFato(ADMIN,'CANARIO_MEMORIA_ANTIGA_SEM_CONSENTIMENTO')
    await dig(ADMIN,'!ia privacidade')
    assert.match(await dig(ADMIN,'!ia consentir'), /consent/i)
    await dig(ADMIN,'!ia pergunta do admin')
    assert.equal(pedidos.length,1)
    assert.ok(!ultimo().includes('CANARIO_ANTES_DE_CONSENTIR'))
    assert.ok(!ultimo().includes('CANARIO_MEMORIA_ANTIGA_SEM_CONSENTIMENTO'))
    assert.match(ultimo(),/tom leve/i)
    await dig(MEMBRO,'!ia privacidade')
    assert.match(await dig(MEMBRO,'!ia consentir'), /consent/i)
    await dig(MEMBRO,'CANARIO_DEPOIS_DO_CONSENTIMENTO')
    await dig(ADMIN,'!ia outra pergunta')
    assert.ok(ultimo().includes('CANARIO_DEPOIS_DO_CONSENTIMENTO'))
    assert.match(await dig(MEMBRO,'!ia sair'), /privacidade|consent|deslig/i)
    await dig(MEMBRO,'CANARIO_APOS_OPT_OUT')
    await g.mandar(ADMIN,{extendedTextMessage:{text:'!ia pergunta com mensagem citada',contextInfo:{participant:MEMBRO,quotedMessage:{conversation:'CANARIO_CITACAO_OPT_OUT'}}}},chat)
    for(const segredo of ['CANARIO_ANTES_DE_CONSENTIR','CANARIO_DEPOIS_DO_CONSENTIMENTO','CANARIO_APOS_OPT_OUT','CANARIO_CITACAO_OPT_OUT']) assert.ok(!ultimo().includes(segredo))
    assert.match(await dig(MEMBRO,'!ia tom casual'),/admin/i)
    await dig(ADMIN,'!ia tom casual')
    await dig(ADMIN,'!ia pergunta tom')
    assert.match(ultimo(),/tom casual/i)
    assert.doesNotMatch(pedidos.at(-1).messages[0].content,/humilhe|do jeito mais cruel|sem dó/i)
    const quantidade=pedidos.length
    await dig(MEMBRO,'!ia nao consenti de novo')
    assert.equal(pedidos.length,quantidade)
    await dig(MEMBRO,'!imagine CANARIO_IMAGEM_OPT_OUT')
    assert.equal(pedidos.length,quantidade)
    await dig(ADMIN,'!ia desligar')
    await dig(ADMIN,'!ia pergunta com grupo desligado')
    assert.equal(pedidos.length,quantidade)
})

test('MB-063 proposta: fatos antigos expiram e opt-out apaga os fatos individuais', async () => {
    const u='4500@lid'
    mock.timers.enable({apis:['Date'],now:Date.parse('2026-10-01T12:00:00Z')})
    try {
        banco.lembrarFato(u,'FATO_SINTETICO_ANTIGO')
        mock.timers.tick(31*24*3600*1000)
        banco.limparIaAntiga()
        assert.deepEqual(banco.memoriasDe(u),[])
        banco.lembrarFato(u,'FATO_SINTETICO_ATUAL')
        const g=criarGrupo()
        await g.digitar(u,'!ia sair')
        assert.deepEqual(banco.memoriasDe(u),[])
    }finally{mock.timers.reset()}
})

const privacidade=await import('../src/privacidade-ia.js')
const contexto=await import('../src/conversa.js')
const {responderComIA}=await import('../src/ia.js')
const {default:imagine}=await import('../src/comandos/ia/imagine.js')

function pessoaIa(id,jid) {
    const saidas=[]
    const ctx={jid,usuarioId:id,idsDoUsuario:[id],nome:'Pessoa fictícia',config:{prefixo:'!'},m:{message:{}},
        responder:async x=>{saidas.push(x);return{}},reagir:async()=>{}}
    const consentir=()=>{privacidade.avisoPrivacidade(ctx);assert.equal(privacidade.aceitarIa(ctx),true)}
    const revogar=()=>{privacidade.sairDaIa(ctx);contexto.esquecerPessoa(ctx.idsDoUsuario)}
    consentir()
    return {ctx,saidas,consentir,revogar}
}

test('MB-063 não repete contexto revogado nem entrega resposta derivada, mesmo com reconsentimento no mesmo instante',async t=>{
    const anterior=process.env.GROQ_API_KEY
    process.env.GROQ_API_KEY='somente-fixture'
    t.after(()=>{if(anterior===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=anterior})
    t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-10-02T12:00:00Z')})
    const chat='corrida-ia@g.us'
    banco.salvarConfigGrupo(chat,'ia_ativa','1')
    const a=pessoaIa('5000@lid',chat),b=pessoaIa('5001@lid',chat)
    let falhar=true,pedidos=[]
    t.mock.method(globalThis,'fetch',async(_,opts)=>{
        pedidos.push(JSON.parse(opts.body))
        if(pedidos.length===1){
            b.revogar();b.consentir()
            if(falhar)return {ok:false,status:503}
        }
        return {ok:true,json:async()=>({choices:[{message:{content:'RESPOSTA_DERIVADA_FICTICIA'}}]})}
    })
    contexto.registrarMensagem(chat,b.ctx.nome,'CONTEXTO_FICTICIO_REVOGADO','',b.ctx.idsDoUsuario)
    await responderComIA(a.ctx,'pergunta fictícia')
    assert.match(JSON.stringify(pedidos[0]),/CONTEXTO_FICTICIO_REVOGADO/)
    assert.equal(pedidos.length,1,'sem retry com conteúdo revogado')
    assert.deepEqual(a.saidas,[],'sem resposta obsoleta')
    pedidos=[];falhar=false
    contexto.registrarMensagem(chat,b.ctx.nome,'CONTEXTO_FICTICIO_REVOGADO','',b.ctx.idsDoUsuario)
    await responderComIA(a.ctx,'segunda pergunta fictícia')
    assert.equal(pedidos.length,1)
    assert.deepEqual(a.saidas,[],'sem entrega de resposta derivada depois de revogação')
})

test('MB-063 imagine descarta pedido enfileirado revogado e resposta/falha de pedido em voo',async t=>{
    t.mock.timers.enable({apis:['Date','setTimeout'],now:Date.parse('2026-10-03T12:00:00Z')})
    const chat='corrida-imagem@g.us'
    banco.salvarConfigGrupo(chat,'ia_ativa','1')
    const a=pessoaIa('5100@lid',chat),b=pessoaIa('5101@lid',chat)
    a.ctx.texto='!imagine PRIMEIRO';b.ctx.texto='!imagine SEGUNDO'
    let liberar,urls=[]
    const imagem={ok:true,headers:{get:()=> 'image/png'},arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer}
    t.mock.method(globalThis,'fetch',async url=>{
        urls.push(url)
        if(urls.length===1)return new Promise(resolve=>{liberar=resolve})
        return imagem
    })
    await imagine.executar(a.ctx)
    await imagine.executar(b.ctx)
    assert.equal(urls.length,1)
    a.revogar();a.consentir()
    b.revogar();b.consentir()
    liberar({ok:false,status:500})
    await new Promise(setImmediate)
    t.mock.timers.tick(46_000)
    await new Promise(setImmediate)
    assert.equal(urls.length,1,'não transmite item antigo após reconsentir')
    assert.equal(a.saidas.length,1,'não responde erro a consentimento vencido')
    assert.equal(b.saidas.length,1,'não entrega imagem antiga')
})

test('MB-063 bot_off e silenciamento interrompem retry de pergunta já iniciada e impedem captura',async t=>{
    const anterior=process.env.GROQ_API_KEY
    process.env.GROQ_API_KEY='somente-fixture'
    t.after(()=>{if(anterior===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=anterior})
    const chat='ia-bloqueada@g.us'
    banco.salvarConfigGrupo(chat,'ia_ativa','1')
    const a=pessoaIa('5200@lid',chat),b=pessoaIa('5201@lid',chat)
    let modo='silenciar',pedidos=[]
    t.mock.method(globalThis,'fetch',async(_,opts)=>{
        pedidos.push(JSON.parse(opts.body))
        if(pedidos.length===1){
            if(modo==='silenciar')banco.salvarConfigGrupo(chat,'silenciados',JSON.stringify(b.ctx.idsDoUsuario))
            else if(modo==='bot_off')banco.salvarConfigGrupo(chat,'bot_off','1')
            else banco.salvarConfigGrupo(chat,'silenciados',JSON.stringify(a.ctx.idsDoUsuario))
            return {ok:false,status:503}
        }
        return {ok:true,json:async()=>({choices:[{message:{content:'Resposta indevida'}}]})}
    })
    contexto.registrarMensagem(chat,b.ctx.nome,'CONTEXTO_MUDO','',b.ctx.idsDoUsuario)
    await responderComIA(a.ctx,'pergunta')
    assert.equal(pedidos.length,1,'não repete contexto de autor agora silenciado')
    assert.deepEqual(a.saidas,[])
    contexto.registrarMensagem(chat,b.ctx.nome,'SILENCIADO_NAO_CAPTURAR','',b.ctx.idsDoUsuario)
    assert.doesNotMatch(contexto.conversaRecente(chat),/CONTEXTO_MUDO|SILENCIADO_NAO_CAPTURAR/)
    banco.apagarConfigGrupo(chat,'silenciados')
    pedidos=[];modo='bot_off'
    await responderComIA(a.ctx,'pergunta bot_off')
    assert.equal(pedidos.length,1)
    assert.deepEqual(a.saidas,[])
    contexto.registrarMensagem(chat,b.ctx.nome,'BOT_OFF_NAO_CAPTURAR','',b.ctx.idsDoUsuario)
    assert.equal(contexto.conversaRecente(chat),'')
    banco.apagarConfigGrupo(chat,'bot_off')
    pedidos=[];modo='silenciar-solicitante'
    await responderComIA(a.ctx,'pergunta silenciado')
    assert.equal(pedidos.length,1)
    assert.deepEqual(a.saidas,[])
})
