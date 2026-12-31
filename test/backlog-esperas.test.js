import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { criarGrupo, saldoExato } from './apoio.js'

test('MB-058: espera longa e daily aparecem juntos e não se perdem ao trocar o tratador', async () => {
    const u = '4200@lid'
    saldoExato(u,10000)
    const a = criarGrupo()
    a.manterEspera = true
    assert.match(await a.digitar(u,'!trabalhar'), /TRABALHO FEITO/)
    assert.match(await a.digitar(u,'!daily'), /DAILY RESGATADO/)
    const b = criarGrupo()
    b.manterEspera = true
    assert.match(await b.digitar(u,'!trabalhar'), /Calma! Espera mais/)
    const s = await b.digitar(u,'!esperas')
    for (const nome of ['trabalhar','minerar','pescar','roubar','investir','daily']) assert.match(s,new RegExp('!'+nome))
    assert.match(s,/!trabalhar.*30min/)
    assert.match(s,/!daily.*24h/)
})

test('MB-058: reinício real do processo mantém espera no SQLite, mas recusa não grava espera', () => {
    const pasta = mkdtempSync(path.join(tmpdir(),'monarcas-'))
    const arquivo = path.join(pasta,'teste.sqlite')
    const url = new URL('./apoio.js',import.meta.url)
    url.searchParams.set('fixture-db',arquivo)
    const rodar = (codigo) => execFileSync(process.execPath,['--input-type=module','-e',
        "const {banco,criarGrupo,saldoExato}=await import("+JSON.stringify(url.href)+"); const u='4300@lid'; const g=criarGrupo(); g.manterEspera=true; "+codigo],{encoding:'utf8'}).trim()
    try {
        const um = rodar("saldoExato(u,10000); console.log(await g.digitar(u,'!trabalhar')); console.log(await g.digitar(u,'!minerar'));")
        assert.match(um,/TRABALHO FEITO/)
        assert.match(um,/precisa de uma .*picareta/)
        const dois = rodar("console.log(await g.digitar(u,'!trabalhar')); banco.darItem(u,'picareta',1); console.log(await g.digitar(u,'!minerar'));")
        assert.match(dois,/Calma! Espera mais/)
        assert.match(dois,/Você encontrou/)
    } finally {rmSync(pasta,{recursive:true,force:true})}
})
