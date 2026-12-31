import test from 'node:test'
import assert from 'node:assert/strict'
import { banco, criarGrupo, ADMIN, MEMBRO, saldoExato } from './apoio.js'

const comEspera = () => Object.assign(criarGrupo(), { manterEspera: true })
const rico = (quem, moedas) => { banco.obterUsuario(quem, 'Teste'); banco.mudarMoedas(quem, moedas) }

test('!minerar sem picareta não gasta a espera: compra e minera logo depois', async () => {
    const g = comEspera()
    rico(MEMBRO, 5000)
    assert.match(await g.digitar(MEMBRO, '!minerar'), /precisa de uma \*picareta/)
    await g.digitar(MEMBRO, '!comprar picareta')
    assert.match(await g.digitar(MEMBRO, '!minerar'), /Você encontrou/)
    assert.match(await g.digitar(MEMBRO, '!minerar'), /Calma! Espera mais/)
})

test('!pescar sem vara e !investir sem valor também não gastam', async () => {
    const g = comEspera()
    await g.digitar(MEMBRO, '!pescar')
    assert.match(await g.digitar(MEMBRO, '!pescar'), /precisa de uma \*vara/)
    await g.digitar(MEMBRO, '!investir')
    await g.digitar(MEMBRO, '!investir 99999999')
    assert.match(await g.digitar(MEMBRO, '!investir 100'), /INVESTIMENTO/)
    assert.match(await g.digitar(MEMBRO, '!investir 100'), /Calma! Espera mais/)
})

test('!roubar sem marcar ninguém, ou com a vítima pobre, não gasta', async () => {
    const g = comEspera()
    const roubar = () => g.mandar(MEMBRO, { extendedTextMessage: { text: '!roubar @100', contextInfo: { mentionedJid: [ADMIN] } } })
    assert.match(await g.digitar(MEMBRO, '!roubar'), /Marca \(ou responde\) a vítima/)
    assert.match(await roubar(), /Não vale a pena/)
    rico(ADMIN, 5000)
    assert.match(await roubar(), /ROUBO BEM-SUCEDIDO|DEU RUIM/)
    assert.match(await roubar(), /Calma! Espera mais/)
})

test('dois toques ao mesmo tempo não passam juntos', async () => {
    const g = comEspera()
    const saidas = []
    g.aoEnviar = (c) => saidas.push(JSON.stringify(c))
    await Promise.all([g.digitar(ADMIN, '!trabalhar'), g.digitar(ADMIN, '!trabalhar')])
    assert.equal(saidas.filter((s) => s.includes('TRABALHO FEITO')).length, 1)
    assert.equal(saidas.filter((s) => s.includes('Calma! Espera mais')).length, 1)
})


test('erro antes do efeito não consome a espera, e a próxima tentativa funciona', async () => {
    const g = comEspera()
    const autor = '300@lid', alvo = '400@lid', chat = '600@g.us'
    saldoExato(autor, 5000)
    saldoExato(alvo, 5000)
    let falhar = true
    g.sock.groupMetadata = async () => {
        if (falhar) throw new Error('metadados indisponíveis (teste)')
        return { id: chat, participants: [{ id: autor }, { id: alvo }] }
    }
    const roubar = () => g.mandar(autor, { extendedTextMessage: { text: '!roubar @400', contextInfo: { mentionedJid: [alvo] } } }, chat)
    assert.match(await roubar(), /Deu ruim aqui/)
    assert.equal(banco.buscarUsuario(autor).moedas, 5000)
    assert.equal(banco.buscarUsuario(alvo).moedas, 5000)
    falhar = false
    const resultado = await roubar()
    assert.doesNotMatch(resultado, /Calma! Espera mais/)
    assert.match(resultado, /ROUBO BEM-SUCEDIDO|DEU RUIM!/)
    assert.notEqual(banco.buscarUsuario(autor).moedas, 5000)
})

test('falha de envio depois do efeito preserva a espera e não paga duas vezes', async () => {
    const g = comEspera()
    const autor = '500@lid'
    saldoExato(autor, 5000)
    g.aoEnviar = (c) => {
        if (c.text?.includes('TRABALHO FEITO')) throw new Error('envio indisponível (teste)')
    }
    assert.match(await g.digitar(autor, '!trabalhar'), /Deu ruim aqui/)
    const saldo = banco.buscarUsuario(autor).moedas
    assert.ok(saldo > 5000)
    g.aoEnviar = undefined
    assert.match(await g.digitar(autor, '!trabalhar'), /Calma! Espera mais/)
    assert.equal(banco.buscarUsuario(autor).moedas, saldo)
})

test('recusa sem efeito não dá XP nem conquista, mas um comando válido dá', async () => {
    const g = comEspera()
    const autor = '700@lid'
    banco.obterUsuario(autor, 'Teste')
    banco.mudarMoedas(autor, 15_000)
    const antes = banco.buscarUsuario(autor)
    assert.deepEqual(banco.conquistasDe(autor), [])
    for (let i = 0; i < 2; i++) {
        assert.match(await g.digitar(autor, '!minerar'), /precisa de uma \*picareta/)
    }
    assert.equal(banco.buscarUsuario(autor).xp, antes.xp)
    assert.equal(banco.buscarUsuario(autor).moedas, antes.moedas)
    assert.deepEqual(banco.conquistasDe(autor), [])
    banco.darItem(autor, 'picareta', 1)
    assert.match(await g.digitar(autor, '!minerar'), /Você encontrou/)
    assert.ok(banco.buscarUsuario(autor).xp > antes.xp)
    assert.ok(banco.conquistasDe(autor).some((c) => c.id === 'rico'))
})
