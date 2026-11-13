// Forca e quiz leem letras soltas no chat. Só um dos dois pode estar rolando por grupo.
const ocupados = new Map() // jid do chat -> nome do jogo

export const jogoAtivo = (jid) => ocupados.get(jid)
export const ocupar = (jid, jogo) => ocupados.set(jid, jogo)
export const liberar = (jid, jogo) => { if (ocupados.get(jid) === jogo) ocupados.delete(jid) }
