import { spawn } from 'node:child_process'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ehDono } from '../../dono.js'
import { YTDLP } from '../../baixar.js'

const PIP = join(resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), '.venv-dl/bin/pip')

const rodar = (cmd, args, tempo = 120_000) => new Promise((ok) => {
    const p = spawn(cmd, args)
    let saida = ''
    p.stdout.on('data', (d) => { saida += d }); p.stderr.on('data', (d) => { saida += d })
    const t = setTimeout(() => p.kill('SIGKILL'), tempo)
    p.on('error', () => { clearTimeout(t); ok({ codigo: -1, saida: 'não encontrado' }) })
    p.on('close', (codigo) => { clearTimeout(t); ok({ codigo, saida: saida.trim() }) })
})

export default {
    nome: 'ytdlp',
    apelidos: ['atualizardownloader'],
    descricao: 'Mostra a versão do downloader (yt-dlp) ou atualiza ("ytdlp atualizar"). Só o dono. O YouTube muda toda hora: se os downloads pararem, atualize',
    uso: 'ytdlp [atualizar]',
    cooldown: 5,
    async executar(ctx) {
        if (!ehDono(ctx)) return ctx.responder('🔒 Só o dono do bot usa isso.')
        const versao = async () => (await rodar(YTDLP, ['--version'], 15_000)).saida.split('\n')[0]
        const antes = await versao()
        if (ctx.args[0]?.toLowerCase() !== 'atualizar') return ctx.responder(`⬇️ yt-dlp versão *${antes}*.\nPra atualizar: *${ctx.config.prefixo}ytdlp atualizar*`)
        await ctx.responder('⬇️ Atualizando o yt-dlp...')
        const r = await rodar(PIP, ['install', '--quiet', '-U', 'yt-dlp'])
        const depois = await versao()
        await ctx.responder(r.codigo !== 0 ? `❌ Não consegui atualizar: ${r.saida.slice(-150)}` : antes === depois ? `✅ Já estava na versão mais nova (*${depois}*).` : `✅ Atualizado: *${antes}* → *${depois}*.`)
    }
}
