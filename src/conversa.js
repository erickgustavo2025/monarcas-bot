// Contexto da IA em RAM: só mensagens de pessoas com consentimento explícito.
import { grupoIaAtivo, consentiuIds, capturarPermissaoIa, grupoPermiteAutorIa } from './privacidade-ia.js'
const POR_CHAT=40, MAX_CHATS=300, MAX_TEXTO=300, MAX_IDADE=3*3600_000
const conversas=new Map()

export function registrarMensagem(jid,nome,texto,_resp='',ids=[]) {
    if(!grupoIaAtivo(jid)||!grupoPermiteAutorIa(jid,ids)||!consentiuIds(ids))return
    // Citações/trechos de outras pessoas e respostas derivadas da IA não são guardados.
    const lista=conversas.get(jid)??[]
    lista.push({nome,texto:String(texto).slice(0,MAX_TEXTO),ids:[...ids],permitido:capturarPermissaoIa({jid,idsDoUsuario:ids}),ts:Date.now()})
    if(lista.length>POR_CHAT)lista.splice(0,lista.length-POR_CHAT)
    conversas.delete(jid);conversas.set(jid,lista)
    if(conversas.size>MAX_CHATS)conversas.delete(conversas.keys().next().value)
}
function recentes(jid,maxIdadeMs=MAX_IDADE) {
    if(!grupoIaAtivo(jid))return []
    return (conversas.get(jid)??[]).filter(m=>Date.now()-m.ts<maxIdadeMs&&m.permitido())
}
export function capturarConversa(jid,{maxChars=4000,maxIdadeMs=MAX_IDADE,pular=0}={}) {
    const lista=recentes(jid,maxIdadeMs),chosen=[]
    let total=0
    for(let i=lista.length-1-pular;i>=0;i--){
        const m=lista[i],linha=`${m.nome}: ${m.texto}`
        if(total+linha.length>maxChars)break
        chosen.unshift({linha,permitido:m.permitido});total+=linha.length+1
    }
    return {texto:chosen.map(m=>m.linha).join('\n'),permitido:()=>chosen.every(m=>m.permitido())}
}
export const conversaRecente=(jid,opcoes)=>capturarConversa(jid,opcoes).texto
export const esquecerConversa=jid=>conversas.delete(jid)
export const quemFalou=(jid,maxIdadeMs=MAX_IDADE)=>[...new Set(recentes(jid,maxIdadeMs).map(m=>m.nome))]
const nomes=new Map()
export function lembrarNome(ids,nome){
    if(!nome||nome==='Visitante'||!consentiuIds(ids))return
    for(const id of ids){nomes.delete(id);nomes.set(id,nome)}
    while(nomes.size>2000)nomes.delete(nomes.keys().next().value)
}
export const nomeDe=ids=>consentiuIds(ids)?ids.map(id=>nomes.get(id)).find(Boolean):undefined
export function esquecerPessoa(ids){
    const alvos=new Set(ids)
    for(const id of alvos)nomes.delete(id)
    for(const [jid,lista] of conversas){
        const restante=lista.filter(m=>!m.ids.some(id=>alvos.has(id)))
        if(restante.length)conversas.set(jid,restante);else conversas.delete(jid)
    }
}
export function expirarConversas(){
    for(const [jid,lista] of conversas){
        const restante=lista.filter(m=>Date.now()-m.ts<MAX_IDADE&&m.permitido())
        if(restante.length)conversas.set(jid,restante);else conversas.delete(jid)
    }
}
