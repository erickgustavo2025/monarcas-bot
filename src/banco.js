import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
// MONARCAS_DB existe só pra testes (arquivo temporário)
const arquivo = process.env.MONARCAS_DB ?? path.join(raiz, 'dados', 'monarcas.sqlite')
mkdirSync(path.dirname(arquivo), { recursive: true })

const db = new DatabaseSync(arquivo)
db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS usuarios (
        id TEXT PRIMARY KEY,
        nome TEXT NOT NULL,
        moedas INTEGER NOT NULL DEFAULT 0 CHECK (moedas >= 0),
        ultimo_daily INTEGER NOT NULL DEFAULT 0,
        criado_em INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inventario (
        usuario TEXT NOT NULL,
        item TEXT NOT NULL,
        qtd INTEGER NOT NULL CHECK (qtd >= 0),
        PRIMARY KEY (usuario, item)
    );
    CREATE TABLE IF NOT EXISTS config_grupo (
        grupo TEXT NOT NULL,
        chave TEXT NOT NULL,
        valor TEXT NOT NULL,
        PRIMARY KEY (grupo, chave)
    );
    CREATE TABLE IF NOT EXISTS avisos (
        grupo TEXT NOT NULL,
        usuario TEXT NOT NULL,
        total INTEGER NOT NULL,
        PRIMARY KEY (grupo, usuario)
    );
`)

// Migração: colunas novas em bancos criados antes (não perde nada do que já existe)
function migrar(tabela, novas) {
    const colunas = db.prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name)
    for (const [coluna, tipo] of Object.entries(novas)) {
        if (!colunas.includes(coluna)) db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${coluna} ${tipo}`)
    }
}
migrar('usuarios', {
    xp: 'INTEGER NOT NULL DEFAULT 0',
    bio: "TEXT NOT NULL DEFAULT ''",
    escudo_ate: 'INTEGER NOT NULL DEFAULT 0',
    banco: 'INTEGER NOT NULL DEFAULT 0',
    rendimento_em: 'INTEGER NOT NULL DEFAULT 0',
    sequencia: 'INTEGER NOT NULL DEFAULT 0', // dias seguidos de !daily
    assaltado_em: 'INTEGER NOT NULL DEFAULT 0' // proteção depois de ser roubado
})

// Reentrante: uma transação dentro de outra só roda (a de fora faz o COMMIT/ROLLBACK)
function transacao(fn) {
    if (db.isTransaction) return fn()
    db.exec('BEGIN IMMEDIATE')
    try {
        const resultado = fn()
        db.exec('COMMIT')
        return resultado
    } catch (erro) {
        db.exec('ROLLBACK')
        throw erro
    }
}

const MOEDAS_INICIAIS = 100

// ---------- usuários e moedas ----------
const sqlObter = db.prepare(`
    INSERT INTO usuarios (id, nome, moedas, criado_em) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET nome = excluded.nome
`)
const sqlGarantir = db.prepare('INSERT OR IGNORE INTO usuarios (id, nome, moedas, criado_em) VALUES (?, ?, ?, ?)')
const sqlBuscar = db.prepare('SELECT * FROM usuarios WHERE id = ?')
const sqlMudar = db.prepare('UPDATE usuarios SET moedas = moedas + ? WHERE id = ? AND moedas + ? >= 0')
const sqlDaily = db.prepare(`
    UPDATE usuarios SET moedas = moedas + ?, ultimo_daily = ?
    WHERE id = ? AND ultimo_daily + ? <= ?
`)
const sqlPosicao = db.prepare('SELECT COUNT(*) + 1 AS posicao FROM usuarios WHERE moedas > ?')
const sqlTopo = db.prepare('SELECT nome, moedas FROM usuarios ORDER BY moedas DESC, criado_em ASC LIMIT ?')
const sqlTotal = db.prepare('SELECT COUNT(*) AS total FROM usuarios')

// Cria o usuário na primeira vez e atualiza o nome (pushName) nas seguintes.
export function obterUsuario(id, nome) {
    sqlObter.run(id, nome, MOEDAS_INICIAIS, Date.now())
    return sqlBuscar.get(id)
}

// Garante que existe (ex: alguém que recebeu moedas mas nunca falou com o bot). Não mexe no nome.
export function garantirUsuario(id, nome = 'Jogador') {
    sqlGarantir.run(id, nome, MOEDAS_INICIAIS, Date.now())
    return sqlBuscar.get(id)
}

export const buscarUsuario = (id) => sqlBuscar.get(id)

// delta positivo ganha, negativo perde. Retorna false se não tem saldo (nunca fica negativo).
export function mudarMoedas(id, delta) {
    return sqlMudar.run(delta, id, delta).changes === 1
}

// Move moedas de um usuário pra outro de forma atômica. false se faltou saldo.
export function transferir(de, para, valor) {
    return transacao(() => {
        if (sqlMudar.run(-valor, de, -valor).changes !== 1) return false
        sqlMudar.run(valor, para, valor)
        return true
    })
}

// Resgata o daily se já passou o intervalo. Retorna false se ainda não liberou.
export function resgatarDaily(id, recompensa, intervaloMs) {
    const agora = Date.now()
    return sqlDaily.run(recompensa, agora, id, intervaloMs, agora).changes === 1
}

export const posicaoNoRank = (moedas) => sqlPosicao.get(moedas).posicao
export const topo = (limite = 10) => sqlTopo.all(limite)
export const totalDeUsuarios = () => sqlTotal.get().total

// ---------- xp e nível ----------
export const nivelDoXp = (xp) => Math.floor(Math.sqrt(xp / 40)) + 1
export const xpDoNivel = (nivel) => (nivel - 1) ** 2 * 40 // xp mínimo pra estar nesse nível

const sqlXp = db.prepare('UPDATE usuarios SET xp = xp + ? WHERE id = ?')
const sqlTopoXp = db.prepare('SELECT nome, xp FROM usuarios ORDER BY xp DESC, criado_em ASC LIMIT ?')

// Soma xp e diz se subiu de nível.
export function ganharXp(id, quantidade) {
    const antes = sqlBuscar.get(id)
    if (!antes) return { subiu: false }
    sqlXp.run(quantidade, id)
    const nivelAntes = nivelDoXp(antes.xp)
    const nivelDepois = nivelDoXp(antes.xp + quantidade)
    return { subiu: nivelDepois > nivelAntes, nivel: nivelDepois }
}
export const topoPorXp = (limite = 10) => sqlTopoXp.all(limite)

export const definirBio = (id, bio) => db.prepare('UPDATE usuarios SET bio = ? WHERE id = ?').run(bio, id)
export const definirEscudo = (id, ate) => db.prepare('UPDATE usuarios SET escudo_ate = ? WHERE id = ?').run(ate, id)

// ---------- inventário ----------
const sqlDarItem = db.prepare(`
    INSERT INTO inventario (usuario, item, qtd) VALUES (?, ?, ?)
    ON CONFLICT(usuario, item) DO UPDATE SET qtd = qtd + excluded.qtd
`)
const sqlTirarItem = db.prepare('UPDATE inventario SET qtd = qtd - ? WHERE usuario = ? AND item = ? AND qtd >= ?')

export const darItem = (usuario, item, qtd = 1) => sqlDarItem.run(usuario, item, qtd)
export const tirarItem = (usuario, item, qtd = 1) => sqlTirarItem.run(qtd, usuario, item, qtd).changes === 1
export const quantidadeDoItem = (usuario, item) =>
    db.prepare('SELECT qtd FROM inventario WHERE usuario = ? AND item = ?').get(usuario, item)?.qtd ?? 0
export const listarInventario = (usuario) =>
    db.prepare('SELECT item, qtd FROM inventario WHERE usuario = ? AND qtd > 0 ORDER BY item').all(usuario)

// Compra: cobra as moedas e entrega o item juntos (ou nada acontece).
export function comprarItem(usuario, item, qtd, preco) {
    return transacao(() => {
        if (sqlMudar.run(-preco, usuario, -preco).changes !== 1) return false
        sqlDarItem.run(usuario, item, qtd)
        return true
    })
}

// Venda pro bot: tira o item e paga juntos (ou nada acontece). false se não tem a quantidade.
export function venderItem(usuario, item, qtd, valor) {
    return transacao(() => {
        if (sqlTirarItem.run(qtd, usuario, item, qtd).changes !== 1) return false
        sqlMudar.run(valor, usuario, valor)
        return true
    })
}

// ---------- configurações e avisos por grupo ----------
export const lerConfigGrupo = (grupo, chave) =>
    db.prepare('SELECT valor FROM config_grupo WHERE grupo = ? AND chave = ?').get(grupo, chave)?.valor
export const salvarConfigGrupo = (grupo, chave, valor) =>
    db.prepare(`
        INSERT INTO config_grupo (grupo, chave, valor) VALUES (?, ?, ?)
        ON CONFLICT(grupo, chave) DO UPDATE SET valor = excluded.valor
    `).run(grupo, chave, String(valor))
export const apagarConfigGrupo = (grupo, chave) =>
    db.prepare('DELETE FROM config_grupo WHERE grupo = ? AND chave = ?').run(grupo, chave)
// grupos em que a config `chave` guarda uma hora (ms) que já passou (ex.: reabrir_em do !fechar 30m)
export const configsVencidas = (chave, agora = Date.now()) =>
    db.prepare('SELECT grupo, valor FROM config_grupo WHERE chave = ? AND CAST(valor AS INTEGER) <= ?').all(chave, agora)

export function adicionarAviso(grupo, usuario) {
    db.prepare(`
        INSERT INTO avisos (grupo, usuario, total) VALUES (?, ?, 1)
        ON CONFLICT(grupo, usuario) DO UPDATE SET total = total + 1
    `).run(grupo, usuario)
    return avisosDe(grupo, usuario)
}
export const avisosDe = (grupo, usuario) =>
    db.prepare('SELECT total FROM avisos WHERE grupo = ? AND usuario = ?').get(grupo, usuario)?.total ?? 0
export const limparAvisos = (grupo, usuario) =>
    db.prepare('DELETE FROM avisos WHERE grupo = ? AND usuario = ?').run(grupo, usuario)

// ---------- lembretes ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS lembretes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        jid TEXT NOT NULL,
        usuario TEXT NOT NULL,
        mencao TEXT NOT NULL,
        quando INTEGER NOT NULL,
        texto TEXT NOT NULL
    );
`)
export const criarLembrete = ({ jid, usuario, mencao, quando, texto }) =>
    db.prepare('INSERT INTO lembretes (jid, usuario, mencao, quando, texto) VALUES (?, ?, ?, ?, ?)').run(jid, usuario, mencao, quando, texto)
export const lembretesDe = (usuario) =>
    db.prepare('SELECT * FROM lembretes WHERE usuario = ? ORDER BY quando').all(usuario)
export const apagarLembretesDe = (usuario) => db.prepare('DELETE FROM lembretes WHERE usuario = ?').run(usuario)
export const lembretesVencidos = (agora = Date.now()) =>
    db.prepare('SELECT * FROM lembretes WHERE quando <= ? ORDER BY quando LIMIT 20').all(agora)
export const apagarLembrete = (id) => db.prepare('DELETE FROM lembretes WHERE id = ?').run(id)

// ---------- enquetes (o bot guarda a enquete e conta os votos; o WhatsApp não faz isso sozinho) ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS enquetes (
        id TEXT PRIMARY KEY,          -- id da mensagem da enquete
        jid TEXT NOT NULL,
        criador TEXT NOT NULL,        -- quem pediu (id do usuário)
        segredo TEXT NOT NULL,        -- chave que decifra os votos (base64)
        pergunta TEXT NOT NULL,
        opcoes TEXT NOT NULL,         -- JSON
        multi INTEGER NOT NULL DEFAULT 0,
        criada INTEGER NOT NULL,
        fim INTEGER,                  -- NULL = sem prazo
        encerrada INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS enquete_votos (
        enquete TEXT NOT NULL,
        votante TEXT NOT NULL,
        selecionadas TEXT NOT NULL,   -- JSON: hashes (hex) das opções escolhidas
        ts INTEGER NOT NULL,
        PRIMARY KEY (enquete, votante)
    );
`)
export const criarEnquete = (e) =>
    db.prepare('INSERT INTO enquetes (id, jid, criador, segredo, pergunta, opcoes, multi, criada, fim) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(e.id, e.jid, e.criador, e.segredo, e.pergunta, JSON.stringify(e.opcoes), e.multi ? 1 : 0, Date.now(), e.fim ?? null)
const lerEnquete = (r) => (r ? { ...r, opcoes: JSON.parse(r.opcoes), multi: Boolean(r.multi) } : undefined)
export const buscarEnquete = (id) => lerEnquete(db.prepare('SELECT * FROM enquetes WHERE id = ?').get(id))
export const ultimaEnqueteDoChat = (jid) => lerEnquete(db.prepare('SELECT * FROM enquetes WHERE jid = ? ORDER BY criada DESC LIMIT 1').get(jid))
export const enquetesVencidas = (agora = Date.now()) =>
    db.prepare('SELECT * FROM enquetes WHERE encerrada = 0 AND fim IS NOT NULL AND fim <= ? ORDER BY fim LIMIT 10').all(agora).map(lerEnquete)
export const encerrarEnquete = (id) => db.prepare('UPDATE enquetes SET encerrada = 1 WHERE id = ?').run(id)
// Cada pessoa tem um voto por enquete (o último vale). ids = todos os ids conhecidos dela, pra não contar duas vezes (LID e número).
export function salvarVoto(enquete, votante, ids, selecionadas, ts) {
    transacao(() => {
        for (const id of ids) db.prepare('DELETE FROM enquete_votos WHERE enquete = ? AND votante = ?').run(enquete, id)
        db.prepare('INSERT OR REPLACE INTO enquete_votos (enquete, votante, selecionadas, ts) VALUES (?, ?, ?, ?)').run(enquete, votante, JSON.stringify(selecionadas), ts)
    })
}
export const votosDaEnquete = (id) => db.prepare('SELECT votante, selecionadas FROM enquete_votos WHERE enquete = ?').all(id).map((r) => ({ votante: r.votante, selecionadas: JSON.parse(r.selecionadas) }))
export function limparEnquetesAntigas(maxIdadeMs = 30 * 86_400_000) {
    const corte = Date.now() - maxIdadeMs
    db.prepare('DELETE FROM enquete_votos WHERE enquete IN (SELECT id FROM enquetes WHERE criada < ?)').run(corte)
    db.prepare('DELETE FROM enquetes WHERE criada < ?').run(corte)
}

// ---------- banco (dinheiro guardado não pode ser roubado) ----------
export function depositar(id, valor) {
    return db.prepare('UPDATE usuarios SET moedas = moedas - ?, banco = banco + ? WHERE id = ? AND moedas >= ?').run(valor, valor, id, valor).changes === 1
}
export function sacar(id, valor) {
    return db.prepare('UPDATE usuarios SET banco = banco - ?, moedas = moedas + ? WHERE id = ? AND banco >= ?').run(valor, valor, id, valor).changes === 1
}
// Rendimento: percentual do que está no banco, uma vez por intervalo, com teto. Retorna o ganho (ou null se ainda não liberou).
export function resgatarRendimento(id, taxa, intervaloMs, teto) {
    return transacao(() => {
        const u = sqlBuscar.get(id)
        const agora = Date.now()
        if (!u || u.rendimento_em + intervaloMs > agora) return null
        const ganho = Math.min(teto, Math.floor(u.banco * taxa))
        db.prepare('UPDATE usuarios SET banco = banco + ?, rendimento_em = ? WHERE id = ?').run(ganho, agora, id)
        return ganho
    })
}

// ---------- casamento ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS casais (
        usuario_a TEXT PRIMARY KEY,
        usuario_b TEXT NOT NULL UNIQUE,
        desde INTEGER NOT NULL
    );
`)
export const casalDe = (id) => {
    const linha = db.prepare('SELECT * FROM casais WHERE usuario_a = ? OR usuario_b = ?').get(id, id)
    return linha && { parceiro: linha.usuario_a === id ? linha.usuario_b : linha.usuario_a, desde: linha.desde }
}
export function casar(a, b) {
    return transacao(() => {
        if (casalDe(a) || casalDe(b)) return false
        db.prepare('INSERT INTO casais (usuario_a, usuario_b, desde) VALUES (?, ?, ?)').run(a, b, Date.now())
        return true
    })
}
export const divorciar = (id) => db.prepare('DELETE FROM casais WHERE usuario_a = ? OR usuario_b = ?').run(id, id).changes > 0

// ---------- rpg ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS herois (
        usuario TEXT PRIMARY KEY,
        classe TEXT NOT NULL,
        nivel INTEGER NOT NULL DEFAULT 1,
        xp INTEGER NOT NULL DEFAULT 0,
        hp INTEGER NOT NULL,
        hp_ts INTEGER NOT NULL,
        arma TEXT NOT NULL DEFAULT 'graveto',
        armadura TEXT NOT NULL DEFAULT 'trapos',
        vitorias INTEGER NOT NULL DEFAULT 0,
        derrotas INTEGER NOT NULL DEFAULT 0
    );
`)
migrar('herois', {
    rating: 'INTEGER NOT NULL DEFAULT 1000', // ranking PvP (Elo)
    pvp_v: 'INTEGER NOT NULL DEFAULT 0',
    pvp_d: 'INTEGER NOT NULL DEFAULT 0',
    capitulo: 'INTEGER NOT NULL DEFAULT 1', // modo história
    fase: 'INTEGER NOT NULL DEFAULT 1',
    ciclo: 'INTEGER NOT NULL DEFAULT 0', // Novo Jogo+ (quantas vezes zerou)
    energia: 'INTEGER NOT NULL DEFAULT 15',
    energia_ts: 'INTEGER NOT NULL DEFAULT 0',
    acessorio: "TEXT NOT NULL DEFAULT ''",
    local: "TEXT NOT NULL DEFAULT ''", // lugar do mapa onde o herói está ('' = ainda não escolheu: vai pra vila)
    tutorial: 'INTEGER NOT NULL DEFAULT 99', // passo do tutorial do Ancião; 99 = concluído (heróis antigos já sabem jogar)
    seq_dias: 'INTEGER NOT NULL DEFAULT 0', // dias seguidos jogando
    seq_ultimo: "TEXT NOT NULL DEFAULT ''", // último dia (AAAA-MM-DD) que contou pra sequência
    auto_pocao: 'INTEGER NOT NULL DEFAULT 1', // 1 = bebe poção sozinho nas lutas automáticas quando a vida cai
    renascimentos: 'INTEGER NOT NULL DEFAULT 0', // quantas vezes renasceu (volta pro nível 1 com bônus permanentes)
    refino_arma: 'INTEGER NOT NULL DEFAULT 0', // +0..+10 (Ferreira; volta a 0 ao trocar de arma)
    refino_armadura: 'INTEGER NOT NULL DEFAULT 0',
    torre_andar: 'INTEGER NOT NULL DEFAULT 1', // Torre Infinita: andar a enfrentar nesta semana
    torre_recorde: 'INTEGER NOT NULL DEFAULT 0', // maior andar vencido em qualquer semana
    torre_semana: "TEXT NOT NULL DEFAULT ''", // segunda-feira (AAAA-MM-DD) da temporada do torre_andar
    migrou_loot: 'INTEGER NOT NULL DEFAULT 0' // 1 = arma, armadura e acessório já viraram itens do arsenal
})
// Bestiário: quantos de cada monstro o herói já derrotou
db.exec(`
    CREATE TABLE IF NOT EXISTS bestiario (
        usuario TEXT NOT NULL,
        monstro TEXT NOT NULL,
        qtd INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (usuario, monstro)
    );
`)
const sqlAbate = db.prepare('INSERT INTO bestiario (usuario, monstro, qtd) VALUES (?, ?, 1) ON CONFLICT(usuario, monstro) DO UPDATE SET qtd = qtd + 1')
// Conta um monstro derrotado. Devolve true se foi o primeiro daquele tipo (pra comemorar a figura nova).
export const registrarAbate = (usuario, monstro) => transacao(() => {
    const novo = !db.prepare('SELECT 1 FROM bestiario WHERE usuario = ? AND monstro = ?').get(usuario, monstro)
    sqlAbate.run(usuario, monstro)
    return novo
})
export const bestiarioDe = (usuario) => Object.fromEntries(db.prepare('SELECT monstro, qtd FROM bestiario WHERE usuario = ?').all(usuario).map((r) => [r.monstro, r.qtd]))

const COLUNAS_HEROI = db.prepare('PRAGMA table_info(herois)').all().map((c) => c.name).filter((c) => c !== 'usuario')
export const buscarHeroi = (usuario) => db.prepare('SELECT * FROM herois WHERE usuario = ?').get(usuario)
export const criarHeroi = (usuario, classe, hp) =>
    db.prepare('INSERT INTO herois (usuario, classe, hp, hp_ts) VALUES (?, ?, ?, ?)').run(usuario, classe, hp, Date.now())
const sqlSalvarHeroi = db.prepare(`UPDATE herois SET ${COLUNAS_HEROI.map((c) => `${c} = ?`).join(', ')} WHERE usuario = ?`)
export const salvarHeroi = (h) => sqlSalvarHeroi.run(...COLUNAS_HEROI.map((c) => h[c]), h.usuario)
export const topPvp = (limite = 10) =>
    db.prepare('SELECT h.*, u.nome FROM herois h LEFT JOIN usuarios u ON u.id = h.usuario WHERE h.pvp_v + h.pvp_d > 0 ORDER BY rating DESC LIMIT ?').all(limite)
export const topHerois = (limite = 10) =>
    db.prepare('SELECT h.*, u.nome FROM herois h LEFT JOIN usuarios u ON u.id = h.usuario ORDER BY renascimentos DESC, nivel DESC, xp DESC LIMIT ?').all(limite)

// ---------- arsenal: equipamentos únicos (cada um com a sua rolagem de nascença) ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS equipamentos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario TEXT NOT NULL,
        base TEXT NOT NULL,
        raridade TEXT NOT NULL,
        rolagens TEXT NOT NULL DEFAULT '{}',
        refino INTEGER NOT NULL DEFAULT 0,
        slot TEXT,
        runas TEXT NOT NULL DEFAULT '[]',
        travado INTEGER NOT NULL DEFAULT 0,
        origem TEXT NOT NULL DEFAULT '',
        criado INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS equipamentos_usuario ON equipamentos (usuario);
    CREATE TABLE IF NOT EXISTS boss_pity (
        usuario TEXT NOT NULL,
        boss TEXT NOT NULL,
        sem_lendario INTEGER NOT NULL DEFAULT 0,
        vitorias INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (usuario, boss)
    );
    CREATE TABLE IF NOT EXISTS descobertas (
        chave TEXT PRIMARY KEY,
        usuario TEXT NOT NULL,
        quando INTEGER NOT NULL
    );
`)
const lerEquip = (r) => r && { ...r, rolagens: JSON.parse(r.rolagens || '{}'), runas: JSON.parse(r.runas || '[]') }
export const criarEquipamento = (usuario, { base, raridade, rolagens = {}, refino = 0, slot = null, origem = '' }) =>
    Number(db.prepare('INSERT INTO equipamentos (usuario, base, raridade, rolagens, refino, slot, origem, criado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(usuario, base, raridade, JSON.stringify(rolagens), refino, slot, origem, Date.now()).lastInsertRowid)
export const buscarEquipamento = (id) => lerEquip(db.prepare('SELECT * FROM equipamentos WHERE id = ?').get(id))
export const equipamentosDe = (usuario) => db.prepare('SELECT * FROM equipamentos WHERE usuario = ? ORDER BY id DESC').all(usuario).map(lerEquip)
export const equipadosDe = (usuario) => db.prepare('SELECT * FROM equipamentos WHERE usuario = ? AND slot IS NOT NULL').all(usuario).map(lerEquip)
// Põe no slot (o que estava nele volta pro arsenal)
export const equiparNoSlot = (usuario, id, slot) => transacao(() => {
    db.prepare('UPDATE equipamentos SET slot = NULL WHERE usuario = ? AND slot = ?').run(usuario, slot)
    db.prepare('UPDATE equipamentos SET slot = ? WHERE id = ? AND usuario = ?').run(slot, id, usuario)
})
export const desequiparSlot = (usuario, slot) => db.prepare('UPDATE equipamentos SET slot = NULL WHERE usuario = ? AND slot = ?').run(usuario, slot).changes > 0
// as runas que estavam encaixadas nele voltam soltas
export const apagarEquipamento = (id) => {
    db.prepare('UPDATE runas SET arma = NULL WHERE arma = ?').run(id)
    return db.prepare('DELETE FROM equipamentos WHERE id = ?').run(id).changes > 0
}
export const salvarEquipamento = (e) => db.prepare('UPDATE equipamentos SET refino = ?, travado = ?, runas = ? WHERE id = ?').run(e.refino ?? 0, e.travado ? 1 : 0, JSON.stringify(e.runas ?? []), e.id)
export const contarEquipamentos = (usuario) => db.prepare('SELECT COUNT(*) AS n FROM equipamentos WHERE usuario = ?').get(usuario).n
// Proteção contra azar dos bosses: vitórias seguidas sem Lendário (ou melhor) por herói e boss
export const pityDe = (usuario, boss) => db.prepare('SELECT * FROM boss_pity WHERE usuario = ? AND boss = ?').get(usuario, boss) ?? { usuario, boss, sem_lendario: 0, vitorias: 0 }
export const salvarPity = (p) => db.prepare('INSERT INTO boss_pity (usuario, boss, sem_lendario, vitorias) VALUES (?, ?, ?, ?) ON CONFLICT(usuario, boss) DO UPDATE SET sem_lendario = excluded.sem_lendario, vitorias = excluded.vitorias')
    .run(p.usuario, p.boss, p.sem_lendario, p.vitorias)
// Descobertas do bot inteiro (ex.: o primeiro Secreto): só a primeira vez grava
export const descoberta = (chave) => db.prepare('SELECT * FROM descobertas WHERE chave = ?').get(chave)
export const registrarDescoberta = (chave, usuario) => db.prepare('INSERT OR IGNORE INTO descobertas (chave, usuario, quando) VALUES (?, ?, ?)').run(chave, usuario, Date.now()).changes > 0
export const fazerTransacao = (fn) => transacao(fn)

// Runas: cada uma tem tipo, raridade e qualidade de nascença. arma = id do equipamento onde está encaixada (ou NULL)
db.exec(`
    CREATE TABLE IF NOT EXISTS runas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario TEXT NOT NULL,
        tipo TEXT NOT NULL,
        raridade TEXT NOT NULL,
        q REAL NOT NULL,
        arma INTEGER,
        travado INTEGER NOT NULL DEFAULT 0,
        criado INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS runas_usuario ON runas (usuario);
`)
export const criarRuna = (usuario, { tipo, raridade, q }) =>
    Number(db.prepare('INSERT INTO runas (usuario, tipo, raridade, q, criado) VALUES (?, ?, ?, ?, ?)').run(usuario, tipo, raridade, q, Date.now()).lastInsertRowid)
export const buscarRuna = (id) => db.prepare('SELECT * FROM runas WHERE id = ?').get(id)
export const runasDe = (usuario) => db.prepare('SELECT * FROM runas WHERE usuario = ? ORDER BY id DESC').all(usuario)
export const runasNaArma = (arma) => db.prepare('SELECT * FROM runas WHERE arma = ? ORDER BY id').all(arma)
export const encaixarRuna = (id, arma) => db.prepare('UPDATE runas SET arma = ? WHERE id = ?').run(arma, id).changes > 0
export const travarRuna = (id, travado) => db.prepare('UPDATE runas SET travado = ? WHERE id = ?').run(travado ? 1 : 0, id).changes > 0
export const apagarRuna = (id) => db.prepare('DELETE FROM runas WHERE id = ?').run(id).changes > 0

// ---------- atividade dos membros nos grupos (pra !sider e !ativos) ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS atividade (
        grupo TEXT NOT NULL,
        usuario TEXT NOT NULL,
        ultima INTEGER NOT NULL,
        total INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (grupo, usuario)
    );
    CREATE TABLE IF NOT EXISTS rastreio (
        grupo TEXT PRIMARY KEY,
        desde INTEGER NOT NULL
    );
`)
const sqlAtividade = db.prepare(`
    INSERT INTO atividade (grupo, usuario, ultima, total) VALUES (?, ?, ?, 1)
    ON CONFLICT(grupo, usuario) DO UPDATE SET ultima = excluded.ultima, total = total + 1
`)
const sqlRastreio = db.prepare('INSERT OR IGNORE INTO rastreio (grupo, desde) VALUES (?, ?)')
export function registrarAtividade(grupo, usuario) {
    const agora = Date.now()
    sqlRastreio.run(grupo, agora)
    sqlAtividade.run(grupo, usuario, agora)
}
export const atividadeDoGrupo = (grupo) =>
    new Map(db.prepare('SELECT usuario, ultima, total FROM atividade WHERE grupo = ?').all(grupo).map((r) => [r.usuario, r]))
export const rastreandoDesde = (grupo) => db.prepare('SELECT desde FROM rastreio WHERE grupo = ?').get(grupo)?.desde
export const topAtivos = (grupo, limite = 10) =>
    db.prepare('SELECT usuario, total, ultima FROM atividade WHERE grupo = ? ORDER BY total DESC LIMIT ?').all(grupo, limite)

// ---------- clãs ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS clas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
        tag TEXT NOT NULL UNIQUE COLLATE NOCASE,
        dono TEXT NOT NULL,
        banco INTEGER NOT NULL DEFAULT 0 CHECK (banco >= 0),
        xp INTEGER NOT NULL DEFAULT 0,
        criado_em INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS clan_membros (
        usuario TEXT PRIMARY KEY,
        clan INTEGER NOT NULL,
        entrou_em INTEGER NOT NULL
    );
`)
export const clanDe = (usuario) =>
    db.prepare('SELECT c.* FROM clan_membros m JOIN clas c ON c.id = m.clan WHERE m.usuario = ?').get(usuario)
export const buscarClan = (texto) => db.prepare('SELECT * FROM clas WHERE nome = ? OR tag = ?').get(texto, texto)
export const membrosDoClan = (clan) =>
    db.prepare('SELECT m.usuario, m.entrou_em, u.nome FROM clan_membros m LEFT JOIN usuarios u ON u.id = m.usuario WHERE m.clan = ? ORDER BY m.entrou_em').all(clan)
export function criarClan(dono, nome, tag, custo) {
    return transacao(() => {
        if (sqlMudar.run(-custo, dono, -custo).changes !== 1) return null
        const { lastInsertRowid } = db.prepare('INSERT INTO clas (nome, tag, dono, criado_em) VALUES (?, ?, ?, ?)').run(nome, tag, dono, Date.now())
        db.prepare('INSERT INTO clan_membros (usuario, clan, entrou_em) VALUES (?, ?, ?)').run(dono, Number(lastInsertRowid), Date.now())
        return Number(lastInsertRowid)
    })
}
export const entrarNoClan = (usuario, clan) =>
    db.prepare('INSERT OR IGNORE INTO clan_membros (usuario, clan, entrou_em) VALUES (?, ?, ?)').run(usuario, clan, Date.now()).changes === 1
export const sairDoClan = (usuario) => db.prepare('DELETE FROM clan_membros WHERE usuario = ?').run(usuario).changes === 1
export function dissolverClan(clan) {
    transacao(() => {
        db.prepare('DELETE FROM clan_membros WHERE clan = ?').run(clan)
        db.prepare('DELETE FROM clas WHERE id = ?').run(clan)
    })
}
export const passarLideranca = (clan, novoDono) => db.prepare('UPDATE clas SET dono = ? WHERE id = ?').run(novoDono, clan)
export function depositarNoClan(usuario, clan, valor) {
    return transacao(() => {
        if (sqlMudar.run(-valor, usuario, -valor).changes !== 1) return false
        db.prepare('UPDATE clas SET banco = banco + ? WHERE id = ?').run(valor, clan)
        return true
    })
}
export function sacarDoClan(usuario, clan, valor) {
    return transacao(() => {
        if (db.prepare('UPDATE clas SET banco = banco - ? WHERE id = ? AND banco >= ?').run(valor, clan, valor).changes !== 1) return false
        sqlMudar.run(valor, usuario, valor)
        return true
    })
}
export const xpProClan = (usuario, xp) =>
    db.prepare('UPDATE clas SET xp = xp + ? WHERE id = (SELECT clan FROM clan_membros WHERE usuario = ?)').run(xp, usuario)
export const topClans = (limite = 10) =>
    db.prepare('SELECT c.*, (SELECT COUNT(*) FROM clan_membros m WHERE m.clan = c.id) AS membros FROM clas c ORDER BY xp DESC LIMIT ?').all(limite)

// ---------- missões diárias ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS missoes (
        usuario TEXT NOT NULL,
        dia TEXT NOT NULL,
        tipo TEXT NOT NULL,
        alvo INTEGER NOT NULL,
        progresso INTEGER NOT NULL DEFAULT 0,
        recompensa INTEGER NOT NULL,
        concluida INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (usuario, dia, tipo)
    );
`)
export const missoesDoDia = (usuario, dia) => db.prepare('SELECT * FROM missoes WHERE usuario = ? AND dia = ? ORDER BY rowid').all(usuario, dia)
export const criarMissao = (usuario, dia, tipo, alvo, recompensa) =>
    db.prepare('INSERT OR IGNORE INTO missoes (usuario, dia, tipo, alvo, recompensa) VALUES (?, ?, ?, ?, ?)').run(usuario, dia, tipo, alvo, recompensa)
// Avança e devolve a missão se ela acabou de ser concluída (só uma vez)
export function avancarMissao(usuario, dia, tipo, qtd) {
    return transacao(() => {
        const m = db.prepare('SELECT * FROM missoes WHERE usuario = ? AND dia = ? AND tipo = ? AND concluida = 0').get(usuario, dia, tipo)
        if (!m) return null
        const progresso = Math.min(m.alvo, m.progresso + qtd)
        const concluiu = progresso >= m.alvo
        db.prepare('UPDATE missoes SET progresso = ?, concluida = ? WHERE usuario = ? AND dia = ? AND tipo = ?').run(progresso, concluiu ? 1 : 0, usuario, dia, tipo)
        if (concluiu) sqlMudar.run(m.recompensa, usuario, m.recompensa)
        return concluiu ? { ...m, progresso } : null
    })
}

// ---------- conquistas ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS conquistas (
        usuario TEXT NOT NULL,
        id TEXT NOT NULL,
        quando INTEGER NOT NULL,
        PRIMARY KEY (usuario, id)
    );
`)
export const conquistasDe = (usuario) => db.prepare('SELECT id, quando FROM conquistas WHERE usuario = ? ORDER BY quando').all(usuario)
export const darConquista = (usuario, id) =>
    db.prepare('INSERT OR IGNORE INTO conquistas (usuario, id, quando) VALUES (?, ?, ?)').run(usuario, id, Date.now()).changes === 1
export const contarVitoriasPvp = (usuario) => buscarHeroi(usuario)?.pvp_v ?? 0
export const definirSequencia = (id, seq) => db.prepare('UPDATE usuarios SET sequencia = ? WHERE id = ?').run(seq, id)
export const marcarAssaltado = (id) => db.prepare('UPDATE usuarios SET assaltado_em = ? WHERE id = ?').run(Date.now(), id)

// ---------- memória da IA ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS ia_historico (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chat TEXT NOT NULL,
        papel TEXT NOT NULL,
        texto TEXT NOT NULL,
        ts INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ia_historico_chat ON ia_historico (chat, id);
    CREATE TABLE IF NOT EXISTS ia_memoria (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario TEXT NOT NULL,
        fato TEXT NOT NULL,
        ts INTEGER NOT NULL
    );
`)
const IA_HISTORICO_MAX = 10
export function salvarTrocaIA(chat, pergunta, resposta) {
    transacao(() => {
        const ins = db.prepare('INSERT INTO ia_historico (chat, papel, texto, ts) VALUES (?, ?, ?, ?)')
        ins.run(chat, 'user', pergunta, Date.now())
        ins.run(chat, 'assistant', resposta, Date.now())
        // guarda só as últimas trocas de cada chat
        db.prepare('DELETE FROM ia_historico WHERE chat = ? AND id NOT IN (SELECT id FROM ia_historico WHERE chat = ? ORDER BY id DESC LIMIT ?)').run(chat, chat, IA_HISTORICO_MAX)
    })
}
export const historicoIA = (chat, maxIdadeMs) =>
    db.prepare('SELECT papel, texto FROM ia_historico WHERE chat = ? AND ts > ? ORDER BY id').all(chat, Date.now() - maxIdadeMs)
export const limparHistoricoIA = (chat) => db.prepare('DELETE FROM ia_historico WHERE chat = ?').run(chat)

const IA_MEMORIAS_MAX = 10
// Retorna true se o fato era novo
export function lembrarFato(usuario, fato) {
    return transacao(() => {
        if (db.prepare('SELECT 1 FROM ia_memoria WHERE usuario = ? AND lower(fato) = lower(?)').get(usuario, fato)) return false
        db.prepare('INSERT INTO ia_memoria (usuario, fato, ts) VALUES (?, ?, ?)').run(usuario, fato, Date.now())
        db.prepare('DELETE FROM ia_memoria WHERE usuario = ? AND id NOT IN (SELECT id FROM ia_memoria WHERE usuario = ? ORDER BY id DESC LIMIT ?)').run(usuario, usuario, IA_MEMORIAS_MAX)
        return true
    })
}
export const memoriasDe = (usuario) => db.prepare('SELECT fato FROM ia_memoria WHERE usuario = ? ORDER BY id').all(usuario).map((r) => r.fato)
export const esquecerMemorias = (usuario) => db.prepare('DELETE FROM ia_memoria WHERE usuario = ?').run(usuario).changes

// ---------- gírias que a IA aprende em cada grupo ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS ia_girias (
        grupo TEXT NOT NULL,
        termo TEXT NOT NULL COLLATE NOCASE,
        significado TEXT NOT NULL,
        ts INTEGER NOT NULL,
        PRIMARY KEY (grupo, termo)
    );
`)
const IA_GIRIAS_MAX = 40
export function salvarGiria(grupo, termo, significado) {
    transacao(() => {
        db.prepare(`INSERT INTO ia_girias (grupo, termo, significado, ts) VALUES (?, ?, ?, ?)
            ON CONFLICT(grupo, termo) DO UPDATE SET significado = excluded.significado, ts = excluded.ts`).run(grupo, termo, significado, Date.now())
        db.prepare('DELETE FROM ia_girias WHERE grupo = ? AND rowid NOT IN (SELECT rowid FROM ia_girias WHERE grupo = ? ORDER BY ts DESC LIMIT ?)').run(grupo, grupo, IA_GIRIAS_MAX)
    })
}
export const giriasDe = (grupo) => db.prepare('SELECT termo, significado FROM ia_girias WHERE grupo = ? ORDER BY ts DESC').all(grupo)
export const esquecerGirias = (grupo) => db.prepare('DELETE FROM ia_girias WHERE grupo = ?').run(grupo).changes

// ---------- feira (jogadores vendendo itens uns pros outros) ----------
// O item sai da mochila quando é anunciado e fica guardado no anúncio até alguém comprar ou o dono retirar.
db.exec(`
    CREATE TABLE IF NOT EXISTS feira (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        vendedor TEXT NOT NULL,
        nome TEXT NOT NULL,
        item TEXT NOT NULL,
        qtd INTEGER NOT NULL,
        preco INTEGER NOT NULL,
        criado INTEGER NOT NULL
    );
`)
const sqlAnuncio = db.prepare('SELECT * FROM feira WHERE id = ?')
const sqlApagarAnuncio = db.prepare('DELETE FROM feira WHERE id = ?')
export const anunciosDaFeira = (limite = 10) => db.prepare('SELECT * FROM feira ORDER BY criado DESC LIMIT ?').all(limite)
export const anunciosDe = (vendedor) => db.prepare('SELECT * FROM feira WHERE vendedor = ? ORDER BY criado DESC').all(vendedor)

// Põe à venda: tira da mochila e cria o anúncio. Devolve o id, ou null se não tem a quantidade.
export function anunciarNaFeira(vendedor, nome, item, qtd, preco) {
    return transacao(() => {
        if (sqlTirarItem.run(qtd, vendedor, item, qtd).changes !== 1) return null
        return Number(db.prepare('INSERT INTO feira (vendedor, nome, item, qtd, preco, criado) VALUES (?, ?, ?, ?, ?, ?)').run(vendedor, nome, item, qtd, preco, Date.now()).lastInsertRowid)
    })
}

// Compra: cobra o comprador, paga o vendedor, entrega o item e apaga o anúncio, tudo junto.
// Devolve { anuncio } ou { erro: 'sumiu' | 'seu' | 'moedas' }.
export function comprarDaFeira(id, comprador) {
    return transacao(() => {
        const a = sqlAnuncio.get(id)
        if (!a) return { erro: 'sumiu' }
        if (a.vendedor === comprador) return { erro: 'seu', anuncio: a }
        if (sqlMudar.run(-a.preco, comprador, -a.preco).changes !== 1) return { erro: 'moedas', anuncio: a }
        sqlMudar.run(a.preco, a.vendedor, a.preco)
        sqlDarItem.run(comprador, a.item, a.qtd)
        sqlApagarAnuncio.run(id)
        return { anuncio: a }
    })
}

// O dono tira o anúncio e o item volta pra mochila. Devolve o anúncio, ou { erro: 'sumiu' | 'outro' }.
export function retirarDaFeira(id, vendedor) {
    return transacao(() => {
        const a = sqlAnuncio.get(id)
        if (!a) return { erro: 'sumiu' }
        if (a.vendedor !== vendedor) return { erro: 'outro' }
        sqlDarItem.run(vendedor, a.item, a.qtd)
        sqlApagarAnuncio.run(id)
        return { anuncio: a }
    })
}
