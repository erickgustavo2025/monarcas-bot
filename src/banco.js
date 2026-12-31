import { DatabaseSync } from 'node:sqlite'
import { planejarInventario } from './migracao-inventario.js'
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
// MONARCAS_DB existe só pra testes (arquivo temporário)
const arquivo = process.env.MONARCAS_DB ?? path.join(raiz, 'dados', 'monarcas.sqlite')
mkdirSync(path.dirname(arquivo), { recursive: true })

const db = new DatabaseSync(arquivo)
// Nunca transforme dados legados durante a inicialização: o operador decide após o dry-run.
try {
    if (planejarInventario(db).pendentes) throw Error('Inventário legado: pare o bot e consulte scripts/migrar-inventario.mjs antes de iniciar.')
} catch (erro) { db.close(); throw erro }

// VACUUM INTO faz snapshot consistente do banco aberto, inclusive das páginas em WAL.
export const copiarBanco = destino => db.prepare('VACUUM INTO ?').run(destino)
export const diretorioBackupsPadrao = () => arquivo === ':memory:'
    ? null : path.join(path.dirname(path.resolve(arquivo)), 'backups')

db.exec('PRAGMA journal_mode = WAL')
db.exec(`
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
    db.exec('BEGIN IMMEDIATE')
    try {
        const colunas = db.prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name)
        for (const [coluna, tipo] of Object.entries(novas)) {
            if (!colunas.includes(coluna)) db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${coluna} ${tipo}`)
        }
        db.exec('COMMIT')
    } catch (erro) {
        try { db.exec('ROLLBACK') } catch {}
        throw erro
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
const sqlPosicao = db.prepare('SELECT COUNT(*) + 1 AS posicao FROM usuarios WHERE moedas + banco > ?')
const sqlTopo = db.prepare('SELECT nome, moedas, banco, moedas + banco AS total FROM usuarios ORDER BY total DESC, criado_em ASC, id ASC LIMIT ?')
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

// ---------- quiz: ciclo de perguntas e placar por chat ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS quiz_vistas (
        chat TEXT NOT NULL,
        pergunta TEXT NOT NULL,
        PRIMARY KEY (chat, pergunta)
    );
    CREATE TABLE IF NOT EXISTS quiz_placar (
        chat TEXT NOT NULL,
        usuario TEXT NOT NULL,
        acertos INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (chat, usuario)
    );
`)

// Reinicia o ciclo somente depois de esgotar todas as perguntas do catálogo.
export function reservarPerguntaQuiz(chat, catalogo, elegiveis, escolher) {
    return transacao(() => {
        const vistos = new Set(db.prepare('SELECT pergunta FROM quiz_vistas WHERE chat = ?').all(chat).map(r => r.pergunta))
        if (catalogo.every(id => vistos.has(id))) {
            db.prepare('DELETE FROM quiz_vistas WHERE chat = ?').run(chat)
            vistos.clear()
        }
        const restantes = elegiveis.filter(id => !vistos.has(id))
        if (!restantes.length) return null
        const id = escolher(restantes)
        db.prepare('INSERT INTO quiz_vistas (chat, pergunta) VALUES (?, ?)').run(chat, id)
        return id
    })
}

export function premiarQuiz(chat, usuario, nome, moedas) {
    return transacao(() => {
        obterUsuario(usuario, nome)
        if (!mudarMoedas(usuario, moedas)) throw Error('Não foi possível premiar o quiz.')
        db.prepare(`
            INSERT INTO quiz_placar (chat, usuario, acertos) VALUES (?, ?, 1)
            ON CONFLICT(chat, usuario) DO UPDATE SET acertos = acertos + 1
        `).run(chat, usuario)
        return buscarUsuario(usuario)
    })
}

export const placarQuiz = chat => db.prepare(`
    SELECT u.nome, q.acertos FROM quiz_placar q JOIN usuarios u ON u.id = q.usuario
    WHERE q.chat = ? ORDER BY q.acertos DESC, q.usuario ASC LIMIT 10
`).all(chat)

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

// ---------- esperas longas por usuário e comando ----------
db.exec(`
    CREATE TABLE IF NOT EXISTS esperas_comandos (
        usuario TEXT NOT NULL,
        comando TEXT NOT NULL,
        libera_em INTEGER NOT NULL,
        PRIMARY KEY (usuario, comando)
    );
`)
const sqlLerEspera = db.prepare('SELECT libera_em FROM esperas_comandos WHERE usuario = ? AND comando = ?')
const sqlSalvarEspera = db.prepare(`
    INSERT INTO esperas_comandos (usuario, comando, libera_em) VALUES (?, ?, ?)
    ON CONFLICT(usuario, comando) DO UPDATE SET libera_em = MAX(libera_em, excluded.libera_em)
`)
export const esperaDe = (usuario, comando) => sqlLerEspera.get(usuario, comando)?.libera_em ?? 0
export const salvarEspera = (usuario, comando, liberaEm) => sqlSalvarEspera.run(usuario, comando, liberaEm)
// Apenas fixtures em memória; nunca apaga esperas de um banco em disco.
export function limparEsperasTeste() {
    if (arquivo === ':memory:') db.exec('DELETE FROM esperas_comandos')
}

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

// ---------- apostas em aberto ----------
// As partidas ficam na memória; a aposta fica aqui até a partida acabar. Se o bot reiniciar no meio, dá pra devolver.
db.exec(`
    CREATE TABLE IF NOT EXISTS apostas_abertas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario TEXT NOT NULL,
        mencao TEXT NOT NULL,
        chat TEXT NOT NULL,
        jogo TEXT NOT NULL,
        valor INTEGER NOT NULL CHECK (valor > 0)
    );
`)
// Outbox privada, no mesmo commit do estorno: cair entre creditar e avisar não perde o aviso.
db.exec(`CREATE TABLE IF NOT EXISTS avisos_estorno (
    id TEXT PRIMARY KEY, chat TEXT NOT NULL, itens TEXT NOT NULL,
    criado INTEGER NOT NULL, tentar_em INTEGER NOT NULL DEFAULT 0
)`)
const validadeAviso = 24 * 3600 * 1000
export function avisosEstornoPendentes(agora = Date.now()) {
    // Não enviar menções antigas: expira inclusive quando o bot ficou offline.
    db.prepare('DELETE FROM avisos_estorno WHERE criado <= ?').run(agora - validadeAviso)
    return db.prepare('SELECT * FROM avisos_estorno WHERE tentar_em <= ? ORDER BY criado,id LIMIT 20').all(agora)
}
export const reivindicarAvisoEstorno = (id, agora, ate) => db.prepare(
    'UPDATE avisos_estorno SET tentar_em=? WHERE id=? AND tentar_em<=? RETURNING *'
).get(ate,id,agora)
export const adiarAvisoEstorno = (id,quando) => db.prepare('UPDATE avisos_estorno SET tentar_em=? WHERE id=?').run(quando,id)
export const apagarAvisoEstorno = id => db.prepare('DELETE FROM avisos_estorno WHERE id=?').run(id)
const sqlFecharAposta = db.prepare('DELETE FROM apostas_abertas WHERE id = ?')
const sqlBuscarAposta = db.prepare('SELECT * FROM apostas_abertas WHERE id = ?')

// Cobra a aposta e guarda que ela está em jogo. Retorna o id, ou null se faltou saldo.
export function abrirAposta({ usuario, mencao, chat, jogo, valor }) {
    return transacao(() => {
        if (sqlMudar.run(-valor, usuario, -valor).changes !== 1) return null
        return Number(db.prepare('INSERT INTO apostas_abertas (usuario, mencao, chat, jogo, valor) VALUES (?, ?, ?, ?, ?)').run(usuario, mencao ?? usuario, chat, jogo, valor).lastInsertRowid)
    })
}
// Fecha as apostas da partida e paga os prêmios ([[usuario, moedas]]) juntos,
// ou nada acontece. Uma partida já liquidada/devolvida não paga novamente.
export function fecharApostas(ids, premios = []) {
    if (!Array.isArray(ids) || !ids.length || ids.some(id => !Number.isSafeInteger(id) || id <= 0) || new Set(ids).size !== ids.length) return false
    return transacao(() => {
        const abertas = ids.map(id => sqlBuscarAposta.get(id))
        if (abertas.some(a => !a)) return false
        const participantes = new Set(abertas.map(a => a.usuario))
        if (!Array.isArray(premios) || premios.some(p => !Array.isArray(p) || !participantes.has(p[0]) || !Number.isSafeInteger(p[1]) || p[1] < 0) ||
            new Set(premios.map(p => p[0])).size !== premios.length) return false
        for (const id of ids) {
            if (sqlFecharAposta.run(id).changes !== 1) throw Error('Não foi possível fechar a aposta.')
        }
        for (const [usuario, moedas] of premios) {
            if (moedas > 0 && sqlMudar.run(moedas, usuario, moedas).changes !== 1) throw Error('Não foi possível pagar a aposta.')
        }
        return true
    })
}
// Devolve tudo que ficou em aberto e retorna o que foi devolvido.
// Se algum crédito falhar, preserva TODAS as reservas para poder tentar de novo.
export function devolverApostas() {
    return transacao(() => {
        const abertas = db.prepare('SELECT * FROM apostas_abertas ORDER BY id').all()
        for (const a of abertas) {
            if (sqlMudar.run(a.valor, a.usuario, a.valor).changes !== 1 || sqlFecharAposta.run(a.id).changes !== 1) {
                throw Error('Não foi possível devolver a aposta.')
            }
        }
        const inserir = db.prepare('INSERT INTO avisos_estorno(id,chat,itens,criado) VALUES (?,?,?,?)')
        for (const [chat, grupo] of Map.groupBy(abertas,a=>a.chat)) {
            // Mensagem com tamanho limitado, sem copiar o cadastro do jogador.
            for (let i=0;i<grupo.length;i+=20) {
                const itens=grupo.slice(i,i+20).map(({mencao,valor,jogo})=>({mencao,valor,jogo}))
                inserir.run(novoIdEntrega(),chat,JSON.stringify(itens),Date.now())
            }
        }
        return abertas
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
// O identificador de envio fica persistido para repetir a mesma mensagem após
// falha/queda, sem gerar um ID novo no Baileys.
const novoIdEntrega = () => '3EB0' + randomBytes(9).toString('hex').toUpperCase()
migrar('lembretes', { tentar_em: 'INTEGER NOT NULL DEFAULT 0', envio_id: 'TEXT' })
export const criarLembrete = ({ jid, usuario, mencao, quando, texto }) =>
    db.prepare('INSERT INTO lembretes (jid, usuario, mencao, quando, texto) VALUES (?, ?, ?, ?, ?)').run(jid, usuario, mencao, quando, texto)
export const lembretesDe = (usuario) =>
    db.prepare('SELECT * FROM lembretes WHERE usuario = ? ORDER BY quando').all(usuario)
export const apagarLembretesDe = (usuario) => db.prepare('DELETE FROM lembretes WHERE usuario = ?').run(usuario)
export const lembretesVencidos = (agora = Date.now()) =>
    db.prepare('SELECT * FROM lembretes WHERE quando <= ? AND tentar_em <= ? ORDER BY quando, id LIMIT 20').all(agora, agora)
export const apagarLembrete = (id) => db.prepare('DELETE FROM lembretes WHERE id = ?').run(id)
export const adiarLembrete = (id, quando) => db.prepare('UPDATE lembretes SET tentar_em = ? WHERE id = ?').run(quando, id)
export const reivindicarLembrete = (id, agora, ate) => db.prepare(`
    UPDATE lembretes SET tentar_em = ?, envio_id = COALESCE(envio_id, ?)
    WHERE id = ? AND quando <= ? AND tentar_em <= ? RETURNING *
`).get(ate, novoIdEntrega(), id, agora, agora)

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
migrar('enquetes', {
    resultado_pendente: 'INTEGER NOT NULL DEFAULT 0', resultado_em: 'INTEGER',
    tentar_em: 'INTEGER NOT NULL DEFAULT 0', envio_id: 'TEXT'
})
export const criarEnquete = (e) =>
    db.prepare('INSERT INTO enquetes (id, jid, criador, segredo, pergunta, opcoes, multi, criada, fim) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(e.id, e.jid, e.criador, e.segredo, e.pergunta, JSON.stringify(e.opcoes), e.multi ? 1 : 0, Date.now(), e.fim ?? null)
const lerEnquete = (r) => (r ? { ...r, opcoes: JSON.parse(r.opcoes), multi: Boolean(r.multi) } : undefined)
export const buscarEnquete = (id) => lerEnquete(db.prepare('SELECT * FROM enquetes WHERE id = ?').get(id))
export const ultimaEnqueteDoChat = (jid) => lerEnquete(db.prepare('SELECT * FROM enquetes WHERE jid = ? ORDER BY criada DESC LIMIT 1').get(jid))
export const enquetesVencidas = (agora = Date.now()) =>
    db.prepare(`
        SELECT * FROM enquetes WHERE ((encerrada = 0 AND fim IS NOT NULL AND fim <= ?) OR resultado_pendente = 1)
        AND tentar_em <= ? ORDER BY COALESCE(resultado_em, fim), id LIMIT 10
    `).all(agora, agora).map(lerEnquete)
// Fechar a enquete e postar seu resultado são operações separadas. A primeira
// congela o placar antes de qualquer I/O; a segunda pode ser retomada.
export const prepararEncerramentoEnquete = (id, jid, agora = Date.now()) => db.prepare(`
    UPDATE enquetes SET encerrada = 1, resultado_pendente = 1, resultado_em = ?, tentar_em = 0
    WHERE id = ? AND jid = ? AND encerrada = 0
`).run(agora, id, jid).changes === 1
export const reivindicarResultadoEnquete = (id, agora, ate) => lerEnquete(db.prepare(`
    UPDATE enquetes SET encerrada = 1, resultado_pendente = 1,
        resultado_em = COALESCE(resultado_em, fim, ?), tentar_em = ?, envio_id = COALESCE(envio_id, ?)
    WHERE id = ? AND tentar_em <= ? AND
        (resultado_pendente = 1 OR (encerrada = 0 AND fim IS NOT NULL AND fim <= ?))
    RETURNING *
`).get(agora, ate, novoIdEntrega(), id, agora, agora))
export const adiarResultadoEnquete = (id, quando) =>
    db.prepare('UPDATE enquetes SET tentar_em = ? WHERE id = ? AND resultado_pendente = 1').run(quando, id)
export const encerrarEnquete = (id) =>
    db.prepare('UPDATE enquetes SET encerrada = 1, resultado_pendente = 0 WHERE id = ?').run(id)
// Cada pessoa tem um voto por enquete (o último vale). ids = todos os ids conhecidos dela, pra não contar duas vezes (LID e número).
export function salvarVoto(enquete, votante, ids, selecionadas, ts, jid) {
    if (!Number.isSafeInteger(ts) || ts <= 0 || typeof jid !== 'string') return false
    return transacao(() => {
        const agora = Date.now()
        const e = db.prepare('SELECT jid, fim, encerrada FROM enquetes WHERE id = ?').get(enquete)
        if (!e || e.jid !== jid || e.encerrada || (e.fim !== null && (agora >= e.fim || ts >= e.fim))) return false
        const conhecidos = [...new Set([votante, ...ids])]
        const ultimo = db.prepare('SELECT ts FROM enquete_votos WHERE enquete = ? AND votante = ?')
        if (conhecidos.some(id => (ultimo.get(enquete, id)?.ts ?? 0) >= ts)) return false
        for (const id of conhecidos) db.prepare('DELETE FROM enquete_votos WHERE enquete = ? AND votante = ?').run(enquete, id)
        db.prepare('INSERT INTO enquete_votos (enquete, votante, selecionadas, ts) VALUES (?, ?, ?, ?)').run(enquete, votante, JSON.stringify(selecionadas), ts)
        return true
    })
}
export const votosDaEnquete = (id) => db.prepare('SELECT votante, selecionadas FROM enquete_votos WHERE enquete = ?').all(id).map((r) => ({ votante: r.votante, selecionadas: JSON.parse(r.selecionadas) }))
export function limparEnquetesAntigas(maxIdadeMs = 30 * 86_400_000) {
    const corte = Date.now() - maxIdadeMs
    const inativas = 'criada < ? AND ((encerrada = 1 AND resultado_pendente = 0) OR (encerrada = 0 AND fim IS NULL))'
    db.prepare(`DELETE FROM enquete_votos WHERE enquete IN (SELECT id FROM enquetes WHERE ${inativas})`).run(corte)
    db.prepare(`DELETE FROM enquetes WHERE ${inativas}`).run(corte)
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
// Preferências novas têm procedência explícita. A memória legada gerada pelo
// modelo é só apagada/expirada, nunca promovida a preferência do usuário.
db.exec(`CREATE TABLE IF NOT EXISTS ia_preferencia (
    usuario TEXT NOT NULL, tipo TEXT NOT NULL, valor TEXT NOT NULL, ts INTEGER NOT NULL,
    PRIMARY KEY (usuario,tipo))`)
export function salvarPreferenciaIa(usuario,tipo,valor) {
    db.prepare('INSERT INTO ia_preferencia VALUES (?,?,?,?) ON CONFLICT(usuario,tipo) DO UPDATE SET valor=excluded.valor, ts=excluded.ts')
        .run(usuario,tipo,valor,Date.now())
}
export function preferenciasIa(usuario) {
    return db.prepare('SELECT tipo,valor FROM ia_preferencia WHERE usuario=? AND ts>=? ORDER BY tipo').all(usuario,Date.now()-IA_RETENCAO_MS)
        .map(({tipo,valor})=>tipo+': '+valor)
}

const PAR_IA='ia_par_revogacao', CONS_IA='ia_consentimento'
export const uuidConsentimento=/^aceito:\d+:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const parValido=(a,b)=>a!==b&&((a.endsWith('@lid')&&b.endsWith('@s.whatsapp.net'))||(b.endsWith('@lid')&&a.endsWith('@s.whatsapp.net')))
// Somente IDs do remetente no envelope ou UUID criado no mesmo aceite.
// Nome, menção, citação e horário não provam vínculo entre identificadores.
export function idsRevogaveisIa(ids) {
    const conhecidos=new Set(ids)
    for(const id of conhecidos) {
        const par=lerConfigGrupo(PAR_IA,id)
        if(par&&parValido(id,par)&&lerConfigGrupo(PAR_IA,par)===id)conhecidos.add(par)
        const aceite=lerConfigGrupo(CONS_IA,id)
        if(!uuidConsentimento.test(aceite??''))continue
        for(const {chave} of db.prepare('SELECT chave FROM config_grupo WHERE grupo=? AND valor=?').all(CONS_IA,aceite))
            if(parValido(id,chave))conhecidos.add(chave)
    }
    return [...conhecidos]
}
function vincularParIa(ids) {
    if(ids.length!==2||!parValido(...ids))return
    for(const id of ids) {
        const outro=lerConfigGrupo(PAR_IA,id)
        if(outro&&!ids.includes(outro)&&lerConfigGrupo(PAR_IA,outro)===id)apagarConfigGrupo(PAR_IA,outro)
    }
    salvarConfigGrupo(PAR_IA,ids[0],ids[1]);salvarConfigGrupo(PAR_IA,ids[1],ids[0])
}
function apagarConsentimentoDos(alvos,versao){
    for(const id of alvos) {
        salvarConfigGrupo(CONS_IA,id,'off:'+versao)
        esquecerMemorias(id)
    }
}
// O envelope pode mostrar o par só DEPOIS do aceite individual. Guardar a
// relação somente para titulares já registrados, sem conceder acesso por alias.
export function observarParIa(ids,versao) {
    if(ids.length!==2||!parValido(...ids))return []
    const anteriores=ids.map(id=>lerConfigGrupo(PAR_IA,id))
    if(anteriores[0]===ids[1]&&anteriores[1]===ids[0])return []
    const registros=ids.map(id=>lerConfigGrupo(CONS_IA,id))
    if(!registros.some(Boolean))return []
    return transacao(()=>{
        const conflito=anteriores.some((outro,i)=>outro&&outro!==ids[1-i]) ||
            (registros.every(Boolean)&&registros[0]!==registros[1]&&registros.some(v=>v.startsWith('aceito:')))
        // Mudança de associação: não herdar o aceite nem a memória do titular
        // anterior. Exigir novo aceite explícito antes de usar o par reassociado.
        const alvos=conflito?idsRevogaveisIa(ids):[]
        if(conflito) {
            apagarConsentimentoDos(alvos,versao())
            for(const id of alvos)apagarConfigGrupo('ia_aviso_privacidade',id)
        }
        vincularParIa(ids)
        return alvos
    })
}
export function registrarConsentimentoIa(ids,registro) {
    transacao(()=>{
        vincularParIa(ids)
        if(registro)for(const id of ids)salvarConfigGrupo(CONS_IA,id,registro)
    })
}
export function revogarConsentimentoIa(ids,versao) {
    return transacao(()=>{
        const alvos=idsRevogaveisIa(ids)
        // Reconhece um par legado cujo aceite compartilhava um UUID aleatório.
        // Esse vínculo só pode revogar: nunca concede acesso ao identificador par.
        vincularParIa(ids.length===2?ids:alvos)
        apagarConsentimentoDos(alvos,versao)
        return alvos
    })
}
// Prazo de retenção local proposto para memória/histórico/gírias da IA.
export const IA_RETENCAO_MS = 30 * 86_400_000
export function limparIaAntiga(agora = Date.now()) {
    const corte = agora - IA_RETENCAO_MS
    return transacao(() => {
        let removidos = 0
        for (const tabela of ['ia_historico','ia_memoria','ia_girias','ia_preferencia']) {
            removidos += db.prepare(`DELETE FROM ${tabela} WHERE ts <= ?`).run(corte).changes
        }
        return removidos
    })
}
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
export const memoriasDe = (usuario, desde = 0) => db.prepare('SELECT fato FROM ia_memoria WHERE usuario = ? AND ts >= ? ORDER BY id').all(usuario, Math.max(desde, Date.now() - IA_RETENCAO_MS)).map((r) => r.fato)
export const esquecerMemorias = (usuario) => db.prepare('DELETE FROM ia_memoria WHERE usuario = ?').run(usuario).changes + db.prepare('DELETE FROM ia_preferencia WHERE usuario = ?').run(usuario).changes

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
