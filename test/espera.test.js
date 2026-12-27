import test from 'node:test'
import assert from 'node:assert/strict'
import { banco, criarGrupo, ADMIN, MEMBRO } from './apoio.js'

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
