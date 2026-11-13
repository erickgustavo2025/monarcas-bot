#!/usr/bin/env node
// kg: usa a GPU gratuita do Kaggle pelo terminal, sem abrir o site. Por baixo roda a CLI oficial do Kaggle.
//   node scripts/kaggle/kg.mjs login | cota | imagens "prompt" ... | rodar script.py | status | logs | baixar
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, copyFileSync } from 'node:fs'
import { dirname, join, resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const KAGGLE = join(RAIZ, '.venv-kaggle/bin/kaggle')
const BUILD = join(RAIZ, 'scripts/kaggle/.build')
const SAIDAS = join(RAIZ, 'dados/kaggle')
const TIMEOUT_PADRAO = 1800 // segundos que o Kaggle deixa o trabalho rodar

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
const falhar = (msg) => { console.error(`❌ ${msg}`); process.exit(1) }

function kaggle(args, { herdar = false } = {}) {
    if (!existsSync(KAGGLE)) falhar('A CLI do Kaggle não está instalada (.venv-kaggle). Veja scripts/kaggle/README.md.')
    return spawnSync(KAGGLE, args, herdar ? { stdio: 'inherit' } : { encoding: 'utf8' })
}

function usuario() {
    if (process.env.KAGGLE_USERNAME) return process.env.KAGGLE_USERNAME
    const r = kaggle(['config', 'view'])
    const texto = `${r.stdout}\n${r.stderr}`
    const m = texto.match(/username\W+([A-Za-z0-9_-]+)/i)
    if (!m || /authentication required/i.test(texto)) falhar('Você ainda não vinculou sua conta. Rode:  node scripts/kaggle/kg.mjs login')
    return m[1]
}

// Cria a pasta com o código e o kernel-metadata.json que a CLI do Kaggle espera
function preparar({ slug, titulo, codigo, gpu = true, internet = true }) {
    const dono = process.env.KG_SIMULAR ? 'usuario-teste' : usuario()
    rmSync(BUILD, { recursive: true, force: true })
    mkdirSync(BUILD, { recursive: true })
    writeFileSync(join(BUILD, 'script.py'), codigo)
    writeFileSync(join(BUILD, 'kernel-metadata.json'), JSON.stringify({
        id: `${dono}/${slug}`, title: titulo, code_file: 'script.py', language: 'python', kernel_type: 'script',
        is_private: 'true', enable_gpu: String(gpu), enable_internet: String(internet),
        ...(gpu ? { machine_shape: 'NvidiaTeslaT4' } : {}),
        dataset_sources: [], competition_sources: [], kernel_sources: [], model_sources: []
    }, null, 2))
    return { id: `${dono}/${slug}`, dir: BUILD, gpu }
}

const status = (id) => `${kaggle(['kernels', 'status', id]).stdout ?? ''}`.trim().replace(/\s+/g, ' ')
const terminou = (s) => /complete|error|cancel|fail/i.test(s)

async function enviarEEsperar({ id, dir, gpu }, timeout) {
    console.log(`📤 Enviando pro Kaggle (${id})...`)
    const push = kaggle(['kernels', 'push', '-p', dir, '-t', String(timeout), ...(gpu ? ['--accelerator', 'NvidiaTeslaT4'] : [])])
    process.stdout.write(push.stdout ?? ''); process.stderr.write(push.stderr ?? '')
    if (push.status !== 0) falhar('O Kaggle recusou o envio. Veja a mensagem acima (conta verificada por telefone? internet/GPU liberados?).')

    console.log('⏳ Rodando na nuvem. Pode fechar o navegador; Ctrl+C aqui só para de acompanhar (o trabalho continua lá).')
    const inicio = Date.now()
    let ultimo = ''
    for (;;) {
        await dormir(20_000)
        const s = status(id)
        const t = Math.round((Date.now() - inicio) / 1000)
        if (s !== ultimo || t % 120 < 20) console.log(`  [${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}] ${s || '(sem resposta)'}`)
        ultimo = s
        if (terminou(s)) { return /complete/i.test(s) && !/error|fail|cancel/i.test(s) }
    }
}

function mostrarLogs(id, linhas = 40) {
    const r = kaggle(['kernels', 'logs', id])
    const texto = `${r.stdout ?? ''}`.trim().split('\n')
    console.log(`\n📜 Últimas linhas do log:\n${texto.slice(-linhas).join('\n')}`)
}

function baixar(id, pasta) {
    mkdirSync(pasta, { recursive: true })
    const r = kaggle(['kernels', 'output', id, '-p', pasta, '-o'], { herdar: true })
    if (r.status === 0) console.log(`📥 Arquivos em: ${pasta}`)
    return r.status === 0
}

async function executar(preparado, { timeout }) {
    const ok = await enviarEEsperar(preparado, timeout)
    mostrarLogs(preparado.id)
    const pasta = join(SAIDAS, `${basename(preparado.id)}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`)
    baixar(preparado.id, pasta)
    console.log(ok ? '\n✅ Terminou.' : '\n⚠️ Terminou com erro (veja o log acima).')
}

const AJUDA = `kg — GPU gratuita do Kaggle pelo terminal

  login                         vincula sua conta (abre o navegador uma vez)
  cota                          mostra quanto de GPU você ainda tem na semana
  imagens "prompt 1" "prompt 2" gera imagens por IA na GPU e baixa pra dados/kaggle/
          [--arquivo prompts.txt] [--modelo stabilityai/sd-turbo] [--passos 2]
          [--precisao fp16|bf16|fp32] [--tamanho 512] [--offload sim] [--guidance 0]  (modelos grandes: bf16, 1024, offload)
  rodar script.py [--sem-gpu]   roda qualquer script Python na nuvem e baixa o que ele salvar em /kaggle/working
  diagnostico                   confere se a sessão do Kaggle recebeu GPU e internet (rode depois de verificar o telefone)
  status | logs | baixar        acompanha ou busca o resultado do último trabalho ("imagens" ou "rodar")
  --simular                     só prepara os arquivos, sem enviar nada

  Opções gerais: --timeout 1800 (segundos)`

const [, , cmd = 'ajuda', ...resto] = process.argv
const flag = (nome, padrao) => { const i = resto.indexOf(`--${nome}`); return i >= 0 ? resto[i + 1] : padrao }
const sem = (nome) => resto.includes(`--${nome}`)
const posicionais = () => { const r = []; for (let i = 0; i < resto.length; i++) { if (resto[i].startsWith('--')) { if (!['sem-gpu', 'simular'].includes(resto[i].slice(2))) i++; continue } r.push(resto[i]) } return r }
const timeout = Number(flag('timeout', TIMEOUT_PADRAO))
if (sem('simular')) process.env.KG_SIMULAR = '1'

if (cmd === 'login') { process.exit(kaggle(['auth', 'login'], { herdar: true }).status ?? 1) }
else if (cmd === 'cota') { process.exit(kaggle(['quota'], { herdar: true }).status ?? 1) }
else if (cmd === 'imagens') {
    let prompts = posicionais()
    const arquivo = flag('arquivo')
    if (arquivo) prompts = readFileSync(resolve(arquivo), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean)
    if (!prompts.length) falhar('Passe ao menos um prompt: kg imagens "um gato astronauta" ou --arquivo prompts.txt')
    if (prompts.length > 50) falhar('Máximo de 50 imagens por vez (o trabalho tem limite de tempo).')
    const modelo = flag('modelo', 'stabilityai/sd-turbo')
    if (!/^[\w.-]+\/[\w.-]+$/.test(modelo)) falhar('Nome de modelo inválido (use usuario/modelo do Hugging Face).')
    const precisao = flag('precisao', 'fp16')
    if (!['fp16', 'bf16', 'fp32'].includes(precisao)) falhar('Precisão inválida (use fp16, bf16 ou fp32).')
    const tamanho = Number(flag('tamanho', 512))
    if (!Number.isInteger(tamanho) || tamanho < 256 || tamanho > 1536 || tamanho % 64) falhar('Tamanho inválido (256 a 1536, múltiplo de 64).')
    const guidance = Number(flag('guidance', 0))
    if (!Number.isFinite(guidance) || guidance < 0 || guidance > 20) falhar('--guidance deve ser um número de 0 a 20.')
    const offload = flag('offload', 'nao')
    if (!['sim', 'nao'].includes(offload)) falhar('--offload aceita "sim" ou "nao".')
    const codigo = readFileSync(join(RAIZ, 'scripts/kaggle/template-imagens.py'), 'utf8')
        .replaceAll('__PROMPTS__', () => JSON.stringify(prompts).replaceAll("'''", '"""')).replaceAll('__MODELO__', modelo).replaceAll('__PASSOS__', String(Number(flag('passos', 2)) || 2)).replaceAll('__PRECISAO__', precisao).replaceAll('__TAMANHO__', String(tamanho)).replaceAll('__OFFLOAD__', offload).replaceAll('__GUIDANCE__', String(guidance))
    const preparado = preparar({ slug: 'monarcas-imagens', titulo: 'Monarcas Imagens', codigo })
    if (sem('simular')) console.log(`🧪 Simulação: arquivos prontos em ${preparado.dir} (nada foi enviado). ${prompts.length} prompt(s), modelo ${modelo}.`)
    else await executar(preparado, { timeout })
}
else if (cmd === 'diagnostico') {
    const preparado = preparar({ slug: 'monarcas-rodar', titulo: 'Monarcas Rodar', codigo: readFileSync(join(RAIZ, 'scripts/kaggle/diagnostico.py'), 'utf8') })
    if (sem('simular')) console.log(`🧪 Simulação: arquivos prontos em ${preparado.dir}.`)
    else await executar(preparado, { timeout: 300 })
}
else if (cmd === 'rodar') {
    const [script] = posicionais()
    if (!script || !existsSync(script)) falhar('Uso: kg rodar caminho/do/script.py')
    const preparado = preparar({ slug: 'monarcas-rodar', titulo: 'Monarcas Rodar', codigo: readFileSync(script, 'utf8'), gpu: !sem('sem-gpu') })
    if (sem('simular')) console.log(`🧪 Simulação: arquivos prontos em ${preparado.dir} (nada foi enviado).`)
    else await executar(preparado, { timeout })
}
else if (['status', 'logs', 'baixar'].includes(cmd)) {
    const slug = flag('slug', 'monarcas-imagens')
    const id = `${usuario()}/${slug}`
    if (cmd === 'status') console.log(status(id))
    if (cmd === 'logs') kaggle(['kernels', 'logs', id], { herdar: true })
    if (cmd === 'baixar') baixar(id, join(SAIDAS, `${slug}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`))
}
else console.log(AJUDA)
