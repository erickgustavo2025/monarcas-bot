import {test} from 'node:test'
import assert from 'node:assert/strict'
import {desembrulhar,contextInfoDe} from '../src/mensagem.js'
import {localizarMidia,baixarMidia} from '../src/midia.js'
import rvo from '../src/comandos/grupo/rvo.js'
const foto={imageMessage:{caption:'fixture'}}
const protectedMedia={viewOnceMessageV2:{message:foto}}
const quote=(m)=>({key:{remoteJid:'fixture@g.us',id:'fixture'},message:{extendedTextMessage:{text:'!s',contextInfo:{quotedMessage:m,stanzaId:'fixture-citada',participant:'fixture@s.whatsapp.net'}}}})
test('temporária comum preservada; visualização única não desembrulhada nem localizada',()=>{
 assert.deepEqual(desembrulhar({ephemeralMessage:{message:foto}}),foto)
 for(const m of [protectedMedia,{ephemeralMessage:{message:protectedMedia}},{imageMessage:{viewOnce:true,caption:'fixture'}}]){
  assert.deepEqual(desembrulhar(m),{})
  const citado=quote(m);assert.equal(contextInfoDe(citado.message).quotedMessage,undefined)
  assert.equal(localizarMidia(citado,['imageMessage']),undefined)
  assert.equal(localizarMidia({key:{remoteJid:'fixture@g.us'},message:m},['imageMessage']),undefined)
 }
 assert(localizarMidia(quote({ephemeralMessage:{message:foto}}),['imageMessage']))
})
test('caminho de download rejeita diretamente conteúdo protegido sem rede',async()=>{
 await assert.rejects(async()=>baixarMidia({}, {tipo:'imageMessage',mensagem:{message:protectedMedia}}),/indisponível/)
})
test('alias legado apenas informa proteção e não localiza/baixa nada',async()=>{
 let recusas=0
 await rvo.executar({recusar:msg=>{recusas++;assert.match(msg,/desativado/)},localizarMidia:()=>{throw Error('não deve acessar')},baixar:()=>{throw Error('não deve baixar')}})
 assert.equal(recusas,1)
})
test('download rejeita wrappers arbitrários e mídia sinalizada como única',async()=>{
 const alvo={tipo:'documentWithCaptionMessage',mensagem:{message:{documentWithCaptionMessage:{message:protectedMedia}}}}
 await assert.rejects(async()=>baixarMidia({},alvo),/indisponível/)
 await assert.rejects(async()=>baixarMidia({}, {tipo:'imageMessage',mensagem:{message:{imageMessage:{viewOnce:true},associatedChildMessage:{message:foto}}}}),/indisponível/)
});
test('envelope misto com mídia normal e wrapper protegido é descartado em direto e citação',()=>{
 const mixed={...foto,documentWithCaptionMessage:{message:protectedMedia}}
 assert.deepEqual(desembrulhar(mixed),{})
 assert.equal(localizarMidia(quote(mixed),['imageMessage']),undefined)
 assert.equal(localizarMidia({key:{remoteJid:'fixture@g.us'},message:mixed},['imageMessage']),undefined)
})
