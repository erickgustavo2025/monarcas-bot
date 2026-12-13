import { quemEhQuem, emLotes, confirmou } from '../../massa.js'
import { ehDono } from '../../dono.js'

// !encerrargrupo: fecha o grupo e remove TODO MUNDO (menos quem pediu, o criador e o bot). Não tem volta, então:
// só o criador do grupo ou o dono do bot pode usar, e pede código de confirmação.
async function encerrar(ctx) {
    const p = ctx.config.prefixo
    const { eu, criador, admins, membros } = quemEhQuem(await ctx.grupo(), ctx.sock, ctx.idsDoUsuario)
    if (!(eu && eu === criador) && !ehDono(ctx)) {
        return ctx.responder(`🚫 *${p}encerrargrupo* remove o grupo inteiro, então só quem *criou o grupo* (ou o dono do bot) pode usar.`)
    }
    const total = admins.length + membros.length
    if (!total) return ctx.responder('🚪 Não tem mais ninguém pra remover.')
    const comando = `${p}encerrargrupo`
    const pergunta = [
        '☢️ *FECHAR O GRUPO E REMOVER TODO MUNDO?*',
        '',
        `Vou fechar o grupo, travar as configurações, trocar o link de convite e remover *${total}* ${total === 1 ? 'pessoa' : 'pessoas'}` +
            `${admins.length ? ` (${admins.length} ${admins.length === 1 ? 'admin' : 'admins'} incluídos)` : ''}.`,
        `Ficam só você${criador && criador !== eu ? ', o criador do grupo' : ''} e eu.`,
        '',
        '⚠️ *Não tem como desfazer.* Vai devagar (uns segundos a cada 5 pessoas) pra não dar problema com o WhatsApp.'
    ].join('\n')
    if (!(await confirmou(ctx, 'encerrar_grupo', ctx.args[0], { pergunta, comando }))) return

    await ctx.sock.groupSettingUpdate(ctx.jid, 'announcement').catch(() => {})
    await ctx.sock.groupSettingUpdate(ctx.jid, 'locked').catch(() => {})
    await ctx.sock.groupRevokeInvite(ctx.jid).catch(() => {})
    const aviso = await ctx.responder(`☢️ Grupo fechado e link trocado. Removendo ${total}...`)
    const mostrar = (feitos) => ctx.editarTexto(aviso?.key, `☢️ Grupo fechado e link trocado. Removendo... ${feitos}/${total}`).catch(() => {})

    // primeiro os membros; depois os outros admins (tira o admin e remove)
    const r1 = await emLotes(ctx.sock, ctx.jid, membros.map((x) => x.id), 'remove', { aoAvancar: (f) => mostrar(f) })
    let r2 = { feitos: 0, falhas: 0, parou: null }
    if (!r1.parou && admins.length) {
        await emLotes(ctx.sock, ctx.jid, admins.map((x) => x.id), 'demote')
        r2 = await emLotes(ctx.sock, ctx.jid, admins.map((x) => x.id), 'remove', { aoAvancar: (f) => mostrar(r1.feitos + f) })
    }
    const feitos = r1.feitos + r2.feitos
    const falhas = total - feitos
    await ctx.responder([
        '☢️ *GRUPO FECHADO*',
        `✅ ${feitos} ${feitos === 1 ? 'removido' : 'removidos'}${falhas ? ` · ⚠️ ${falhas} não deu` : ''}`,
        ...(r1.parou || r2.parou ? ['🛑 Parei porque perdi o admin.'] : []),
        ...(falhas ? [`Mande *${comando}* de novo pra continuar de onde parou.`] : []),
        '',
        `Pra eu sair também, é só me remover.`
    ].join('\n'))
}

export default {
    nome: 'encerrargrupo',
    apelidos: ['nuke', 'fechartudo', 'limpargrupo', 'removertodos', 'banall', 'kickall'],
    descricao: 'Encerra o grupo: fecha, troca o link e remove todo mundo. Só quem criou o grupo (ou o dono do bot)',
    uso: 'encerrargrupo',
    soAdmin: true,
    botAdmin: true,
    executar: encerrar
}
