// Dono do bot: quem pode ligar a GPU do Kaggle (gasta a cota da SUA conta, então não é pra qualquer admin de grupo).
// Pra virar dono: o bot imprime um código no terminal quando liga; você manda !dono CODIGO no WhatsApp.
// Só quem enxerga o terminal consegue o código.
import { randomBytes } from 'node:crypto'
import { lerLista, adicionarNaLista } from './listas.js'

export const codigoDono = randomBytes(3).toString('hex')

export function ehDono(ctx) {
    const donos = lerLista('bot', 'donos')
    return donos.length > 0 && [ctx.usuarioId, ...ctx.idsDoUsuario].some((id) => donos.includes(id))
}

export function virarDono(ctx) {
    for (const id of new Set([ctx.usuarioId, ...ctx.idsDoUsuario])) adicionarNaLista('bot', 'donos', id, 20)
}

export const temDono = () => lerLista('bot', 'donos').length > 0
