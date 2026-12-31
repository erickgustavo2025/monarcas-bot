import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, statSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { banco, criarGrupo, registro } from './apoio.js'
import { criarTratador } from '../src/tratador.js'
import { criarFilaEnvios } from '../src/fila-envios.js'
import { entregarLembretes } from '../src/lembretes.js'

test('duas entregas no mesmo grupo: a segunda espera o transporte incerto e não ultrapassa a primeira',async()=>{
    const jid='revisao@g.us',u='fila-revisao@lid', chamadas=[]
    for(const [texto,atraso] of [['lento',100],['saudável',50]]) banco.criarLembrete({jid,usuario:u,mencao:u,quando:Date.now()-atraso,texto})
    let liberar
    const sock={user:{id:'bot@lid'},sendMessage:(_jid,c,o)=>{
        chamadas.push(o.messageId)
        return c.text.includes('lento')?new Promise(r=>{liberar=r}):Promise.resolve({key:{id:'ok'}})
    }}
    criarTratador(sock,registro,{filaEnvios:criarFilaEnvios({prazoTransporteMs:100})})
    try {
        await entregarLembretes(sock,{timeoutMs:25})
        assert.equal(chamadas.length,1)
        await entregarLembretes(sock,{timeoutMs:25})
        assert.equal(chamadas.length,1)
    } finally { liberar?.(); await new Promise(r=>setTimeout(r,10)) }
    assert.equal(chamadas.length,2)
    assert.equal(new Set(chamadas).size,2)
    assert.deepEqual(banco.lembretesDe(u),[])
})

test('as recusas de compra e treino não concedem XP; as execuções válidas concedem',async()=>{
    const g=criarGrupo(), u='5555@lid'
    banco.obterUsuario(u,'Teste')
    const xp=()=>banco.buscarUsuario(u).xp
    for(const [comando,motivo] of [['!comprar inexistente',/Qual item/],['!comprar pocao 2.5',/inteiro/],['!comprar pocao 99',/precisa/],['!treinar',/herói primeiro/]]){
        const antes=xp()
        assert.match(await g.digitar(u,comando),motivo)
        assert.equal(xp(),antes,comando)
    }
    banco.mudarMoedas(u,1000)
    const antes=xp()
    await g.digitar(u,'!comprar pocao')
    assert.ok(xp()>antes)
    await g.digitar(u,'!rpgcriar guerreiro')
    const h=banco.buscarHeroi(u)
    banco.salvarHeroi({...h,energia:0,energia_ts:Date.now()})
    const semEnergia=xp()
    assert.match(await g.digitar(u,'!treinar'),/Sem energia/)
    assert.equal(xp(),semEnergia)
    banco.salvarHeroi({...h,energia:10,energia_ts:Date.now()})
    const {hoje}=await import('../src/missoes.js')
    banco.salvarConfigGrupo('treinos',u+':'+hoje(),10)
    assert.match(await g.digitar(u,'!treinar'),/vezes hoje/)
    assert.equal(xp(),semEnergia)
    banco.salvarConfigGrupo('treinos',u+':'+hoje(),0)
    await g.digitar(u,'!treinar')
    assert.ok(xp()>semEnergia)
})

test('inventário: boot não altera legado, plano sem escrita, snapshot privado prévio, aplicado uma vez e restaurável',()=>{
    const pasta=mkdtempSync(path.join(tmpdir(),'monarcas-migracao-')), arquivo=path.join(pasta,'teste.sqlite')
    const consulta=p=>{const db=new DatabaseSync(p,{readOnly:true});try{return db.prepare('SELECT qtd FROM inventario ORDER BY usuario').all().map(x=>x.qtd)}finally{db.close()}}
    const preparar=()=>{const db=new DatabaseSync(arquivo);db.exec("PRAGMA journal_mode=WAL; CREATE TABLE inventario(usuario TEXT NOT NULL,item TEXT NOT NULL,qtd INTEGER NOT NULL,PRIMARY KEY(usuario,item)); INSERT INTO inventario VALUES('a','i',104.5),('b','i',7.0); CREATE TABLE exemplo(id); INSERT INTO exemplo VALUES(42)");db.close()}
    const cli=(...op)=>JSON.parse(execFileSync(process.execPath,['scripts/migrar-inventario.mjs',...op,arquivo],{encoding:'utf8'}))
    try{
        preparar()
        const boot=spawnSync(process.execPath,['--input-type=module','-e',"await import('./src/banco.js')"],{env:{...process.env,MONARCAS_DB:arquivo},encoding:'utf8'})
        assert.notEqual(boot.status,0)
        assert.deepEqual(consulta(arquivo),[104.5,7])
        assert.equal(cli().pendentes,1)
        assert.deepEqual(consulta(arquivo),[104.5,7])
        assert.ok(!readdirSync(pasta).includes('backups'))
        const r=cli('--aplicar');assert.equal(r.alteradas,1)
        assert.equal(statSync(r.snapshot).mode & 0o777,0o600)
        assert.deepEqual(consulta(r.snapshot),[104.5,7])
        assert.deepEqual(consulta(arquivo),[105,7])
        const restaurado=path.join(pasta,'restaurado.sqlite');copyFileSync(r.snapshot,restaurado)
        assert.deepEqual(consulta(restaurado),[104.5,7])
        const rest=new DatabaseSync(restaurado,{readOnly:true})
        try{assert.equal(rest.prepare('SELECT id FROM exemplo').get().id,42);assert.equal(rest.prepare('PRAGMA integrity_check').get().integrity_check,'ok')}finally{rest.close()}
        assert.equal(cli('--aplicar').alteradas,0)
    }finally{rmSync(pasta,{recursive:true,force:true})}
})

test('timeout mantém o chat bloqueado até o transporte resolver; depois a fila se recupera',async()=>{
    const fila=criarFilaEnvios({prazoTransporteMs:5}), chamados=[]
    let liberar
    const primeira=fila('revisao@g.us',()=>{chamados.push(1);return new Promise(r=>{liberar=r})})
    await new Promise(r=>setImmediate(r))
    const primeiraFalhou=assert.rejects(primeira,erro=>erro.code==='TRANSPORTE_TIMEOUT')
    const segundaFalhou=assert.rejects(fila('revisao@g.us',()=>{chamados.push(2)}),erro=>erro.code==='TRANSPORTE_OCUPADO')
    await Promise.all([primeiraFalhou,segundaFalhou])
    assert.deepEqual(chamados,[1])
    liberar()
    await new Promise(r=>setImmediate(r))
    assert.equal(await fila('revisao@g.us',async()=>{chamados.push(3);return 3}),3)
    assert.deepEqual(chamados,[1,3])
})

test('um envio antigo concluído não libera chat se outra fila ainda tem envio incerto',async()=>{
    const filaA=criarFilaEnvios({prazoTransporteMs:5}), filaB=criarFilaEnvios({prazoTransporteMs:1000})
    let liberarA, liberarB
    const primeiro=filaA('concorrente@g.us',()=>new Promise(r=>{liberarA=r}))
    const segundo=filaB('concorrente@g.us',()=>new Promise(r=>{liberarB=r}))
    await new Promise(r=>setImmediate(r))
    await assert.rejects(primeiro,erro=>erro.code==='TRANSPORTE_TIMEOUT')
    liberarB()
    await segundo
    const nova=filaEnvio=>filaEnvio('concorrente@g.us',async()=>7)
    const filaC=criarFilaEnvios()
    await assert.rejects(nova(filaC),erro=>erro.code==='TRANSPORTE_OCUPADO')
    liberarA()
    await new Promise(r=>setImmediate(r))
    assert.equal(await nova(filaC),7)
})

test('envio sem resposta libera o grupo após a espera, sem repetir nem liberar outro envio incerto', async () => {
    const jid = 'recuperacao@g.us'
    const fila = criarFilaEnvios({ prazoTransporteMs: 5, recuperacaoMs: 20 })
    const nova = criarFilaEnvios({ prazoTransporteMs: 5 })
    let resolverAntigo
    let chamadas = 0
    const antigo = fila(jid, () => {
        chamadas++
        return new Promise(resolve => { resolverAntigo = resolve })
    })
    await assert.rejects(antigo, { code: 'TRANSPORTE_TIMEOUT' })
    await assert.rejects(nova(jid, () => 1), { code: 'TRANSPORTE_OCUPADO' })
    await new Promise(resolve => setTimeout(resolve, 40))
    assert.equal(await fila(jid, () => 2), 2)
    assert.equal(chamadas, 1)
    await assert.rejects(nova(jid, () => new Promise(() => {})), { code: 'TRANSPORTE_TIMEOUT' })
    resolverAntigo()
    await new Promise(resolve => setImmediate(resolve))
    await assert.rejects(fila(jid, () => 3), { code: 'TRANSPORTE_OCUPADO' })
})

test('fechar socket encerra envio incerto e rejeita a fila sem chamar transportes seguintes',async()=>{
    const fila=criarFilaEnvios({prazoTransporteMs:1000})
    const controlador=new AbortController(), signal=controlador.signal, chamados=[]
    let liberar
    const primeira=assert.rejects(fila('revisao@g.us',()=>{chamados.push(1);return new Promise(r=>{liberar=r})},{signal}),/Connection Closed/)
    const segunda=assert.rejects(fila('revisao@g.us',()=>{chamados.push(2);return Promise.resolve()},{signal}),/Connection Closed/)
    await new Promise(r=>setImmediate(r))
    controlador.abort(Error('Connection Closed'))
    await Promise.all([primeira,segunda])
    assert.deepEqual(chamados,[1])
    const novoSocket=criarFilaEnvios()
    await assert.rejects(novoSocket('revisao@g.us',async()=>{chamados.push(3)}),erro=>erro.code==='TRANSPORTE_OCUPADO')
    liberar()
    await new Promise(r=>setImmediate(r))
    assert.equal(await novoSocket('revisao@g.us',async()=>{chamados.push(4);return 4}),4)
    assert.deepEqual(chamados,[1,4])
})

test('migração falha fechada com trigger que impede reconciliação; mantém original e snapshot',()=>{
    const pasta=mkdtempSync(path.join(tmpdir(),'monarcas-rollback-')), arquivo=path.join(pasta,'teste.sqlite')
    try{
        const db=new DatabaseSync(arquivo)
        db.exec("CREATE TABLE inventario(usuario,item,qtd INTEGER); INSERT INTO inventario VALUES('a','i',1.5); CREATE TRIGGER proibida AFTER UPDATE ON inventario BEGIN DELETE FROM inventario; END")
        db.close()
        const r=spawnSync(process.execPath,['scripts/migrar-inventario.mjs','--aplicar',arquivo],{encoding:'utf8'})
        assert.equal(r.status,1)
        const abrir=new DatabaseSync(arquivo,{readOnly:true})
        try{assert.equal(abrir.prepare('SELECT qtd FROM inventario').get().qtd,1.5)}finally{abrir.close()}
        assert.equal(readdirSync(path.join(pasta,'backups')).length,1)
    }finally{rmSync(pasta,{recursive:true,force:true})}
})
