import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as dormir } from 'node:timers/promises'
import { banco, criarGrupo, saldoExato, ADMIN, MEMBRO } from './apoio.js'

const { TEMPO } = await import('../src/comandos/cassino/blackjack.js')
const moedas = (quem) => banco.buscarUsuario(quem).moedas
const rico = (quem) => saldoExato(quem, 10_000)
const emAberto = () => banco.devolverApostas().length

// abre uma mesa que não terminou de cara com um 21
async function abrirMesa(g, quem) {
    for (;;) {
        rico(quem)
        if ((await g.digitar(quem, '!blackjack 100')).includes('ou *!parar*?')) return
    }
}

test('mesa parada no blackjack termina com a mão que a pessoa tinha, com aviso', async () => {
    const g = criarGrupo()
    TEMPO.ms = 40
    try {
        await abrirMesa(g, MEMBRO)
        const saidas = []
        g.aoEnviar = (c) => saidas.push(JSON.stringify(c))
        await dormir(150)
        const fim = saidas.find((s) => s.includes('sem jogar'))
        assert.ok(fim, 'avisou')
        assert.match(fim, /Você ganhou|Você perdeu|Empate/)
        assert.match(await g.digitar(MEMBRO, '!parar'), /não está numa mesa/)
        assert.equal(emAberto(), 0)
    } finally { TEMPO.ms = 5 * 60 * 1000 }
})

test('blackjack jogado até o fim fecha a aposta e paga certo', async () => {
    const g = criarGrupo()
    for (let i = 0; i < 40; i++) {
        await abrirMesa(g, MEMBRO)
        const antes = moedas(MEMBRO)
        const saida = await g.digitar(MEMBRO, '!parar')
        // "Você ganhou" devolve a aposta e paga o mesmo valor; empate só devolve
        const esperado = saida.includes('Você ganhou') ? 200 : saida.includes('Empate') ? 100 : 0
        assert.equal(moedas(MEMBRO) - antes, esperado)
    }
    assert.equal(emAberto(), 0)
})

test('rinha: o vencedor leva o pote menos a taxa', async () => {
    const g = criarGrupo()
    rico(ADMIN); rico(MEMBRO)
    assert.match(await g.digitar(ADMIN, '!rinha 20000'), /Você só tem/)
    await g.digitar(ADMIN, '!rinha 1000')
    await g.digitar(MEMBRO, '!entrar')
    assert.equal(moedas(ADMIN), 9000)
    assert.equal(moedas(MEMBRO), 9000)
    assert.match(await g.digitar(ADMIN, '!rinha começar'), /venceu e levou/)
    assert.deepEqual([moedas(ADMIN), moedas(MEMBRO)].sort(), [10900, 9000].sort())
    assert.equal(emAberto(), 0)
})

test('rinha sem adversário é cancelada e devolve a entrada', async () => {
    mock.timers.enable({ apis: ['setTimeout'] })
    try {
        const g = criarGrupo()
        rico(ADMIN)
        await g.digitar(ADMIN, '!rinha 1000')
        assert.equal(moedas(ADMIN), 9000)
        mock.timers.tick(60_000)
        assert.equal(moedas(ADMIN), 10_000)
        assert.equal(emAberto(), 0)
    } finally { mock.timers.reset() }
})

test('PvP valendo moeda: quem vence leva, e quem não tem saldo não prende a aposta do outro', async () => {
    const g = criarGrupo()
    await g.digitar(ADMIN, '!rpgcriar guerreiro'); await g.digitar(MEMBRO, '!rpgcriar mago')
    const desafiar = () => g.mandar(ADMIN, { extendedTextMessage: { text: '!pvp @200 500', contextInfo: { mentionedJid: [MEMBRO] } } })
    rico(ADMIN); rico(MEMBRO); banco.mudarMoedas(MEMBRO, -9_900)
    await desafiar()
    assert.match(await g.digitar(MEMBRO, '!aceitar'), /Você precisa de 500/)
    assert.equal(moedas(ADMIN), 10_000)
    assert.equal(emAberto(), 0)

    rico(MEMBRO)
    await desafiar()
    await g.digitar(MEMBRO, '!aceitar')
    assert.equal(moedas(ADMIN), 9_500)
    await g.digitar(MEMBRO, '!desistir')
    assert.ok(moedas(ADMIN) >= 9_500 + 950, `${moedas(ADMIN)}`)
    assert.equal(emAberto(), 0)
})

test('reiniciar no meio da partida devolve a aposta e avisa, uma vez só', () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'monarcas-'))
    const url = (arquivo) => JSON.stringify(new URL(arquivo, import.meta.url).href)
    const apoio = new URL('./apoio.js', import.meta.url)
    apoio.searchParams.set('fixture-db', path.join(pasta, 'teste.sqlite'))
    const rodar = (codigo) => execFileSync(process.execPath, ['--input-type=module', '-e', codigo], { env: { ...process.env, MONARCAS_DB: path.join(pasta, 'teste.sqlite') }, encoding: 'utf8' }).trim().split('\n').at(-1)
    const ligar = `
        const { devolverPendentes } = await import(${url('../src/apostas.js')})
        const b = await import(${url('../src/banco.js')})
        const avisos = []
        const sock = { sendMessage: async (jid, c) => { avisos.push([jid, c.text]) } }
        await devolverPendentes(sock); await devolverPendentes(sock)
        console.log(JSON.stringify({ avisos, moedas: b.buscarUsuario('200@lid').moedas }))`
    try {
        rodar(`
            const { criarGrupo, banco, MEMBRO } = await import(${JSON.stringify(apoio.href)})
            const g = criarGrupo()
            do { banco.obterUsuario(MEMBRO, 'Teste'); banco.mudarMoedas(MEMBRO, 10000 - banco.buscarUsuario(MEMBRO).moedas) } while (!(await g.digitar(MEMBRO, '!blackjack 100')).includes('ou *!parar*?'))
            banco.mudarMoedas(MEMBRO, 5000 - banco.buscarUsuario(MEMBRO).moedas)
            process.exit(0)`)
        const primeira = JSON.parse(rodar(ligar))
        assert.equal(primeira.moedas, 5100)
        assert.equal(primeira.avisos.length, 1)
        assert.equal(primeira.avisos[0][0], '1@g.us')
        assert.match(primeira.avisos[0][1], /@200: 100 🪙 \(blackjack\)/)
        const segunda = JSON.parse(rodar(ligar))
        assert.deepEqual(segunda, { avisos: [], moedas: 5100 })
    } finally { rmSync(pasta, { recursive: true, force: true }) }
})

test('liquidar a mesma aposta duas vezes não duplica moedas e lote parcial não consome as demais', () => {
    const a = 'liquidacao-a@lid'; const b = 'liquidacao-b@lid'
    saldoExato(a, 100); saldoExato(b, 100)
    const abrir = usuario => banco.abrirAposta({ usuario, chat: 'fixture@g.us', jogo: 'rinha', valor: 20 })
    const idA = abrir(a); const idB = abrir(b)
    assert.ok(idA && idB)
    assert.equal(banco.fecharApostas([], [[a, 20]]), false)
    assert.equal(banco.fecharApostas([idA, idA], [[a, 40]]), false)
    assert.equal(banco.fecharApostas([idA, Number.MAX_SAFE_INTEGER], [[a, 40]]), false)
    assert.deepEqual([moedas(a), moedas(b)], [80, 80])
    assert.equal(banco.fecharApostas([idA], [[a, 40]]), true)
    assert.equal(moedas(a), 120)
    assert.equal(banco.fecharApostas([idA], [[a, 40]]), false)
    assert.equal(moedas(a), 120)
    // Um lote com ID encerrado não deve apagar a reserva válida que sobrou.
    assert.equal(banco.fecharApostas([idA, idB], [[b, 40]]), false)
    assert.equal(moedas(b), 80)
    assert.equal(banco.fecharApostas([idB], [[b, 20]]), true)
    assert.equal(moedas(b), 100)
})

test('blackjack natural fecha antes de aguardar missão e não aceita liquidação concorrente', async () => {
    const { default: blackjack, extras } = await import('../src/comandos/cassino/blackjack.js')
    const usuario = 'natural-fixture@lid'
    saldoExato(usuario, 1000)
    const respostas = []
    let liberar
    const espera = new Promise(resolve => { liberar = resolve })
    const ctx = {
        usuarioId: usuario, nome: 'Fixture', jid: 'synthetic@g.us', m: { key: { participant: usuario } },
        args: ['100'], config: { prefixo: '!' }, progredir: () => espera,
        responder: async texto => { respostas.push(texto) },
        responderComBotoes: async texto => { respostas.push(texto) }
    }
    const original = Math.random
    const fila = [0, 0, 0.99, 0, 0.32, 0, 0.40, 0, 0.65, 0]
    let abertura
    try {
        Math.random = () => fila.shift() ?? 0.65
        abertura = blackjack.executar(ctx)
        assert.equal(moedas(usuario), 1150) // 1000 - 100 + 250
        await extras.find(cmd => cmd.nome === 'parar').executar(ctx)
        assert.match(respostas.at(-1), /não está numa mesa/)
        assert.equal(moedas(usuario), 1150)
    } finally {
        liberar()
        try { await abertura } finally { Math.random = original }
    }
    assert.equal(moedas(usuario), 1150)
    assert.equal(respostas.filter(texto => texto.includes('BLACKJACK!*')).length, 1)
    assert.equal(emAberto(), 0)
})

test('erro no banco preserva todas as reservas, recovery pode tentar de novo, liquidação tardia é inócua', () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'monarcas-retentativa-'))
    const arquivo = path.join(pasta, 'teste.sqlite')
    const url = arquivo => JSON.stringify(new URL(arquivo, import.meta.url).href)
    try {
        const codigo = `
            import assert from 'node:assert/strict'
            import { DatabaseSync } from 'node:sqlite'
            const b = await import(${url('../src/banco.js')})
            const { devolverPendentes } = await import(${url('../src/apostas.js')})
            const a='retry-a@lid', z='retry-b@lid'
            b.obterUsuario(a,'Teste'); b.obterUsuario(z,'Teste')
            const abrir=usuario=>b.abrirAposta({usuario,chat:'fixture@g.us',jogo:'PvP',valor:20})
            const ids=[abrir(a),abrir(z)]
            const saldos=()=>[b.buscarUsuario(a).moedas,b.buscarUsuario(z).moedas]
            const db=new DatabaseSync(process.env.MONARCAS_DB)
            db.exec("CREATE TRIGGER fixture_falha BEFORE UPDATE OF moedas ON usuarios WHEN NEW.moedas>OLD.moedas BEGIN SELECT RAISE(ABORT,'fixture_falha'); END;")
            assert.throws(()=>b.fecharApostas(ids,[[a,38]]),/fixture_falha/)
            assert.deepEqual(saldos(),[80,80])
            assert.equal(db.prepare('SELECT COUNT(*) AS n FROM apostas_abertas').get().n,2)
            const avisos=[]; const sock={sendMessage:async(jid,c)=>avisos.push([jid,c.text])}
            await assert.rejects(devolverPendentes(sock),/fixture_falha/)
            assert.deepEqual(saldos(),[80,80])
            assert.equal(avisos.length,0)
            assert.equal(db.prepare('SELECT COUNT(*) AS n FROM apostas_abertas').get().n,2)
            db.exec('DROP TRIGGER fixture_falha')
            assert.equal(await devolverPendentes(sock),2)
            assert.equal(avisos.length,1)
            assert.deepEqual(saldos(),[100,100])
            assert.equal(b.fecharApostas(ids,[[a,38]]),false)
            assert.equal(await devolverPendentes(sock),0)
            assert.deepEqual(saldos(),[100,100])
            assert.equal(db.prepare('SELECT COUNT(*) AS n FROM apostas_abertas').get().n,0)
            db.close()
        `
        execFileSync(process.execPath, ['--input-type=module', '-e', codigo], {
            env: { ...process.env, MONARCAS_DB: arquivo }, encoding: 'utf8'
        })
    } finally { rmSync(pasta, { recursive: true, force: true }) }
})

test('falha ao avisar não repete estorno e reusa o mesmo ID de mensagem depois de reiniciar', () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'monarcas-recibo-'))
    const arquivo = path.join(pasta,'teste.sqlite')
    const run = codigo => JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',
        'const b=await import('+JSON.stringify(new URL('../src/banco.js',import.meta.url).href)+'); const {devolverPendentes}=await import('+JSON.stringify(new URL('../src/apostas.js',import.meta.url).href)+'); '+codigo],{
        encoding:'utf8',env:{...process.env,MONARCAS_DB:arquivo} }).trim().split('\n').at(-1))
    try {
        const primeiro=run(`b.obterUsuario('recibo@lid','Fixture'); b.mudarMoedas('recibo@lid',100); b.abrirAposta({usuario:'recibo@lid',chat:'recibo@g.us',jogo:'teste',valor:5});let id;
            const novas=await devolverPendentes({sendMessage:async(j,c,o)=>{id=o?.messageId;throw Error('Connection Closed')}});
            console.log(JSON.stringify({novas,id,saldo:b.buscarUsuario('recibo@lid').moedas}))`)
        assert.match(primeiro.id,/^3EB0[0-9A-F]+$/)
        assert.equal(primeiro.novas,1)
        const segundo=run(`const ids=[];const sock={sendMessage:async(j,c,o)=>{if(j!=='recibo@g.us')throw Error('destino incorreto');ids.push(o.messageId)}};
            const novas=await devolverPendentes(sock);await devolverPendentes(sock);console.log(JSON.stringify({novas,ids,saldo:b.buscarUsuario('recibo@lid').moedas}))`)
        assert.deepEqual(segundo,{novas:0,ids:[primeiro.id],saldo:primeiro.saldo})
        assert.deepEqual(run(`let n=0;await devolverPendentes({sendMessage:async()=>{n++}});console.log(JSON.stringify(n))`),0)
    } finally {rmSync(pasta,{recursive:true,force:true})}
})

test('estorno e aviso são atômicos; grupo desligado e aviso antigo não recebem notificação', () => {
    const pasta=mkdtempSync(path.join(tmpdir(),'monarcas-recibo-'))
    const arquivo=path.join(pasta,'teste.sqlite')
    try {
        const codigo=`
            import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
            const b=await import(${JSON.stringify(new URL('../src/banco.js',import.meta.url).href)});
            const {devolverPendentes}=await import(${JSON.stringify(new URL('../src/apostas.js',import.meta.url).href)});
            const db=new DatabaseSync(process.env.MONARCAS_DB);
            for(const chat of ['off@g.us','old@g.us']){
                b.obterUsuario(chat,'Fixture');b.mudarMoedas(chat,100);b.abrirAposta({usuario:chat,chat,jogo:'fixture',valor:20})
            }
            const antes=b.buscarUsuario('off@g.us').moedas;
            db.exec("CREATE TRIGGER falha BEFORE INSERT ON avisos_estorno BEGIN SELECT RAISE(ABORT, 'simulado'); END");
            assert.throws(()=>b.devolverApostas(),/simulado/);
            assert.equal(b.buscarUsuario('off@g.us').moedas,antes);
            assert.equal(db.prepare('SELECT count(*) n FROM apostas_abertas').get().n,2);
            db.exec('DROP TRIGGER falha');b.devolverApostas();assert.equal(b.avisosEstornoPendentes().length,2)
            db.prepare('UPDATE avisos_estorno SET criado=? WHERE chat=?').run(Date.now()-25*3600e3,'old@g.us');
            b.salvarConfigGrupo('off@g.us','bot_off','1');let envios=0;
            await devolverPendentes({sendMessage:async()=>{envios++}});
            assert.equal(envios,0);assert.equal(b.avisosEstornoPendentes().length,0);
            assert.equal(b.buscarUsuario('off@g.us').moedas,antes+20);db.close()
        `;
        execFileSync(process.execPath,['--input-type=module','-e',codigo],{env:{...process.env,MONARCAS_DB:arquivo}})
    } finally {rmSync(pasta,{recursive:true,force:true})}
})
