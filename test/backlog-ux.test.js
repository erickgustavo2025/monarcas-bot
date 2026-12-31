import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { banco, registro, criarGrupo, GRUPO, ADMIN, MEMBRO } from './apoio.js'
import { sugerirComandos, podeSugerir } from '../src/sugestoes.js'
import { PERGUNTAS, CATEGORIAS_QUIZ } from '../src/perguntasQuiz.js'

test('MB056: 20 erros comuns sugerem comando existente, sem executar sugestão', () => {
    const casos = [
        ['meun','menu'],['ajdua','ajuda'],['pnig','ping'],['daliy','daily'],['trabalahr','trabalhar'],
        ['minearr','minerar'],['inventairo','inventario'],['comrpar','comprar'],['depsoitar','depositar'],
        ['sacra','sacar'],['rendiemento','rendimento'],['blackajck','blackjack'],['quzi','quiz'],
        ['regrasx','regras'],['enqute','enquete'],['lembarr','lembrar'],['clmia','clima'],
        ['histora','historia'],['perifl','perfil'],['rpgcrar','rpgcriar']
    ]
    for (const [errado, certo] of casos) {
        const sugestoes = sugerirComandos(registro, errado)
        assert.ok(sugestoes.includes(certo), errado)
        assert.ok(sugestoes.length <= 3 && sugestoes.every(n => registro.comandos.has(n)))
    }
    assert.deepEqual(sugerirComandos(registro, 'x'.repeat(1000)), [])
})

test('MB056: uma sugestão por minuto por autor, inclusive outro chat/socket; não gera XP', async t => {
    let agora = Date.now()
    t.mock.method(Date, 'now', () => agora)
    const a = criarGrupo(), b = criarGrupo()
    const autor = '9001@lid', outro = '9002@lid'
    assert.match(await a.digitar(autor, '!meidun'), /Comando não encontrado|quis dizer/)
    assert.equal(banco.buscarUsuario(autor), undefined)
    assert.equal(await b.digitar(autor, '!pnig', 'outro@g.us'), '[]')
    assert.match(await a.digitar(outro, '!pnig'), /!ping/)
    agora += 59_999
    assert.equal(await a.digitar(autor, '!quzi'), '[]')
    agora += 1
    assert.match(await b.digitar(autor, '!quzi'), /!quiz/)
    assert.equal(podeSugerir(autor, agora), false)
    banco.salvarConfigGrupo(GRUPO,'bot_off','1')
    assert.equal(await a.digitar('9003@lid','!pnig'), '[]')
    banco.apagarConfigGrupo(GRUPO,'bot_off')
})

test('MB056: espaço depois do prefixo, ajuda por palavra e descrição de categoria', async () => {
    const g = criarGrupo()
    assert.match(await g.digitar(ADMIN, '! ping'), /pong|ms/i)
    assert.match(await g.digitar(ADMIN, '-    ajuda carteira'), /SALDO|carteira/i)
    assert.match(await g.digitar(ADMIN, '!ajuda patrimônio'), /rank|saldo/i)
    assert.match(await g.digitar(ADMIN, '! menu'), /Básico do bot/)
    assert.match(await g.digitar(ADMIN, '!menu banco'), /Guarda moedas no banco/)
    assert.match(await g.digitar(ADMIN, '!ajuda abracar'), /Abraçar/)
    assert.equal(await g.digitar(ADMIN, '! '), '[]')
})

test('MB057: grupo mostra configurações reais sem expor entradas de listas', async () => {
    for (const [chave, valor] of Object.entries({
        antiflood:'1', x9:'1', autoaprovacao:'1', antilink:'tudo',
        palavras:'["termo-fixture"]', silenciados:'["privado@lid"]',
        listanegra:'["outro-privado@lid"]', regras:'regra fixture', botoes_off:'1'
    })) banco.salvarConfigGrupo(GRUPO,chave,valor)
    const g=criarGrupo()
    const resposta=await g.digitar(ADMIN,'!grupo')
    for (const texto of ['Anti-flood','X9','Aprovação automática','qualquer link','Silenciados: 1','Lista negra: 1','Palavras proibidas: 1','Regras: configuradas','Botões: ❌ desligado','IA do grupo: ❌ desligado','IA espontânea: ❌ desligada']) assert.ok(resposta.includes(texto), texto)
    assert.doesNotMatch(resposta,/termo-fixture|privado@lid|regra fixture/)
    for (const chave of ['antiflood','x9','autoaprovacao','antilink','palavras','silenciados','listanegra','regras','botoes_off']) banco.apagarConfigGrupo(GRUPO,chave)
})

test('MB059: 150 perguntas distintas com 50 por categoria, quatro alternativas únicas', () => {
    assert.equal(PERGUNTAS.length,150)
    assert.equal(new Set(PERGUNTAS.map(q=>q.pergunta)).size,150)
    assert.equal(new Set(PERGUNTAS.map(q=>q.id)).size,150)
    for (const c of CATEGORIAS_QUIZ) assert.equal(PERGUNTAS.filter(q=>q.categoria===c).length,50)
    for (const q of PERGUNTAS) {
        assert.equal(new Set([q.certa,...q.erradas]).size,4,q.id)
        assert.ok([q.pergunta,q.certa,...q.erradas].every(v=>typeof v==='string'&&v.trim()))
    }
})

test('MB059: ciclo por grupo, categoria esgotada não repete até sair todo o catálogo', () => {
    const ids=PERGUNTAS.map(q=>q.id), math=PERGUNTAS.filter(q=>q.categoria==='matematica').map(q=>q.id)
    const escolher=xs=>xs[0], chat='ciclo-fixture@g.us'
    const usados=[]
    for(let i=0;i<50;i++) usados.push(banco.reservarPerguntaQuiz(chat,ids,math,escolher))
    assert.equal(banco.reservarPerguntaQuiz(chat,ids,math,escolher),null)
    assert.equal(banco.reservarPerguntaQuiz('outro-ciclo@g.us',ids,math,escolher),usados[0])
    for(let i=50;i<150;i++) usados.push(banco.reservarPerguntaQuiz(chat,ids,ids,escolher))
    assert.equal(new Set(usados).size,150)
    assert.equal(banco.reservarPerguntaQuiz(chat,ids,math,escolher),usados[0])
})

test('MB059: pergunta e prêmio reais via comando, primeira resposta certa única e placar isolado', async () => {
    const quiz=registro.comandos.get('quiz')
    const chat='quiz-fixture@g.us', jogador='quiz-fixture@lid'
    let botoes, texto
    const ctx={
        jid:chat, args:['história'], usuarioId:jogador,nome:'Fixture quiz',config:{prefixo:'!'},
        responder:async t=>{texto=t},recusar:async t=>{texto=t},
        responderComBotoes:async (t,b)=>{texto=t;botoes=b}, enviar:async()=>{}, reagir:async()=>{}
    }
    banco.obterUsuario(jogador,ctx.nome)
    const antes=banco.buscarUsuario(jogador).moedas
    await quiz.executar(ctx)
    assert.match(texto,/QUIZ — História/)
    const pergunta=PERGUNTAS.find(q=>texto.includes(q.pergunta))
    const correta=botoes.find(b=>b.texto.slice(3)===pergunta.certa).id
    const [a,b]=await Promise.all([quiz.escutar({...ctx,texto:correta}),quiz.escutar({...ctx,texto:correta})])
    assert.deepEqual([a,b],[true,false])
    assert.equal(banco.buscarUsuario(jogador).moedas,antes+100)
    await quiz.executar({...ctx,args:['placar']})
    assert.match(texto,/Fixture quiz — 1 acerto/)
    await quiz.executar({...ctx,jid:'outro-quiz@g.us',args:['placar']})
    assert.match(texto,/Ainda não há acertos/)
})

test('MB059: ciclo e placar persistem através da reabertura de SQLite temporário', () => {
    const pasta=mkdtempSync(path.join(tmpdir(),'monarcas-quiz-'))
    const arquivo=path.join(pasta,'teste.sqlite')
    const url=JSON.stringify(new URL('../src/banco.js',import.meta.url).href)
    const rodar=code=>JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',`const b=await import(${url}); ${code}`],{env:{...process.env,MONARCAS_DB:arquivo},encoding:'utf8'}))
    try {
        const primeira=rodar("console.log(JSON.stringify(b.reservarPerguntaQuiz('c',['x','y'],['x','y'],a=>a[0]))); b.premiarQuiz('c','fixture','Fixture',100)")
        assert.equal(primeira,'x')
        const segunda=rodar("console.log(JSON.stringify({id:b.reservarPerguntaQuiz('c',['x','y'],['x','y'],a=>a[0]),placar:b.placarQuiz('c'),saldo:b.buscarUsuario('fixture').moedas}))")
        assert.equal(segunda.id,'y')
        assert.equal(segunda.placar[0].acertos,1)
        assert.equal(segunda.saldo,200)
    } finally {rmSync(pasta,{recursive:true,force:true})}
})

test('MB060: dado inválido nunca cai no padrão; dado sem argumento mantém seis faces', async () => {
    const g=criarGrupo()
    for (const valor of ['0','abc','1','2.5','1001','Infinity','0x10','2e1']) assert.match(await g.digitar(MEMBRO,'!dado '+valor),/entre 2 e 1000/)
    assert.match(await g.digitar(MEMBRO,'!dado'),/6 lados/)
    assert.match(await g.digitar(MEMBRO,'!dado 10'),/10 lados/)
})

test('MB060: somente jogador cancela velha', async () => {
    const cmd=registro.comandos.get('velha')
    let texto
    const ctx={jid:'velha-fixture@g.us',usuarioId:'jogador-1',idsDoUsuario:['jogador-1'],m:{key:{participant:'jogador-1'}},
        args:[],config:{prefixo:'!'},alvos:async()=>[{usuarioId:'jogador-2',jid:'jogador-2'}],textoMencao:id=>id,
        responderComLista:async t=>{texto=t},responder:async t=>{texto=t},recusar:async t=>{texto=t}}
    await cmd.executar(ctx)
    assert.match(texto,/JOGO DA VELHA/)
    await cmd.executar({...ctx,args:['parar'],usuarioId:'intruso',idsDoUsuario:['intruso']})
    assert.match(texto,/Só quem está jogando/)
    await cmd.executar({...ctx,args:['parar'],usuarioId:'jogador-2',idsDoUsuario:['jogador-2']})
    assert.match(texto,/Partida cancelada/)
})

test('MB060: ranking considera carteira + banco e posição coerente', () => {
    banco.obterUsuario('rank1','Rank 1'); banco.mudarMoedas('rank1',10000); banco.depositar('rank1',9900)
    banco.obterUsuario('rank2','Rank 2'); banco.mudarMoedas('rank2',5000)
    const lista=banco.topo(10)
    assert.equal(lista[0].nome,'Rank 1')
    assert.equal(lista[0].total,10100)
    assert.equal(banco.posicaoNoRank(10100),1)
})

test('MB060: formato 1k só altera moedas fictícias, sem mudar retorno', async t => {
    const cmd=registro.comandos.get('moeda')
    t.mock.method(Math,'random',()=>0)
    const usuarioId='moeda-fixture@lid'
    banco.obterUsuario(usuarioId,'Fixture'); banco.mudarMoedas(usuarioId,1900)
    let texto
    const ctx={args:['cara','1k'],usuarioId,nome:'Fixture',config:{prefixo:'!'},progredir:async()=>{},confirmarEfeito:()=>{},
        recusar:async t=>{texto=t},responder:async t=>{texto=t}}
    await cmd.executar(ctx)
    assert.match(texto,/1\.000/)
    assert.equal(banco.buscarUsuario(usuarioId).moedas,3000)
    await cmd.executar({...ctx,args:['cara','NaN']})
    assert.equal(banco.buscarUsuario(usuarioId).moedas,3000)
})

test('MB060: vídeo para figurinha indica processamento antes de baixar, reação falhou não impede conversão', async () => {
    const cmd=registro.comandos.get('s')
    const eventos=[]
    const ctx={config:{prefixo:'!'},args:[],localizarMidia:()=>({tipo:'videoMessage',conteudo:{fileLength:100,seconds:5}}),
        reagir:async e=>{eventos.push(e);throw Error('reação fixture')},baixar:async()=>{eventos.push('baixar');throw Error('fim fixture')}}
    await assert.rejects(cmd.executar(ctx),/fim fixture/)
    assert.deepEqual(eventos,['⏳','baixar'])
})

test('descrição da piada e de abraçar usa a regência do catálogo', () => {
    assert.match(registro.comandos.get('piada').descricao, /Piada aleatória$/)
    assert.match(registro.comandos.get('abracar').descricao, /Abraçar quem você marcar$/)
})
