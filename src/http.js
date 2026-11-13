// Consultas a APIs públicas, com tempo limite. Quem chama trata o erro e avisa o usuário.
export async function buscarJson(url, { timeout = 10_000 } = {}) {
    const r = await fetch(url, { signal: AbortSignal.timeout(timeout), headers: { 'user-agent': 'MonarcasBot/1.0', accept: 'application/json' } })
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status })
    return r.json()
}

export async function buscarBuffer(url, { timeout = 15_000, maxBytes = 8 * 1024 * 1024 } = {}) {
    const r = await fetch(url, { signal: AbortSignal.timeout(timeout), headers: { 'user-agent': 'MonarcasBot/1.0' } })
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status })
    const buffer = Buffer.from(await r.arrayBuffer())
    if (buffer.length > maxBytes) throw new Error('arquivo grande demais')
    return { buffer, tipo: r.headers.get('content-type') ?? '' }
}
