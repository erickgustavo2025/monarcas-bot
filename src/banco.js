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

function transacao(fn) {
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
    acessorio: "TEXT NOT NULL DEFAULT ''"
})
const COLUNAS_HEROI = db.prepare('PRAGMA table_info(herois)').all().map((c) => c.name).filter((c) => c !== 'usuario')
export const buscarHeroi = (usuario) => db.prepare('SELECT * FROM herois WHERE usuario = ?').get(usuario)
export const criarHeroi = (usuario, classe, hp) =>
    db.prepare('INSERT INTO herois (usuario, classe, hp, hp_ts) VALUES (?, ?, ?, ?)').run(usuario, classe, hp, Date.now())
const sqlSalvarHeroi = db.prepare(`UPDATE herois SET ${COLUNAS_HEROI.map((c) => `${c} = ?`).join(', ')} WHERE usuario = ?`)
export const salvarHeroi = (h) => sqlSalvarHeroi.run(...COLUNAS_HEROI.map((c) => h[c]), h.usuario)
export const topPvp = (limite = 10) =>
    db.prepare('SELECT h.*, u.nome FROM herois h LEFT JOIN usuarios u ON u.id = h.usuario WHERE h.pvp_v + h.pvp_d > 0 ORDER BY rating DESC LIMIT ?').all(limite)
export const topHerois = (limite = 10) =>
    db.prepare('SELECT h.*, u.nome FROM herois h LEFT JOIN usuarios u ON u.id = h.usuario ORDER BY nivel DESC, xp DESC LIMIT ?').all(limite)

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
