// Missões diárias: 3 por pessoa por dia, sorteadas de forma fixa pro dia (todo mundo tem as suas).
// Concluiu: ganha as moedas na hora. Concluiu as 3: ganha um baú raro.
import { createHash } from 'node:crypto'
import { missoesDoDia, criarMissao, avancarMissao, darItem, lerConfigGrupo, salvarConfigGrupo } from './banco.js'

// tipo: [emoji, texto, [mín, máx], recompensa]
export const TIPOS = {
    batalha: ['⚔️', 'Vença {n} monstro{s} caçando (!rpg)', [3, 5], 350],
    historia: ['📖', 'Vença {n} missão{oes} da história (!rpg)', [1, 3], 450],
    pvp: ['🤺', 'Jogue {n} PvP (!pvp)', [1, 2], 400],
    aposta: ['🎰', 'Faça {n} apostas no cassino', [3, 6], 300],
    trabalho: ['💼', 'Trabalhe {n} vezes (!trabalhar)', [2, 3], 250],
    coleta: ['⛏️', 'Minere ou pesque {n} vezes', [2, 3], 300],
    bau: ['🎁', 'Abra {n} baú (!bau)', [1, 1], 300]
}

export const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
const hash = (t) => createHash('sha256').update(t).digest().readUInt32BE(0)

export function garantirMissoes(usuario) {
    const dia = hoje()
    const atuais = missoesDoDia(usuario, dia)
    if (atuais.length) return atuais
    const escolhidas = Object.keys(TIPOS).sort((a, b) => hash(usuario + dia + a) - hash(usuario + dia + b)).slice(0, 3)
    for (const tipo of escolhidas) {
        const [, , [min, max], recompensa] = TIPOS[tipo]
        criarMissao(usuario, dia, tipo, min + (hash(usuario + dia + tipo + 'n') % (max - min + 1)), recompensa)
    }
    return missoesDoDia(usuario, dia)
}

// {s} e {oes} viram o plural quando o alvo passa de 1 ("1 missão", "3 missões")
export const textoMissao = (m) => TIPOS[m.tipo][1].replace('{n}', m.alvo).replace('{s}', m.alvo > 1 ? 's' : '').replace('missão{oes}', m.alvo > 1 ? 'missões' : 'missão')

// Avança a missão do tipo (se a pessoa tiver ela hoje). Retorna mensagens pra mandar no chat.
export function progredir(usuario, tipo, qtd = 1) {
    if (!TIPOS[tipo]) return []
    garantirMissoes(usuario)
    const dia = hoje()
    const concluida = avancarMissao(usuario, dia, tipo, qtd)
    if (!concluida) return []
    const msgs = [`🎯 *Missão concluída!* ${TIPOS[tipo][0]} ${textoMissao(concluida)}\n+${concluida.recompensa} 🪙`]
    const todas = missoesDoDia(usuario, dia)
    const chave = `${usuario}:${dia}`
    if (todas.every((m) => m.concluida) && !lerConfigGrupo('missao_bonus', chave)) {
        salvarConfigGrupo('missao_bonus', chave, '1')
        darItem(usuario, 'bau_raro', 1)
        msgs.push('🏅 *Todas as missões de hoje concluídas!* Você ganhou um 🔵 *Baú Raro* (use *!bau*).')
    }
    return msgs
}
