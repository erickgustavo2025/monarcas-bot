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
const colunas = db.prepare('PRAGMA table_info(usuarios)').all().map((c) => c.name)
const novas = {
    xp: 'INTEGER NOT NULL DEFAULT 0',
    bio: "TEXT NOT NULL DEFAULT ''",
    escudo_ate: 'INTEGER NOT NULL DEFAULT 0',
    banco: 'INTEGER NOT NULL DEFAULT 0',
    rendimento_em: 'INTEGER NOT NULL DEFAULT 0'
}
for (const [coluna, tipo] of Object.entries(novas)) {
    if (!colunas.includes(coluna)) db.exec(`ALTER TABLE usuarios ADD COLUMN ${coluna} ${tipo}`)
}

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
export const buscarHeroi = (usuario) => db.prepare('SELECT * FROM herois WHERE usuario = ?').get(usuario)
export const criarHeroi = (usuario, classe, hp) =>
    db.prepare('INSERT INTO herois (usuario, classe, hp, hp_ts) VALUES (?, ?, ?, ?)').run(usuario, classe, hp, Date.now())
export const salvarHeroi = (h) =>
    db.prepare('UPDATE herois SET classe=?, nivel=?, xp=?, hp=?, hp_ts=?, arma=?, armadura=?, vitorias=?, derrotas=? WHERE usuario=?')
        .run(h.classe, h.nivel, h.xp, h.hp, h.hp_ts, h.arma, h.armadura, h.vitorias, h.derrotas, h.usuario)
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
