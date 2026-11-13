// Listas guardadas como JSON nas configurações do grupo (palavras proibidas, silenciados, lista negra)
import { lerConfigGrupo, salvarConfigGrupo, apagarConfigGrupo } from './banco.js'

export function lerLista(grupo, chave) {
    try { return JSON.parse(lerConfigGrupo(grupo, chave) ?? '[]') } catch { return [] }
}
export function salvarLista(grupo, chave, lista) {
    if (lista.length) salvarConfigGrupo(grupo, chave, JSON.stringify(lista))
    else apagarConfigGrupo(grupo, chave)
}
export function adicionarNaLista(grupo, chave, item, max = 200) {
    const lista = lerLista(grupo, chave)
    if (lista.includes(item) || lista.length >= max) return false
    salvarLista(grupo, chave, [...lista, item])
    return true
}
export function removerDaLista(grupo, chave, item) {
    const lista = lerLista(grupo, chave)
    if (!lista.includes(item)) return false
    salvarLista(grupo, chave, lista.filter((x) => x !== item))
    return true
}
export const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
