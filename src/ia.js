// A IA só usa mensagens de pessoas que consentiram. Histórico/gírias legados
// não têm autoria verificável: não são enviados ao provedor nem usados no contexto.
import { perguntar, iaConfigurada, ErroGroq } from './groq.js'
import { lerConfigGrupo, salvarConfigGrupo, lembrarFato, memoriasDe, limparIaAntiga } from './banco.js'
import { capturarConversa, registrarMensagem, expirarConversas } from './conversa.js'
import { normalizar } from './identidade.js'
import { contextInfoDe } from './mensagem.js'
import { hoje } from './missoes.js'
import { grupoIaAtivo, podeUsarIa, desdeConsentimento, impedimentoIa, tomDaIa, capturarPermissaoIa } from './privacidade-ia.js'

export const LIMITE_PERGUNTA=5000
export const CHANCE_PADRAO=0
export const CHANCE_LIGADA=4
const INTERVALO_INTROMETER=8*60_000,INTROMETER_POR_DIA=40
const respostasDaIA=new Map(),ultimaIntromissao=new Map()
const respostaDaIA=(jid,id)=>id?respostasDaIA.get(jid)?.includes(id):false
export const ehRespostaDaIA=(jid,id)=>Boolean(respostaDaIA(jid,id))
export function guardarIdResposta(jid,enviada) {
    const id=enviada?.key?.id
    if(!id)return
    const lista=respostasDaIA.get(jid)??[]
    lista.push(id);if(lista.length>30)lista.shift()
    respostasDaIA.delete(jid);respostasDaIA.set(jid,lista)
    if(respostasDaIA.size>300)respostasDaIA.delete(respostasDaIA.keys().next().value)
}
function contador(chave,limite) {
    const usado=Number(lerConfigGrupo('uso_ia',chave)??0)
    if(usado>=limite)return false
    salvarConfigGrupo('uso_ia',chave,usado+1)
    return true
}
// Não transmite citações de terceiros ou do bot: podem conter dados de quem não consentiu.
function propriaCitada(ctx) {
    const info=contextInfoDe(ctx.m.message)
    const autor=info?.participant?normalizar(info.participant):null
    if(!autor||!ctx.idsDoUsuario?.includes(autor))return ''
    const q=info.quotedMessage
    return q?.conversation||q?.extendedTextMessage?.text||q?.imageMessage?.caption||q?.videoMessage?.caption||''
}
async function gerar(ctx,pergunta,{citada='',espontaneo=false,pularConversa=0,registrarPergunta=false}={}) {
    if(!podeUsarIa(ctx))return null
    limparIaAntiga();expirarConversas()
    const aceitoEm=desdeConsentimento(ctx.idsDoUsuario)
    const permissao=capturarPermissaoIa(ctx)
    const conversa=capturarConversa(ctx.jid,{pular:pularConversa})
    const autorizado=()=>permissao()&&conversa.permitido()
    let resultado
    try {
        resultado=await perguntar({
            pergunta,nome:ctx.nome,citada,citadaAutor:citada?'a própria pessoa':'',espontaneo,
            conversa:conversa.texto,
            memorias:memoriasDe(ctx.usuarioId,aceitoEm+1),
            tom:tomDaIa(ctx.jid),permitido:autorizado
        })
    }catch(erro){
        if(!autorizado())return null
        throw erro
    }
    const {texto,fatos}=resultado
    // Consentimento pode ser retirado enquanto a requisição já iniciada aguarda.
    if(!autorizado())return null
    const pediuMemoria=!espontaneo&&/\b(me chama|lembra|lembre|anota|anote|guarda|não esquece)\b/i.test(pergunta)
    const novos=pediuMemoria?fatos.filter(f=>lembrarFato(ctx.usuarioId,f)).length:0
    if(registrarPergunta)registrarMensagem(ctx.jid,ctx.nome,pergunta,'',ctx.idsDoUsuario)
    // Não guardamos respostas derivadas, pois podem repetir conteúdo de terceiros.
    const resposta=texto.slice(0,3500)
    return {texto:novos?`${resposta}\n\n_🧠 anotado na memória_`:resposta,autorizado}
}
export async function responderComIA(ctx,pergunta,{porResposta=false}={}) {
    const impedimento=impedimentoIa(ctx)
    if(impedimento)return ctx.responder(impedimento)
    const citada=propriaCitada(ctx)
    if(!pergunta&&!citada)return ctx.responder('🤖 Escreva sua pergunta. Não envio citações de outras pessoas.')
    try {
        ctx.reagir('🤖').catch(()=>{})
        const resposta=await gerar(ctx,pergunta||'Comente minha mensagem.',{citada,pularConversa:porResposta?1:0,registrarPergunta:!porResposta})
        if(resposta?.autorizado())guardarIdResposta(ctx.jid,await ctx.responder(resposta.texto,resposta.autorizado))
    }catch(erro){
        if(!podeUsarIa(ctx))return
        console.error('Erro na IA (sem conteúdo):',erro instanceof ErroGroq?erro.status:'falha')
        if(erro.status===401||erro.status===403)return ctx.responder('🤖 A chave da IA foi recusada. Avise o dono do bot.')
        if(erro.status===429)return ctx.responder('🤖 Muita gente usando a IA agora. Tenta de novo em um minutinho.')
        await ctx.responder('🤖 A IA não respondeu agora. Tenta de novo daqui a pouco.')
    }
}
export function chanceDoGrupo(jid) {
    if(!grupoIaAtivo(jid))return 0
    const n=Number(lerConfigGrupo(jid,'ia_aleatorio'))
    return Number.isInteger(n)&&n>=1&&n<=30?n:0
}
export async function talvezSeIntrometer(ctx) {
    if(!iaConfigurada()||!ctx.ehGrupo||!podeUsarIa(ctx)||ctx.texto.length<12)return
    if(Math.random()*100>=chanceDoGrupo(ctx.jid))return
    if(Date.now()-(ultimaIntromissao.get(ctx.jid)??0)<INTERVALO_INTROMETER)return
    if(!contador(`grupo:${ctx.jid}:${hoje()}`,INTROMETER_POR_DIA))return
    ultimaIntromissao.set(ctx.jid,Date.now())
    try{
        const resposta=await gerar(ctx,ctx.texto.slice(0,500),{espontaneo:true,pularConversa:1})
        if(resposta?.autorizado())guardarIdResposta(ctx.jid,await ctx.responder(resposta.texto,resposta.autorizado))
    }catch{console.error('Erro na IA espontânea (sem conteúdo).')}
}
// Desligado até que o aprendizado derivado tenha autoria e exclusão verificáveis.
export function observarGirias() {}
export async function aprenderGirias(){return []}
