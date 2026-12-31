// Proposta técnica: a IA não recebe conteúdo automaticamente antes de permissão explícita.
import { randomUUID } from 'node:crypto'
import { lerLista } from './listas.js'
import { lerConfigGrupo, salvarConfigGrupo, esquecerMemorias } from './banco.js'

const CONSENTIMENTO='ia_consentimento'
const AVISO='ia_aviso_privacidade'
const idsValidos=ids=>[...new Set((ids??[]).filter(Boolean))]
export const grupoIaAtivo = jid => !jid?.endsWith('@g.us') || lerConfigGrupo(jid,'ia_ativa')==='1'
const dataAceite=id=>{
    const v=lerConfigGrupo(CONSENTIMENTO,id)
    return /^aceito:\d+(?::[0-9a-f-]+)?$/.test(v??'') ? Number(v.split(':')[1]) : 0
}
export function consentiuIds(ids) {
    const lista=idsValidos(ids)
    return lista.length>0&&lista.every(id=>dataAceite(id)>0)
}
export const desdeConsentimento=ids=>Math.max(0,...idsValidos(ids).map(dataAceite))
// O token muda mesmo quando uma pessoa sai e consente novamente no mesmo milissegundo.
export function capturarConsentimento(ids) {
    const lista=idsValidos(ids)
    const registros=lista.map(id=>lerConfigGrupo(CONSENTIMENTO,id))
    return ()=>consentiuIds(lista)&&lista.every((id,i)=>lerConfigGrupo(CONSENTIMENTO,id)===registros[i])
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
    return !idsValidos(ids).some(id=>silenciados.includes(id))
}
export const podeUsarIa=ctx=>grupoIaAtivo(ctx.jid)&&grupoPermiteAutorIa(ctx.jid,ctx.idsDoUsuario??[ctx.usuarioId])&&consentiuIds(ctx.idsDoUsuario??[ctx.usuarioId])
export function avisoPrivacidade(ctx) {
    for(const id of idsValidos(ctx.idsDoUsuario??[ctx.usuarioId])) salvarConfigGrupo(AVISO,id,'1')
    const p=ctx.config.prefixo
    return `🤖 *Privacidade da IA — proposta de funcionamento*\nSeu consentimento vale para o privado e grupos com IA ligada. A IA envia ao Groq sua pergunta, nome de exibição e contexto de mensagens de pessoas que consentiram. Em grupos novos ela começa desligada; o admin precisa ligar e respostas aleatórias ficam desligadas até configuração explícita. Seus pedidos de imagem vão ao gerador de imagens. Não envie dados sensíveis nem de terceiros. A conversa recente fica só em RAM por até 3h; memórias da base ativa expiram em 30 dias. Backups locais (7 versões diárias) podem guardar registros anteriores até a rotação. Histórico/gírias antigos e sem autoria não são enviados. O provedor externo pode ter sua própria retenção.\nPara aceitar: *${p}ia consentir*. Para sair e apagar suas memórias/contexto: *${p}ia sair*. Veja a memória no privado: *${p}ia memoria*; apague com *${p}ia esquecer*.`
}
export function aceitarIa(ctx) {
    const ids=idsValidos(ctx.idsDoUsuario??[ctx.usuarioId])
    if(!ids.length||!ids.every(id=>lerConfigGrupo(AVISO,id)==='1'))return false
    if(!consentiuIds(ids)){
        const registro=`aceito:${Date.now()}:${randomUUID()}`
        for(const id of ids) salvarConfigGrupo(CONSENTIMENTO,id,registro)
    }
    return true
}
export function sairDaIa(ctx) {
    for(const id of idsValidos(ctx.idsDoUsuario??[ctx.usuarioId])){
        salvarConfigGrupo(CONSENTIMENTO,id,'off')
        esquecerMemorias(id)
    }
}
export const tomDaIa=jid=>lerConfigGrupo(jid,'ia_tom')==='casual'?'casual':'leve'
export function impedimentoIa(ctx) {
    if(!grupoIaAtivo(ctx.jid))return '🤖 A IA está desligada neste grupo. Somente um admin pode ligar com !ia ligar.\n'+avisoPrivacidade(ctx)
    if(!consentiuIds(ctx.idsDoUsuario??[ctx.usuarioId]))return avisoPrivacidade(ctx)
    return null
}
