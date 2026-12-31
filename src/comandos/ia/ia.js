import { iaConfigurada } from '../../groq.js'
import { preferenciasIa, salvarPreferenciaIa, idsRevogaveisIa, esquecerMemorias, limparHistoricoIA, esquecerGirias, salvarConfigGrupo, limparIaAntiga } from '../../banco.js'
import { responderComIA, ehRespostaDaIA, chanceDoGrupo, CHANCE_LIGADA, LIMITE_PERGUNTA } from '../../ia.js'
import { contextInfoDe } from '../../mensagem.js'
import { capturarPermissaoIa, grupoIaAtivo, podeUsarIa, avisoPrivacidade, aceitarIa, sairDaIa, impedimentoIa, tomDaIa, invalidarPermissaoGrupo } from '../../privacidade-ia.js'
import { esquecerConversa } from '../../conversa.js'

const ultimaVez=new Map()
export default {
    nome:'ia',
    apelidos:['ai','gpt','pergunta-ia','chatia'],
    descricao:'IA de conversa com consentimento explícito (Groq). Privacidade: ia privacidade/consentir/sair/memoria/esquecer. Admin: ia ligar/desligar, tom leve|casual, aleatorio on/off/%, limpar.',
    uso:'ia sua pergunta',
    async executar(ctx) {
        const p=ctx.config.prefixo
        const pergunta=ctx.texto.trim().replace(/^\S+\s*/,'').trim()
        const [sub,valor]=pergunta.toLowerCase().split(/\s+/)
        limparIaAntiga()

        // Controles de privacidade funcionam mesmo sem credencial do provedor.
        if(sub==='privacidade')return ctx.responder(avisoPrivacidade(ctx))
        if(sub==='consentir'){
            if(!aceitarIa(ctx))return ctx.responder(avisoPrivacidade(ctx))
            return ctx.responder('✅ Consentimento registrado para a IA. Você pode retirar com !ia sair a qualquer momento.')
        }
        if(sub==='sair'||sub==='optout'){
            sairDaIa(ctx)
            return ctx.responder('✅ Consentimento retirado. Apaguei suas memórias individuais da base ativa e contexto em RAM; não enviarei mais suas mensagens à IA. A retirada não apaga cópias de recuperação anteriores.')
        }
        // Não extrai fatos livres do contexto/modelo, só preferências escolhidas
        // pelo próprio remetente em privado, por enumeração e sem alvo externo.
        if(sub==='lembrar'){
            if(ctx.ehGrupo)return ctx.responder('🧠 Configure suas preferências no privado.')
            if(!podeUsarIa(ctx))return ctx.responder(avisoPrivacidade(ctx))
            const m=/^lembrar\s+(estilo)\s+(breve|detalhado)$/i.exec(pergunta)
            if(!m)return ctx.responder('🧠 Use !ia lembrar estilo breve ou !ia lembrar estilo detalhado.')
            salvarPreferenciaIa(ctx.usuarioId,m[1].toLowerCase(),m[2].toLowerCase())
            return ctx.responder('🧠 Preferência registrada.')
        }
        if(sub==='memoria'||sub==='memória'){
            if(!podeUsarIa(ctx))return ctx.responder('🧠 Nenhuma memória disponível.')
            const permitido=capturarPermissaoIa(ctx)
            if(ctx.ehGrupo)return ctx.responder('🧠 Para sua privacidade, veja suas memórias no chat privado com o bot.')
            const fatos=[...new Set(ctx.idsDoUsuario.flatMap(id=>preferenciasIa(id)))]
            return ctx.responder(fatos.length?`🧠 *Suas memórias locais:*\n${fatos.map(f=>'• '+f).join('\n')}\n_Apagar: ${p}ia esquecer_`:'🧠 Nenhuma memória local.',permitido)
        }
        if(sub==='esquecer'){
            let n=0
            for(const id of idsRevogaveisIa(ctx.idsDoUsuario))n+=esquecerMemorias(id)
            return ctx.responder(`🧠 Apaguei ${n} memória(s) individual(is).`)
        }

        if(sub==='ligar'||sub==='desligar'){
            if(!ctx.ehGrupo)return ctx.responder('🤖 Este controle é por grupo; no privado, use !ia consentir ou !ia sair.')
            if(!await ctx.souAdmin())return ctx.responder('🚫 Só admin altera a IA do grupo.')
            const ativa=sub==='ligar'
            invalidarPermissaoGrupo(ctx.jid)
            salvarConfigGrupo(ctx.jid,'ia_ativa',ativa?'1':'0')
            salvarConfigGrupo(ctx.jid,'ia_aleatorio','off')
            if(!ativa)esquecerConversa(ctx.jid)
            return ctx.responder(ativa?'🤖 IA ligada no grupo, somente para quem consentir individualmente; aleatório continua desligado.':'🤖 IA do grupo desligada. Contexto volátil apagado.')
        }
        if(sub==='tom'){
            if(!ctx.ehGrupo)return ctx.responder('🤖 O tom no privado é leve.')
            if(!valor)return ctx.responder(`🤖 Tom atual: *${tomDaIa(ctx.jid)}*. Admin pode usar !ia tom leve|casual.`)
            if(!await ctx.souAdmin())return ctx.responder('🚫 Só admin muda o tom.')
            if(!['leve','casual'].includes(valor))return ctx.responder('Use !ia tom leve ou !ia tom casual.')
            salvarConfigGrupo(ctx.jid,'ia_tom',valor)
            return ctx.responder(`🤖 Tom *${valor}*: gentil, sem insultos ou humilhação.`)
        }
        if(sub==='limpar'){
            if(ctx.ehGrupo&&!await ctx.souAdmin())return ctx.responder('🚫 Só admin pode apagar o contexto do grupo.')
            invalidarPermissaoGrupo(ctx.jid);limparHistoricoIA(ctx.jid);esquecerConversa(ctx.jid);esquecerGirias(ctx.jid)
            return ctx.responder('🧹 Apaguei histórico/contexto e gírias legadas deste chat.')
        }
        if(sub==='girias'||sub==='gírias'){
            if(valor==='esquecer'&&ctx.ehGrupo&&await ctx.souAdmin()){
                esquecerGirias(ctx.jid);return ctx.responder('🗣️ Gírias legadas apagadas.')
            }
            return ctx.responder('🗣️ Aprendizado de gírias e uso de gírias legadas pausados até haver exclusão por autor verificável.')
        }
        if(sub==='aleatorio'||sub==='aleatório'){
            if(!ctx.ehGrupo)return ctx.responder('🎲 Isso é configurado por grupo.')
            if(!valor)return ctx.responder(`🎲 Chance atual: *${chanceDoGrupo(ctx.jid)}%* (padrão desligado). Admin: !ia aleatorio on|off|1-30.`)
            if(!await ctx.souAdmin())return ctx.responder('🚫 Só admin muda isso.')
            if(!grupoIaAtivo(ctx.jid)&&valor!=='off')return ctx.responder('🤖 Ligue a IA do grupo primeiro.')
            const n=valor==='on'?CHANCE_LIGADA:valor==='off'?'off':Number(valor)
            if(n!=='off'&&(!Number.isInteger(n)||n<1||n>30))return ctx.responder('Use on, off ou um inteiro de 1 a 30.')
            salvarConfigGrupo(ctx.jid,'ia_aleatorio',n)
            return ctx.responder(n==='off'?'🤐 Respostas aleatórias desligadas.':`🎲 ${n}% de chance apenas em mensagens de pessoas que consentiram.`)
        }

        const impedimento=impedimentoIa(ctx)
        if(impedimento)return ctx.responder(impedimento)
        if(!iaConfigurada())return ctx.responder('🤖 A IA ainda não foi configurada.')
        const q=contextInfoDe(ctx.m.message)?.quotedMessage
        if(!pergunta&&!q)return ctx.responder(`🤖 Pergunte com *${p}ia como funciona um buraco negro?*.`)
        if(pergunta.length>LIMITE_PERGUNTA)return ctx.responder(`🤖 Textão demais (máx. ${LIMITE_PERGUNTA} caracteres).`)
        await responderComIA(ctx,pergunta)
    },
    async escutar(ctx) {
        if(!iaConfigurada()||!podeUsarIa(ctx)||!ehRespostaDaIA(ctx.jid,contextInfoDe(ctx.m.message)?.stanzaId))return false
        if(Date.now()-(ultimaVez.get(ctx.usuarioId)??0)<6000)return true
        ultimaVez.set(ctx.usuarioId,Date.now())
        await responderComIA(ctx,ctx.texto.slice(0,LIMITE_PERGUNTA),{porResposta:true})
        return true
    }
}
