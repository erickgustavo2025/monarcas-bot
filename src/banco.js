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
`)

const sqlGarantir = db.prepare(`
    INSERT INTO usuarios (id, nome, moedas, criado_em) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET nome = excluded.nome
`)
const sqlBuscar = db.prepare('SELECT * FROM usuarios WHERE id = ?')
const sqlMudar = db.prepare('UPDATE usuarios SET moedas = moedas + ? WHERE id = ? AND moedas + ? >= 0')
const sqlDaily = db.prepare(`
    UPDATE usuarios SET moedas = moedas + ?, ultimo_daily = ?
    WHERE id = ? AND ultimo_daily + ? <= ?
`)
const sqlPosicao = db.prepare('SELECT COUNT(*) + 1 AS posicao FROM usuarios WHERE moedas > ?')
const sqlTopo = db.prepare('SELECT nome, moedas FROM usuarios ORDER BY moedas DESC, criado_em ASC LIMIT ?')
const sqlTotal = db.prepare('SELECT COUNT(*) AS total FROM usuarios')

const MOEDAS_INICIAIS = 100

// Cria o usuário na primeira vez e atualiza o nome (pushName) nas seguintes.
export function obterUsuario(id, nome) {
    sqlGarantir.run(id, nome, MOEDAS_INICIAIS, Date.now())
    return sqlBuscar.get(id)
}

// delta positivo ganha, negativo perde. Retorna false se não tem saldo (nunca fica negativo).
export function mudarMoedas(id, delta) {
    return sqlMudar.run(delta, id, delta).changes === 1
}

// Resgata o daily se já passou o intervalo. Retorna false se ainda não liberou.
export function resgatarDaily(id, recompensa, intervaloMs) {
    const agora = Date.now()
    return sqlDaily.run(recompensa, agora, id, intervaloMs, agora).changes === 1
}

export const posicaoNoRank = (moedas) => sqlPosicao.get(moedas).posicao
export const topo = (limite = 10) => sqlTopo.all(limite)
export const totalDeUsuarios = () => sqlTotal.get().total
