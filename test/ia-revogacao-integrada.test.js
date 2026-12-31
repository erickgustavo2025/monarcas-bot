import test from 'node:test'
import assert from 'node:assert/strict'
import { banco, registro } from './apoio.js'
import { criarTratador } from '../src/tratador.js'
import { aceitarIa, avisoPrivacidade, consentiuIds } from '../src/privacidade-ia.js'
import { registrarMensagem, conversaRecente } from '../src/conversa.js'

const controle=(...ids)=>({idsDoUsuario:ids,config:{prefixo:'!'}})
function consentir(...ids){const ctx=controle(...ids);avisoPrivacidade(ctx);assert.equal(aceitarIa(ctx),true)}
function fixture(jid, id, alt, texto){
    return {key:{remoteJid:jid, participant:id, participantAlt:alt, id:'entrada-'+Math.random()},message:{conversation:texto},pushName:'Fixture',messageTimestamp:Date.now()/1000}
}
function maquina(opcoes={}){
    const saidas=[]
    const sock={user:{id:'999@lid'},sendMessage:async(j,c)=>{saidas.push([j,c.text]);return {key:{id:'out'+saidas.length}}}}
    return {tratar:criarTratador(sock,registro,opcoes),saidas}
}

test('saída no ingresso, antes de fila, moderação e limite, revoga par e só o par',async()=>{
    for(const modo of ['normal','silenciado','bot_off']){
        const n=['normal','silenciado','bot_off'].indexOf(modo)+1
        const chat=n+'77@g.us',lid=n+'110@lid',pn=n+'220@s.whatsapp.net', outro=n+'330@lid'
        banco.salvarConfigGrupo(chat,'ia_ativa','1');consentir(lid,pn);consentir(outro)
        banco.lembrarFato(lid,'legado A');banco.lembrarFato(pn,'legado B')
        registrarMensagem(chat,'Pessoa','texto sintético','',[lid])
        if(modo==='silenciado')banco.salvarConfigGrupo(chat,'silenciados',JSON.stringify([lid]))
        if(modo==='bot_off')banco.salvarConfigGrupo(chat,'bot_off','1')
        const {tratar,saidas}=maquina({limiteComandos:{tentar:()=>({permitido:false,avisar:false})}})
        const retirar=fixture(chat,pn,undefined,'- GPT optout')
        retirar.message.extendedTextMessage={contextInfo:{mentionedJid:[outro]}}
        const adm=tratar.admitir(retirar)
        assert.equal(consentiuIds([lid]),false,'a revogação não espera a fila: '+modo)
        assert.equal(consentiuIds([pn]),false)
        assert.equal(consentiuIds([outro]),true)
        assert.deepEqual(banco.memoriasDe(lid),[]);assert.deepEqual(banco.memoriasDe(pn),[])
        assert.equal(conversaRecente(chat),'')
        await adm.aviso
        if(modo!=='normal')assert.deepEqual(saidas,[])
    }
})

test('par legado com UUID compartilhado é revogado sem agrupar pessoas que consentiram no mesmo milissegundo',async()=>{
    const a='88011@lid',b='88022@s.whatsapp.net',c='88033@lid',d='88044@lid'
    const ts=Date.now()
    for(const id of [a,b])banco.salvarConfigGrupo('ia_consentimento',id,'aceito:'+ts+':12345678-1234-4123-8123-1234567890ab')
    for(const id of [c,d])banco.salvarConfigGrupo('ia_consentimento',id,'aceito:'+ts)
    const {tratar}=maquina()
    await tratar(fixture('8@g.us',b,undefined,'!ia sair'))
    assert.equal(consentiuIds([a]),false);assert.equal(consentiuIds([b]),false)
    assert.equal(consentiuIds([c,d]),false,'aceites legados ambíguos exigem novo consentimento')
    await tratar(fixture('8@g.us',c,undefined,'!ia sair'))
    assert.equal(banco.lerConfigGrupo('ia_consentimento',d),'aceito:'+ts,'não toca o registro do terceiro')
})

test('consentimento e perguntas admitidos antes de sair não voltam a valer após novo aceite',async()=>{
    const chat='883@g.us',id='883@lid'
    banco.salvarConfigGrupo(chat,'ia_ativa','1');consentir(id)
    const {tratar}=maquina()
    const antigo=fixture(chat,id,undefined,'!ia consentir'),texto=fixture(chat,id,undefined,'texto antigo do grupo')
    tratar.admitir(antigo);tratar.admitir(texto)
    await tratar(fixture(chat,id,undefined,'!ia sair'))
    await tratar(antigo)
    assert.equal(consentiuIds([id]),false)
    consentir(id);await tratar(texto)
    assert.doesNotMatch(conversaRecente(chat),/texto antigo/)
})

test('saída interrompe requisição real do tratador em voo, sem retry, publicação ou memória após novo aceite',async t=>{
    const chat='887@g.us',lid='887@lid',pn='887@s.whatsapp.net'
    const antes=process.env.GROQ_API_KEY;process.env.GROQ_API_KEY='fixture'
    t.after(()=>{if(antes===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=antes})
    banco.salvarConfigGrupo(chat,'ia_ativa','1');consentir(lid,pn)
    let chamar,liberar,sinal,chamadas=0
    const iniciou=new Promise(r=>chamar=r)
    t.mock.method(globalThis,'fetch',async(_,opts)=>{chamadas++;if(chamadas>1)return {ok:true,json:async()=>({choices:[{message:{content:"obsoleta"}}]})};sinal=opts.signal;chamar();return new Promise(r=>liberar=r)})
    const {tratar,saidas}=maquina()
    const pergunta=tratar(fixture(chat,lid,undefined,'!ia lembra que eu gosto de azul'));await iniciou
    const adm=tratar.admitir(fixture(chat,pn,undefined,'!ia sair'))
    const abortou=sinal.aborted
    consentir(lid,pn);liberar({ok:false,status:503})
    await Promise.all([pergunta,adm.aviso])
    assert.equal(abortou,true);assert.equal(chamadas,1)
    assert.ok(!JSON.stringify(saidas).includes('não respondeu'));assert.deepEqual(banco.memoriasDe(lid),[])
})

test('texto do provedor e memória legada nunca criam/contaminam preferência do autor; preferência pessoal exige comando privado',async t=>{
    const a='889@s.whatsapp.net',b='890@lid',chat='889@g.us'
    const antes=process.env.GROQ_API_KEY;process.env.GROQ_API_KEY='fixture'
    t.after(()=>{if(antes===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=antes})
    const pedidos=[]
    t.mock.method(globalThis,'fetch',async(_,o)=>{pedidos.push(o.body);return{ok:true,json:async()=>({choices:[{message:{content:'Oi! [[lembrar: CANARIO_DO_OUTRO]]'}}]})}})
    const {tratar,saidas}=maquina({limiteComandos:{tentar:()=>({permitido:true})}})
    const mandar=(jid,txt)=>tratar(fixture(jid,a,undefined,txt))
    consentir(a);consentir(b);banco.salvarConfigGrupo(chat,'ia_ativa','1')
    banco.lembrarFato(a,'LEGADO_NAO_ATRIBUIDO')
    registrarMensagem(chat,'Outra pessoa','CANARIO_DO_OUTRO','',[b])
    await mandar(chat,'!ia lembra que eu gosto de azul')
    assert.ok(!banco.memoriasDe(a).includes('CANARIO_DO_OUTRO'))
    await mandar(chat,'!ia lembrar estilo detalhado')
    await mandar(a,'!ia memoria')
    assert.doesNotMatch(saidas.at(-1)[1],/CANARIO|LEGADO|detalhado/i)
    await mandar(a,'!ia lembrar estilo detalhado')
    await mandar(a,'!ia memoria');assert.match(saidas.at(-1)[1],/detalhado/i)
    await mandar(a,'!ia conte uma história')
    assert.match(pedidos.at(-1),/detalhado/);assert.doesNotMatch(pedidos.at(-1),/CANARIO|LEGADO/)
    await mandar(a,'!ia sair');consentir(a)
    await mandar(a,'!ia memoria');assert.doesNotMatch(saidas.at(-1)[1],/detalhado/i)
})

test('par observado depois do aceite não concede acesso; sai por qualquer ID sem gravar identificação de não participantes',async()=>{
    const chat='891@g.us',lid='891001@lid',pn='891002@s.whatsapp.net'
    const {tratar}=maquina()
    tratar.admitir(fixture(chat,'891003@lid','891004@s.whatsapp.net','sem consentimento'))
    assert.equal(banco.lerConfigGrupo('ia_par_revogacao','891003@lid'),undefined)
    consentir(lid)
    tratar.admitir(fixture(chat,lid,pn,'mensagem com par verificado'))
    assert.equal(consentiuIds([pn]),false)
    await tratar(fixture(chat,pn,undefined,'!ia sair'))
    assert.equal(consentiuIds([lid]),false)
    // O aceite só de uma representação não concede automaticamente ao par.
    consentir(pn);assert.equal(consentiuIds([lid]),false)
    await tratar(fixture(chat,lid,undefined,'!ia sair'));assert.equal(consentiuIds([pn]),false)
})

test('reassociação atestada pelo transporte falha fechada e não transfere preferências do antigo titular',async()=>{
    const chat='892@g.us',lid='892001@lid',outro='892002@lid',pn='892003@s.whatsapp.net'
    consentir(lid,pn);banco.salvarPreferenciaIa(pn,'estilo','breve')
    const {tratar}=maquina()
    tratar.admitir(fixture(chat,outro,pn,'nova associação do envelope'))
    assert.equal(consentiuIds([lid]),false);assert.equal(consentiuIds([pn]),false);assert.equal(consentiuIds([outro]),false)
    assert.equal(aceitarIa(controle(outro,pn)),false,'exige novo aviso para o novo vínculo')
    assert.deepEqual(banco.preferenciasIa(pn),[])
})

test('opt-out não aceita como remetente o chat alternativo, citação ou menção num grupo',async()=>{
    const chat='893@g.us',lid='893001@lid',alvo='893002@s.whatsapp.net'
    consentir(lid);consentir(alvo)
    const m=fixture(chat,lid,undefined,'!ia sair')
    m.key.remoteJidAlt=alvo
    m.message={extendedTextMessage:{text:'!ia sair',contextInfo:{participant:alvo,mentionedJid:[alvo]}}}
    const {tratar}=maquina();await tratar(m)
    assert.equal(consentiuIds([alvo]),true);assert.equal(consentiuIds([lid]),false)
})

test('revogar um autor do contexto interrompe o provedor do outro autor, mas não retira seu consentimento',async t=>{
    const chat='894@g.us',a='894001@lid',b='894002@lid',bp='894003@s.whatsapp.net'
    const antes=process.env.GROQ_API_KEY;process.env.GROQ_API_KEY='fixture'
    t.after(()=>{if(antes===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=antes})
    consentir(a);consentir(b,bp);banco.salvarConfigGrupo(chat,'ia_ativa','1')
    registrarMensagem(chat,'Outro autor','contexto fictício','',[b])
    const {tratar,saidas}=maquina()
    let sinal,chamadas=0,notificar
    const iniciou=new Promise(ok=>notificar=ok)
    t.mock.method(globalThis,'fetch',async(_,opts)=>{
        chamadas++;sinal=opts.signal;assert.match(opts.body,/contexto fictício/)
        notificar()
        return new Promise((_,falhar)=>sinal.addEventListener('abort',()=>falhar(new Error('requisicao cancelada')),{once:true}))
    })
    const pergunta=tratar(fixture(chat,a,undefined,'!ia pergunta de teste'))
    await iniciou;await tratar(fixture(chat,bp,undefined,'!ia sair'))
    assert.equal(sinal.aborted,true);await pergunta
    assert.equal(chamadas,1);assert.equal(consentiuIds([a]),true)
    assert.ok(!saidas.some(([,t])=>t?.includes('não respondeu')))
})


test('par recém-descoberto com consentimentos divergentes exige novo aceite sem aproveitar dados de terceiros',async()=>{
    const chat='895@g.us',lid='895001@lid',pn='895002@s.whatsapp.net'
    consentir(lid);consentir(pn);banco.salvarPreferenciaIa(pn,'estilo','breve')
    const {tratar}=maquina()
    tratar.admitir(fixture(chat,lid,pn,'primeiro envelope com este par'))
    assert.equal(consentiuIds([lid,pn]),false)
    assert.deepEqual(banco.preferenciasIa(pn),[])
    assert.equal(aceitarIa(controle(lid,pn)),false)
    consentir(lid,pn);assert.equal(consentiuIds([lid,pn]),true)
})
