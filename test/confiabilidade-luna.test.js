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

test('duas entregas no mesmo grupo: transporte preso não segura a segunda nem duplica a primeira tardia',async()=>{
    const jid='revisao@g.us',u='fila-revisao@lid', chamadas=[]
    for(const [texto,atraso] of [['lento',100],['saudável',50]]) banco.criarLembrete({jid,usuario:u,mencao:u,quando:Date.now()-atraso,texto})
    let liberar
    const sock={user:{id:'bot@lid'},sendMessage:(_jid,c,o)=>{
        chamadas.push(o.messageId)
        return c.text.includes('lento')?new Promise(r=>{liberar=r}):Promise.resolve({key:{id:'ok'}})
    }}
    criarTratador(sock,registro,{filaEnvios:criarFilaEnvios({prazoTransporteMs:5})})
    try {
        await entregarLembretes(sock,{timeoutMs:25})
        assert.equal(chamadas.length,2)
        assert.equal(new Set(chamadas).size,2)
        assert.deepEqual(banco.lembretesDe(u).map(l=>l.texto),['lento'])
        await entregarLembretes(sock,{timeoutMs:25})
        assert.equal(chamadas.length,2)
    } finally { liberar?.(); await new Promise(r=>setImmediate(r)) }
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

test('limite de transportes incertos; fechar socket solta pendências, sem enviar o excedente',async()=>{
    const fila=criarFilaEnvios({prazoTransporteMs:5,maxEnviosAtrasados:2})
    const controlador=new AbortController(), signal=controlador.signal, chamados=[]
    const entregar=id=>fila('revisao@g.us',()=>{chamados.push(id);return new Promise(()=>{})},{signal})
    const primeira=assert.rejects(entregar(1),/Connection Closed/), segunda=assert.rejects(entregar(2),/Connection Closed/)
    await assert.rejects(entregar(3),erro=>erro.code==='TRANSPORTE_OCUPADO')
    await assert.rejects(entregar(4),erro=>erro.code==='TRANSPORTE_OCUPADO')
    assert.deepEqual(chamados,[1,2])
    assert.equal(await fila('outro@g.us',async()=>5),5)
    controlador.abort(Error('Connection Closed'))
    await Promise.all([primeira,segunda])
    assert.equal(await fila('revisao@g.us',async()=>6),6)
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
