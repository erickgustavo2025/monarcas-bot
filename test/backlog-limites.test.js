import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { banco, criarGrupo, saldoExato, registro } from './apoio.js'

test('MB-049: 300 giros do mesmo usuário geram 5 respostas, um aviso e 294 silêncios', async () => {
    mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-20T12:00:00Z') })
    try {
        const g = criarGrupo()
        g.manterLimites = true
        const u = '4000@lid'
        saldoExato(u, 1_000_000)
        let giros = 0, avisos = 0, silencios = 0
        for (let i = 0; i < 300; i++) {
            const s = await g.digitar(u, '!slot 10', i % 2 ? '2@g.us' : '1@g.us')
            if (s.includes('CAÇA-NÍQUEL')) giros++
            else if (s.includes('Aguarde 3 segundos')) avisos++
            else if (s === '[]') silencios++
        }
        assert.deepEqual({ giros, avisos, silencios }, { giros:5, avisos:1, silencios:294 })
        mock.timers.tick(2999)
        assert.equal(await g.digitar(u, '!slot 10'), '[]')
        mock.timers.tick(1)
        assert.match(await g.digitar(u, '!slot 10'), /CAÇA-NÍQUEL/)
        assert.equal(await g.digitar(u, '!slot 10'), '[]')
        const outro = '4001@lid'
        saldoExato(outro, 1000)
        assert.match(await g.digitar(outro, '!slot 10'), /CAÇA-NÍQUEL/)
        mock.timers.tick(15_000)
        for (let i = 0; i < 5; i++) assert.match(await g.digitar(u, '!ping'), /Pong|PONG|pong/i)
        assert.match(await g.digitar(u, '!ping'), /Aguarde 3 segundos/)
    } finally { mock.timers.reset() }
})

test('MB-049: toque válido da vez passa mesmo sem créditos; comando comum continua bloqueado', async () => {
    mock.timers.enable({ apis:['Date'], now:Date.parse('2026-12-20T12:00:00Z') })
    try {
        const g = criarGrupo()
        g.manterLimites = true
        const u = '4100@lid'
        await g.digitar(u, '!rpgcriar guerreiro')
        assert.match(await g.digitar(u, '!historia jogar'), /Vez de/)
        for (let i = 0; i < 3; i++) await g.digitar(u,'!ping')
        assert.match(await g.digitar(u,'!ping'), /Aguarde 3 segundos/)
        assert.equal(await g.digitar(u,'!ping'), '[]')
        assert.match(await g.tocar(u,'!atacar'), /Vez de|VITÓRIA|Derrota|ataca/)
        assert.equal(await g.digitar(u,'!ping'), '[]')
        assert.equal(await g.tocar(u,'!ping'), '[]') // botão alheio à luta não ganha isenção
        assert.equal(await g.tocar(u,'!constructor'), '[]')
        assert.equal(await g.tocar('4101@lid','!atacar').then(s=>s.includes('Vez de')), false)
    } finally { mock.timers.reset() }
})

test('MB-049: fila de envio serializa cada grupo, separa os demais e prioriza resultado de turno', async () => {
    const { criarFilaEnvios } = await import('../src/fila-envios.js')
    const fila = criarFilaEnvios()
    const ordem = []
    let liberar
    const lento = fila('a@g.us',async()=>{ordem.push('a1');await new Promise(r=>liberar=r);ordem.push('a1 fim')})
    const normal = fila('a@g.us',async()=>ordem.push('a2'))
    const turno = fila('a@g.us',async()=>ordem.push('turno'), {prioritario:true})
    await fila('b@g.us',async()=>ordem.push('b1'))
    assert.deepEqual(ordem,['a1','b1'])
    liberar()
    await Promise.all([lento,normal,turno])
    assert.deepEqual(ordem,['a1','b1','a1 fim','turno','a2'])
})


test('MB-049: admissão antes da fila impede que a demora do chat recarregue comandos do mesmo lote', async () => {
    const { criarTratador } = await import('../src/tratador.js')
    mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-20T12:00:00Z')})
    try {
        const u='4400@lid'
        saldoExato(u,100_000)
        const textos=[]
        const tratar=criarTratador({user:{id:'999@lid'},sendMessage:async(_,c)=>{textos.push(c.text||'');return{key:{id:'bot'}}}},registro)
        const lote=Array.from({length:300},(_,i)=>({key:{remoteJid:'3@g.us',participant:u,id:'lote'+i},messageTimestamp:Date.now()/1000,pushName:'Teste',message:{conversation:'!slot 10'}}))
        const admitidas=lote.filter(m=>tratar.admitir(m).permitido)
        assert.equal(admitidas.length,5)
        mock.timers.tick(60_000) // execução atrasada não re-admite o restante do lote
        for(const m of admitidas) await tratar(m)
        assert.equal(textos.filter(t=>t.includes('CAÇA-NÍQUEL')).length,5)
        assert.equal(textos.filter(t=>t.includes('Aguarde 3 segundos')).length,1)
    }finally{mock.timers.reset()}
})

test('MB-049: falha de um envio não trava o seguinte e reserva a prioridade', async () => {
    const { criarFilaEnvios }=await import('../src/fila-envios.js')
    const fila=criarFilaEnvios({limite:1})
    const ordem=[]
    let liberar
    const problematica=fila('a@g.us',async()=>{ordem.push('início');await new Promise(r=>liberar=r);throw Error('falha')})
    const falhou=assert.rejects(problematica,/falha/)
    const normal=fila('a@g.us',async()=>ordem.push('normal'))
    await assert.rejects(fila('a@g.us',async()=>ordem.push('excesso')),/cheia/)
    const prioritaria=fila('a@g.us',async()=>ordem.push('turno'),{prioritario:true})
    liberar()
    await falhou
    await Promise.all([normal,prioritaria])
    assert.deepEqual(ordem,['início','turno','normal'])
})
