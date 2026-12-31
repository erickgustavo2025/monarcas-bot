import test from 'node:test'
import assert from 'node:assert/strict'
import { banco, criarGrupo, registro, GRUPO, ADMIN, MEMBRO } from './apoio.js'
import { criarTratador } from '../src/tratador.js'

test('bot desligado não avisa excesso nem consome créditos; admin reativa por alias e prefixo com espaço', async () => {
    const g=criarGrupo()
    g.manterLimites=true
    try {
        assert.match(await g.digitar(ADMIN,'! bot off'),/Bot \*desligado\*/)
        for(let i=0;i<7;i++) assert.equal(await g.digitar(MEMBRO,i%2?'! ping':'- ping'),'[]')
        assert.match(await g.digitar(ADMIN,'! bot'),/desligado/)
        assert.match(await g.digitar(ADMIN,'- ativarbot on'),/Bot \*ligado\*/)
        for(let i=0;i<5;i++) assert.match(await g.digitar(MEMBRO,'!ping'),/pong/i)
        assert.match(await g.digitar(MEMBRO,'!ping'),/Aguarde 3 segundos/)
    }finally{banco.apagarConfigGrupo(GRUPO,'bot_off')}
})

test('silenciado continua sujeito à moderação sem aviso de limite e sem comandos', async () => {
    const g=criarGrupo()
    g.manterLimites=true
    const antes=banco.buscarUsuario(MEMBRO)?.xp ?? 0
    banco.salvarConfigGrupo(GRUPO,'silenciados',JSON.stringify([MEMBRO]))
    try{
        for(let i=0;i<7;i++){
            assert.equal(await g.digitar(MEMBRO,'!ping'),'[]')
            assert.equal(g.apagadas,1,'a moderação não pode ser pulada pela admissão')
        }
        assert.equal(banco.buscarUsuario(MEMBRO)?.xp ?? 0,antes)
        banco.apagarConfigGrupo(GRUPO,'silenciados')
        for(let i=0;i<5;i++) assert.match(await g.digitar(MEMBRO,'!ping'),/pong/i)
    }finally{banco.apagarConfigGrupo(GRUPO,'silenciados')}
})

test('comando admitido enquanto desligado permanece silencioso mesmo se outro comando ligar antes da execução',async()=>{
    const chat='desligado-fixture@g.us'
    const mensagens=[]
    const tratar=criarTratador({user:{id:'999@lid'},sendMessage:async(_jid,c)=>{mensagens.push(c);return{key:{id:'bot'}}}},registro)
    const m={key:{remoteJid:chat,participant:'silencio-fixture@lid',id:'m1'},message:{conversation:'!ping'},messageTimestamp:Date.now()/1000}
    banco.salvarConfigGrupo(chat,'bot_off','1')
    try{
        tratar.admitir(m)
        banco.apagarConfigGrupo(chat,'bot_off')
        await tratar(m)
        assert.deepEqual(mensagens,[])
    }finally{banco.apagarConfigGrupo(chat,'bot_off')}
})

test('bot off também impede contexto de IA em RAM para texto normal já consentido', async()=>{
    const { aceitarIa }=await import('../src/privacidade-ia.js')
    const { conversaRecente }=await import('../src/conversa.js')
    const jid='ia-desligada-fixture@g.us', id='consentido-fixture@lid'
    const mensagens=[]
    const tratar=criarTratador({user:{id:'999@lid'},sendMessage:async(_jid,c)=>{mensagens.push(c);return{key:{id:'bot'}}}},registro)
    banco.salvarConfigGrupo(jid,'ia_ativa','1')
    banco.salvarConfigGrupo('ia_aviso_privacidade',id,'1')
    assert.equal(aceitarIa({idsDoUsuario:[id]}),true)
    banco.salvarConfigGrupo(jid,'bot_off','1')
    try{
        await tratar({key:{remoteJid:jid,participant:id,id:'normal'},message:{conversation:'texto sintético que não deve sair'},messageTimestamp:Date.now()/1000})
        assert.equal(conversaRecente(jid),'')
        assert.deepEqual(mensagens,[])
    } finally {banco.apagarConfigGrupo(jid,'bot_off');banco.apagarConfigGrupo(jid,'ia_ativa')}
})

test('silenciado sem bot admin não alimenta IA nem aciona jogos por texto sem prefixo', async()=>{
    const { aceitarIa }=await import('../src/privacidade-ia.js')
    const { conversaRecente }=await import('../src/conversa.js')
    const chat='silenciado-fixture@g.us', id='silenciado-consentido@lid'
    const mensagens=[]
    let escutadas=0
    const sock={user:{id:'999@lid'},sendMessage:async(_,c)=>{mensagens.push(c)},groupMetadata:async()=>({
        id:chat,subject:'Fixture',participants:[{id},{id:'999@lid'}]})}
    const tratar=criarTratador(sock,{comandos:new Map(),lista:[{escutar:async()=>{escutadas++;return true}}]})
    banco.salvarConfigGrupo(chat,'ia_ativa','1')
    banco.salvarConfigGrupo(chat,'silenciados',JSON.stringify([id]))
    banco.salvarConfigGrupo('ia_aviso_privacidade',id,'1')
    assert.equal(aceitarIa({idsDoUsuario:[id]}),true)
    try{
        await tratar({key:{remoteJid:chat,participant:id,id:'normal'},message:{conversation:'A'},messageTimestamp:Date.now()/1000})
        assert.equal(escutadas,0)
        assert.equal(conversaRecente(chat),'')
        assert.deepEqual(mensagens,[])
    } finally {banco.apagarConfigGrupo(chat,'silenciados');banco.apagarConfigGrupo(chat,'ia_ativa')}
})

test('resposta guardada na fila é descartada se a autorização mudar antes do envio', async()=>{
    const chat='resposta-fila-fixture@g.us'
    const enviadas=[]
    let liberar, inicio, enfileirada
    const inicioP=new Promise(r=>inicio=r), filaP=new Promise(r=>enfileirada=r)
    const pausa=new Promise(r=>liberar=r)
    let autorizado=true
    const cmd={nome:'fixture-ia',executar:async ctx=>{
        const enviar=ctx.responder('texto sintético protegido',()=>autorizado)
        enfileirada()
        await enviar
    }}
    const sock={user:{id:'999@lid'},sendMessage:async(_,c,opcoes)=>{
        assert.equal(Object.hasOwn(opcoes??{},'permitido'),false)
        enviadas.push(c.text)
        if(c.text==='envio anterior'){inicio();await pausa}
        return {key:{id:String(enviadas.length)}}
    }}
    const tratar=criarTratador(sock,{comandos:new Map([[cmd.nome,cmd]]),lista:[cmd]})
    const primeiro=sock.sendMessage(chat,{text:'envio anterior'})
    await inicioP
    const segundo=tratar({key:{remoteJid:chat,participant:'autor-fila@lid',id:'m'},message:{conversation:'!fixture-ia'},messageTimestamp:Date.now()/1000})
    await filaP
    autorizado=false
    liberar()
    await Promise.all([primeiro,segundo])
    assert.ok(!enviadas.includes('texto sintético protegido'))
})
