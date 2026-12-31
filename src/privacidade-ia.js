// Proposta técnica: a IA não recebe conteúdo automaticamente antes de permissão explícita.
import { randomUUID } from 'node:crypto'
import { esquecerPessoa } from './conversa.js'
import { lerLista } from './listas.js'
import { lerConfigGrupo, salvarConfigGrupo, registrarConsentimentoIa, revogarConsentimentoIa, idsRevogaveisIa, observarParIa, uuidConsentimento } from './banco.js'

const CONSENTIMENTO='ia_consentimento'
const AVISO='ia_aviso_privacidade'
const idsValidos=ids=>[...new Set((ids??[]).filter(Boolean))]
export const grupoIaAtivo = jid => !jid?.endsWith('@g.us') || lerConfigGrupo(jid,'ia_ativa')==='1'
const dataAceite=id=>{
    const v=lerConfigGrupo(CONSENTIMENTO,id)
    // Um aceite legado só com o horário não permite revogar por alias com segurança.
    return uuidConsentimento.test(v??'') ? Number(v.split(':')[1]) : 0
}
export function consentiuIds(ids) {
    const lista=idsValidos(ids)
    return lista.length>0&&lista.every(id=>dataAceite(id)>0)
}
export const desdeConsentimento=ids=>Math.max(0,...idsValidos(ids).map(dataAceite))
// O token muda mesmo quando uma pessoa sai e consente novamente no mesmo milissegundo.
// Foto do estado na chegada, inclusive para pedidos que aguardam na fila de entrada.
export function capturarEstadoConsentimento(ids) {
    const lista=idsValidos(ids)
    const versoes=lista.map(id=>lerConfigGrupo(CONSENTIMENTO,id))
    return ()=>lista.every((id,i)=>lerConfigGrupo(CONSENTIMENTO,id)===versoes[i])
}
const emVoo=new Set()
export function acompanharRequisicao(permitido) {
    const controle=new AbortController()
    const item={permitido,controle}
    emVoo.add(item)
    if(!permitido())controle.abort()
    return {signal:controle.signal,finalizar:()=>emVoo.delete(item)}
}
export function capturarConsentimento(ids) {
    const lista=idsValidos(ids)
    const atual=capturarEstadoConsentimento(lista)
    return ()=>consentiuIds(lista)&&atual()
}
export function capturarPermissaoIa(ctx) {
    const consentimento=capturarConsentimento(ctx.idsDoUsuario??[ctx.usuarioId])
    const versao=lerConfigGrupo(ctx.jid,'ia_versao')
    return ()=>grupoIaAtivo(ctx.jid)&&grupoPermiteAutorIa(ctx.jid,ctx.idsDoUsuario??[ctx.usuarioId])&&lerConfigGrupo(ctx.jid,'ia_versao')===versao&&consentimento()
}
export function invalidarPermissaoGrupo(jid) {
    salvarConfigGrupo(jid,'ia_versao',randomUUID())
}
export function grupoPermiteAutorIa(jid,ids) {
    if(!jid?.endsWith('@g.us'))return true
    if(lerConfigGrupo(jid,'bot_off')==='1')return false
    const silenciados=lerLista(jid,'silenciados')
    return silenciados.length===0||!idsRevogaveisIa(idsValidos(ids)).some(id=>silenciados.includes(id))
}
export const podeUsarIa=ctx=>(!ctx.estadoIaAtual||ctx.estadoIaAtual())&&grupoIaAtivo(ctx.jid)&&grupoPermiteAutorIa(ctx.jid,ctx.idsDoUsuario??[ctx.usuarioId])&&consentiuIds(ctx.idsDoUsuario??[ctx.usuarioId])
export function avisoPrivacidade(ctx) {
    for(const id of idsValidos(ctx.idsDoUsuario??[ctx.usuarioId])) salvarConfigGrupo(AVISO,id,'1')
    const p=ctx.config.prefixo
    return `🤖 *Privacidade da IA — proposta de funcionamento*\nSeu consentimento vale para o privado e grupos com IA ligada. A IA envia ao Groq sua pergunta, nome de exibição e contexto de mensagens de pessoas que consentiram. Em grupos novos ela começa desligada; o admin precisa ligar e respostas aleatórias ficam desligadas até configuração explícita. Seus pedidos de imagem vão ao gerador de imagens. Não envie dados sensíveis nem de terceiros. A conversa recente fica só em RAM por até 3h; preferências declaradas no privado expiram em 30 dias. A IA não grava sugestões do modelo como memória. Para guardar uma preferência use !ia lembrar estilo breve|detalhado no privado. O vínculo técnico dos seus identificadores serve para a retirada funcionar com qualquer um deles. Não é possível recolher um pedido já recebido pelo provedor. Os sete backups diários expiram na rotação; cópias excepcionais de recuperação podem ter outra retenção e ficam sob controle do responsável. Histórico/gírias antigos e sem autoria não são enviados. O provedor externo pode ter sua própria retenção.\nPara aceitar: *${p}ia consentir*. Para sair e apagar suas memórias/contexto: *${p}ia sair*. Veja a memória no privado: *${p}ia memoria*; apague com *${p}ia esquecer*.`
}
export function aceitarIa(ctx) {
    const ids=idsValidos(ctx.idsDoUsuario??[ctx.usuarioId])
    if(!ids.length||!ids.every(id=>lerConfigGrupo(AVISO,id)==='1'))return false
    registrarConsentimentoIa(ids,consentiuIds(ids)?null:`aceito:${Date.now()}:${randomUUID()}`)
    return true
}
function cancelarRevogados(alvos) {
    if(!alvos.length)return
    esquecerPessoa(alvos)
    // Inclui quem fez uma pergunta usando contexto de outra pessoa que saiu.
    for(const item of emVoo)if(!item.permitido())item.controle.abort()
}
export function observarIdentidadeIa(ids) {
    cancelarRevogados(observarParIa(idsValidos(ids),randomUUID))
}
export function sairDaIa(ctx) {
    cancelarRevogados(revogarConsentimentoIa(idsValidos(ctx.idsDoUsuario??[ctx.usuarioId]),randomUUID()))
}
export const tomDaIa=jid=>lerConfigGrupo(jid,'ia_tom')==='casual'?'casual':'leve'
export function impedimentoIa(ctx) {
    if(!grupoIaAtivo(ctx.jid))return '🤖 A IA está desligada neste grupo. Somente um admin pode ligar com !ia ligar.\n'+avisoPrivacidade(ctx)
    if(!consentiuIds(ctx.idsDoUsuario??[ctx.usuarioId]))return avisoPrivacidade(ctx)
    return null
}
