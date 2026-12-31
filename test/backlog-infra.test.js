import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync, readdirSync, writeFileSync, copyFileSync, statSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

test('MB-055: backup diário com WAL, 7 versões, restauração e contagens iguais', async () => {
    const { criarBackupDiario } = await import('../src/backups.js')
    const pasta = mkdtempSync(path.join(tmpdir(),'monarcas-backup-'))
    const diretorio = path.join(pasta,'backups')
    const db = new DatabaseSync(path.join(pasta,'fonte.sqlite'))
    try {
        db.exec('PRAGMA journal_mode=WAL; CREATE TABLE usuarios(id INTEGER PRIMARY KEY); CREATE TABLE inventario(id INTEGER PRIMARY KEY);')
        const copiar = arquivo => db.prepare('VACUUM INTO ?').run(arquivo)
        for (let dia = 1; dia <= 8; dia++) {
            db.prepare('INSERT INTO usuarios DEFAULT VALUES').run()
            db.prepare('INSERT INTO inventario DEFAULT VALUES').run()
            db.prepare('INSERT INTO inventario DEFAULT VALUES').run()
            const agora = Date.parse(`2026-12-${String(dia).padStart(2,'0')}T12:00:00Z`)
            const r = criarBackupDiario({ diretorio, copiar, agora })
            assert.equal(r.criado,true)
            assert.equal(criarBackupDiario({diretorio,copiar,agora}).criado,false)
        }
        writeFileSync(path.join(diretorio,'NAO-APAGAR.txt'),'outro arquivo')
        const arquivos = readdirSync(diretorio).filter(n=>n.endsWith('.sqlite')).sort()
        assert.equal(arquivos.length,7)
        assert.equal(arquivos[0],'monarcas-2026-12-02.sqlite')
        assert.equal(arquivos.at(-1),'monarcas-2026-12-08.sqlite')
        const ultimo=path.join(diretorio,arquivos.at(-1))
        if(process.platform!=='win32') assert.equal(statSync(ultimo).mode & 0o777,0o600)
        db.prepare('INSERT INTO usuarios DEFAULT VALUES').run()
        const restaura=path.join(pasta,'restaurado.sqlite')
        copyFileSync(ultimo,restaura)
        const recuperado = new DatabaseSync(restaura,{readOnly:true})
        try {
            assert.equal(recuperado.prepare('SELECT count(*) n FROM usuarios').get().n,8)
            assert.equal(recuperado.prepare('SELECT count(*) n FROM inventario').get().n,16)
            assert.equal(Object.values(recuperado.prepare('PRAGMA quick_check').get())[0],'ok')
        } finally {recuperado.close()}
        assert.equal(db.prepare('SELECT count(*) n FROM usuarios').get().n,9)
        assert.ok(readdirSync(diretorio).includes('NAO-APAGAR.txt'))
    }finally{db.close();rmSync(pasta,{recursive:true,force:true})}
})

test('MB-055: falha de backup não substitui versão anterior nem deixa snapshot parcial', async () => {
    const { criarBackupDiario } = await import('../src/backups.js')
    const pasta=mkdtempSync(path.join(tmpdir(),'monarcas-backup-'))
    const db=new DatabaseSync(':memory:')
    try {
        db.exec('CREATE TABLE t(id); INSERT INTO t VALUES(1);')
        const diretorio=path.join(pasta,'backups'), copiar=arquivo=>db.prepare('VACUUM INTO ?').run(arquivo)
        const r=criarBackupDiario({diretorio,copiar,agora:Date.parse('2026-12-01T12:00:00Z')})
        const antes=readFileSync(r.arquivo)
        assert.throws(()=>criarBackupDiario({diretorio,agora:Date.parse('2026-12-02T12:00:00Z'),copiar:arquivo=>{writeFileSync(arquivo,'parcial');throw Error('disco')}}),/disco/)
        assert.deepEqual(readFileSync(r.arquivo),antes)
        assert.deepEqual(readdirSync(diretorio),['monarcas-2026-12-01.sqlite'])
    }finally{db.close();rmSync(pasta,{recursive:true,force:true})}
})

test('MB-055: healthcheck do container acusa conexão caída, aceita conectada e volta a falhar', async () => {
    const { criarSaude } = await import('../src/saude.js')
    const saude=criarSaude({porta:0})
    try {
        const porta=await saude.pronto
        const executar=promisify(execFile)
        const checar=()=>executar(process.execPath,['scripts/healthcheck.mjs'],{env:{...process.env,MONARCAS_HEALTH_PORT:String(porta)}})
        await assert.rejects(checar(), erro=>erro.code===1)
        saude.marcarConectado(true)
        await checar()
        saude.marcarConectado(false)
        await assert.rejects(checar(), erro=>erro.code===1)
    }finally{await saude.fechar()}
})

test('MB-055: reconecta com backoff exponencial, não duplica timer e reseta ao abrir', async () => {
    const { criarReconexao }=await import('../src/reconexao.js')
    const tarefas=[]
    let chamadas=0
    const r=criarReconexao(async()=>{chamadas++},{
        baseMs:1000,maxMs:4000,
        agendar:(fn,ms)=>{const t={fn,ms};tarefas.push(t);return t},
        cancelar:t=>{const i=tarefas.indexOf(t);if(i>=0)tarefas.splice(i,1)}
    })
    await r.iniciar()
    assert.equal(chamadas,1)
    r.caiu();r.caiu()
    assert.deepEqual(tarefas.map(t=>t.ms),[1000])
    await tarefas.shift().fn()
    r.caiu();assert.deepEqual(tarefas.map(t=>t.ms),[2000])
    await tarefas.shift().fn()
    r.caiu();assert.deepEqual(tarefas.map(t=>t.ms),[4000])
    await tarefas.shift().fn()
    r.caiu();assert.deepEqual(tarefas.map(t=>t.ms),[4000])
    r.abriu();assert.equal(tarefas.length,0)
    r.caiu();assert.deepEqual(tarefas.map(t=>t.ms),[1000])
    r.caiu({reconectar:false});assert.equal(tarefas.length,0)
    r.parar()
})

test('MB-055: Dockerfile executa como usuário não-root e usa healthcheck', () => {
    const dockerfile=readFileSync(new URL('../Dockerfile',import.meta.url),'utf8')
    assert.match(dockerfile,/^USER node$/m)
    assert.match(dockerfile,/^HEALTHCHECK.*healthcheck\.mjs/m)
    assert.ok(dockerfile.indexOf('USER node')<dockerfile.indexOf('CMD ['))
})


test('MB-055: falha já na tentativa inicial agenda reconexão, sem rejeição não tratada', async () => {
    const { criarReconexao }=await import('../src/reconexao.js')
    const tarefas=[]
    let chamadas=0, erros=0
    const r=criarReconexao(async()=>{if(++chamadas===1)throw Error('offline simulado')},{
        agendar:(fn,ms)=>{const t={fn,ms};tarefas.push(t);return t},
        cancelar:t=>{const i=tarefas.indexOf(t);if(i>=0)tarefas.splice(i,1)},
        aoErro:()=>erros++
    })
    await r.iniciar()
    assert.equal(erros,1)
    assert.equal(tarefas.length,1)
    await tarefas.shift().fn()
    assert.equal(chamadas,2)
    r.abriu()
    assert.equal(tarefas.length,0)
    r.parar()
})
