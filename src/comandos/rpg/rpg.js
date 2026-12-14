// !rpg: a porta de entrada do RPG. Mostra o lugar onde o herói está (cenário, barras, próximo objetivo) e tudo se faz
// pelos botões: caçar, missão da história, falar com o NPC, viajar, mapa, jornada, mural e arena. Cada botão é o próprio
// comando ("!rpg cacar"), então digitar também funciona. Os comandos antigos (!batalhar, !historia...) continuam.
import { carregarHeroi, statsDe, guardar, custoDaCura, gastarPocoes, motivoSemRenascer, renascer, nivelParaRenascer, energiaMax, RENASCER_MAX, BONUS_RENASCER } from '../../rpg.js'
import { LUGAR, LUGARES, acharLugar, estaAberto, requisito, lugarDoHeroi, lugarDoCapitulo, nivelDoLugar } from '../../mundo.js'
import { contarDia, cacar, cacarEmLote, dadosDoLugar, dadosDoHeroi, dadosDoMapa, dadosDaJornada, dadosDoRanking, novidadesDoNivel, nomeCurto } from '../../jornada.js'
import { prepararFase, montarFase, concluirFase } from '../../fases.js'
import { simularTudo } from '../../combate.js'
import { iniciarLuta, sessaoDe } from '../../turnos.js'
import { obterUsuario } from '../../banco.js'
import { BAUS } from '../../baus.js'
import { podeEntrar, conferirSemana, subirAndar, subirVarios, inimigoDoAndar, proximaTemporada, NIVEL_TORRE } from '../../torre.js'
import { cartaoTorre, cartaoRenascer, cartaoEquipamento, cartaoLugar, cartaoNpc, cartaoResultado, cartaoMapa, cartaoJornada, cartaoRanking, cartaoNivel } from '../../cartoesrpg.js'
import { formatarMoedas } from '../../util.js'
import { equipadoDe } from '../../itens.js'
import { SETS, BOSSES, textoDoSet } from '../../loot.js'
import { RUNAS } from '../../runas.js'
import { emTutorial, avancar, PASSOS, FIM } from '../../tutorial.js'

const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)]

// Botões de cada lugar
function botoesDoLugar(p, h, lugar) {
    if (lugar.id === 'vila') {
        return [
            { id: `${p}rpg viajar`, texto: '🗺️ Viajar' }, { id: `${p}rpg falar`, texto: '💬 Falar com o Ancião' },
            { id: `${p}rpg curandeira`, texto: '🩹 Curandeira' }, { id: `${p}lojarpg`, texto: '⚒️ Ferreira' },
            { id: `${p}loja`, texto: '🧺 Mercador' }, { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' }, { id: `${p}mochila`, texto: '🎒 Mochila' },
            { id: `${p}rpg salao`, texto: '🏛️ Salão dos Heróis' },
            { id: `${p}rpg jornada`, texto: '📈 Minha jornada' },
            ...(motivoSemRenascer(h) ? [] : [{ id: `${p}rpg renascer`, texto: '✨ Renascer' }])
        ]
    }
    const missao = lugar.capitulo === h.capitulo
    const boss = Object.entries(BOSSES).find(([, b]) => b.regiao === lugar.id)
    const botoes = [
        { id: `${p}rpg cacar`, texto: '⚔️ Caçar' },
        { id: `${p}rpg cacar5`, texto: '⚔️ Caçar 5x' },
        ...(missao ? [{ id: `${p}rpg missao`, texto: h.fase === 5 ? '👑 Enfrentar o chefe' : '📜 Missão' }] : []),
        { id: `${p}rpg falar`, texto: `💬 Falar com ${lugar.npc.nome.split(' ')[0]}` },
        ...(boss ? [{ id: `${p}boss ${boss[0]}`, texto: `${boss[1].emoji} Boss: ${boss[1].nome.split(' ')[0]}` }] : []),
        { id: `${p}dungeon`, texto: '🏰 Masmorra' },
        ...(lugar.id === 'castelo' && podeEntrar(h) ? [{ id: `${p}rpg torre`, texto: '🗼 Torre Infinita' }] : []),
        { id: `${p}rpg equipamento`, texto: '🧰 Equipamento' },
        { id: `${p}rpg viajar`, texto: '🚶 Viajar' },
        { id: `${p}rpg mapa`, texto: '🗺️ Mapa' },
        { id: `${p}rpg vila`, texto: '🏘️ Voltar à vila' }
    ]
    // o WhatsApp mostra até 10: o Mapa sai primeiro (o Viajar já mostra o mapa)
    return botoes.length > 10 ? botoes.filter((b) => b.id !== `${p}rpg mapa`) : botoes
}

// Mensagem do lugar onde o herói está (o "início" do !rpg)
async function mostrarLugar(ctx, h, aviso = '') {
    const d = dadosDoLugar(h, ctx.nome)
    if (emTutorial(h)) d.objetivo = { texto: PASSOS[h.tutorial].objetivo }
    const { lugar } = d
    const imagem = await cartaoLugar(d)
    const texto = [
        ...(aviso ? [aviso, ''] : []),
        `${lugar.emoji} *${lugar.nome}*`,
        `_${lugar.descricao}_`,
        '',
        `🎯 ${d.objetivo.texto}`,
        ...(imagem ? [] : [`❤️ ${d.heroi.hp}/${d.heroi.hpMax}  ⚡ ${d.heroi.energia}/${d.heroi.energiaMax}${d.heroi.energiaCheia ? ` (cheia em ${d.heroi.energiaCheia})` : ''}`])
    ].join('\n')
    return ctx.responderComBotoes(texto, botoesDoLugar(ctx.config.prefixo, h, lugar), { imagem })
}

// Se subiu de nível, manda o cartão de comemoração
async function comemorarNivel(ctx, h, nivelAntes) {
    if (h.nivel <= nivelAntes) return
    const novidades = novidadesDoNivel(nivelAntes, h)
    const imagem = await cartaoNivel({ heroi: { nome: nomeCurto(ctx.nome), classe: h.classe, nivel: h.nivel }, novidades })
    await ctx.enviarComBotoes(`🆙 *${nomeCurto(ctx.nome)} subiu pro nível ${h.nivel}!*\n${novidades.map((n) => `• ${n}`).join('\n')}`, [{ id: `${ctx.config.prefixo}rpg`, texto: '▶️ Continuar' }], { imagem })
}

// ---- ações ----

async function viajar(ctx, h) {
    const p = ctx.config.prefixo
    const destino = acharLugar(ctx.args.slice(1).join(' '))
    if (destino) {
        if (!estaAberto(h, destino)) return ctx.responderComBotoes(`🔒 *${destino.nome}* ainda está trancado.\n${requisito(destino)} pra abrir.`, [{ id: `${p}rpg mapa`, texto: '🗺️ Ver o mapa' }])
        h.local = destino.id
        guardar(h)
        return mostrarLugar(ctx, h)
    }
    // sem destino: um cartão por lugar (os trancados dizem o que falta)
    const cartoes = await Promise.all(LUGARES.map(async (l) => {
        const aberto = estaAberto(h, l)
        return {
            imagem: await cartaoNpc({ cenario: l.cenario, cor: l.cor, npc: l.npc, fala: aberto ? l.descricao : `Trancado. ${requisito(l)} pra abrir.` }),
            titulo: `${aberto ? l.emoji : '🔒'} ${l.nome}`,
            texto: l.capitulo ? `Nível sugerido: ${nivelDoLugar(l)}` : 'Lugar seguro',
            botoes: aberto ? [{ id: `${p}rpg ir ${l.id}`, texto: l.id === lugarDoHeroi(h).id ? '📍 Você está aqui' : '🚶 Ir' }] : [{ id: `${p}rpg mapa`, texto: '🗺️ Ver o mapa' }]
        }
    }))
    const reserva = `🗺️ *Pra onde?*\n\n${LUGARES.map((l) => estaAberto(h, l) ? `${l.emoji} ${l.nome} — *${p}rpg ir ${l.id}*` : `🔒 ${l.nome} — ${requisito(l)}`).join('\n')}`
    return ctx.responderComCarrossel('🗺️ *Pra onde você quer ir?* Arraste pro lado.', cartoes, { reserva })
}

async function mapa(ctx, h) {
    const p = ctx.config.prefixo
    const imagem = await cartaoMapa(dadosDoMapa(h))
    const linhas = LUGARES.map((l) => `${estaAberto(h, l) ? l.emoji : '🔒'} ${l.nome}${l.id === lugarDoHeroi(h).id ? ' 📍' : ''}`)
    return ctx.responderComBotoes(`🗺️ *Mapa do reino*\n\n${linhas.join('\n')}`, [{ id: `${p}rpg viajar`, texto: '🚶 Viajar' }, { id: `${p}rpg`, texto: '↩️ Voltar' }], { imagem })
}

async function falar(ctx, h) {
    const lugar = lugarDoHeroi(h)
    const fala = sortear(lugar.npc.falas)
    const imagem = await cartaoNpc({ cenario: lugar.cenario, cor: lugar.cor, npc: lugar.npc, fala })
    return ctx.responderComBotoes(`💬 *${lugar.npc.nome}:* "${fala}"`, [{ id: `${ctx.config.prefixo}rpg falar`, texto: '💬 Mais uma' }, { id: `${ctx.config.prefixo}rpg`, texto: '↩️ Voltar' }], { imagem })
}

async function cacarAqui(ctx, h) {
    const p = ctx.config.prefixo
    const lugar = lugarDoHeroi(h)
    if (lugar.id === 'vila') return ctx.responderComBotoes('🏘️ Na vila não tem monstro. Viaje pra uma região pra caçar.', [{ id: `${p}rpg viajar`, texto: '🗺️ Viajar' }])
    const s = statsDe(h)
    if (h.hp < s.hpMax * 0.25) return ctx.responderComBotoes(`🩹 Você está muito ferido (${h.hp}/${s.hpMax} de vida). Cure-se na vila ou espere regenerar.`, [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}rpg vila`, texto: '🏘️ Voltar à vila' }])
    const nivelAntes = h.nivel
    const r = cacar(h, lugar, { facil: h.tutorial === 1 })
    if (!r) return ctx.responder(`⚡ Sem energia! Ela enche em ${dadosDoHeroi(h, ctx.nome).energiaCheia}. Um *energético* (${p}loja) recupera 10.`)
    const heroi = dadosDoHeroi(h, ctx.nome)
    const recompensa = r.venceu ? `+${r.xp} XP · +${r.moedas} moedas` : `-${r.perda} moedas`
    const imagem = await cartaoResultado({
        cenario: lugar.cenario, cor: lugar.cor, heroi: { ...heroi, hp: r.venceu ? h.hp : 0 }, monstro: { nome: r.monstro.nome, emoji: r.monstro.emoji, hp: r.hpMonstro, hpMax: r.monstro.hp, nivel: r.monstro.nivel },
        venceu: r.venceu, recompensa, drop: r.drop ? { sprite: `itens/${r.drop}`, nome: BAUS[r.drop].nome } : r.essencia ? { sprite: 'itens/essencia', nome: 'Essência Sombria' } : null, novo: r.novo, subiu: h.nivel > nivelAntes ? h.nivel : 0
    })
    const texto = r.venceu
        ? [`⚔️ Você derrotou *${r.monstro.nome}*!`, `+${r.xp} XP · +${formatarMoedas(r.moedas)}`,
            ...(r.novo ? [`📖 Novo no bestiário: *${r.monstro.nome}*!`] : []), ...(r.drop ? [`🎁 Caiu um ${BAUS[r.drop].emoji} *${BAUS[r.drop].nome}*!`] : []),
            ...(r.essencia ? ['🌑 Caiu uma *Essência Sombria*! (refino na Ferreira)'] : []),
            ...(r.pocoes ? ['🧪 Você bebeu uma poção no meio da luta.'] : []),
            `❤️ ${h.hp}/${heroi.hpMax}  ⚡ ${h.energia}/${heroi.energiaMax}`]
        : [`💀 *${r.monstro.nome}* te derrubou. Você perdeu ${formatarMoedas(r.perda)}.`, ...(r.pocoes ? ['🧪 Nem a poção que você bebeu segurou.'] : []), '_Cure-se na vila antes de voltar._']
    await ctx.responderComBotoes(texto.join('\n'), r.venceu
        ? [{ id: `${p}rpg cacar`, texto: '⚔️ Caçar de novo' }, { id: `${p}rpg cacar5`, texto: '⚔️ Caçar 5x' }, { id: `${p}rpg`, texto: '↩️ Voltar' }]
        : [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}rpg vila`, texto: '🏘️ Voltar à vila' }], { imagem })
    if (r.venceu) {
        await ctx.progredir('batalha')
        await comemorarNivel(ctx, h, nivelAntes)
    }
}

// Caçar 5x: até 5 lutas numa mensagem só (para na derrota, com a vida baixa ou sem energia)
async function cacarCinco(ctx, h) {
    const p = ctx.config.prefixo
    const lugar = lugarDoHeroi(h)
    if (lugar.id === 'vila') return ctx.responderComBotoes('🏘️ Na vila não tem monstro. Viaje pra uma região pra caçar.', [{ id: `${p}rpg viajar`, texto: '🗺️ Viajar' }])
    const s = statsDe(h)
    if (h.hp < s.hpMax * 0.25) return ctx.responderComBotoes(`🩹 Você está muito ferido (${h.hp}/${s.hpMax} de vida). Cure-se na vila ou espere regenerar.`, [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}rpg vila`, texto: '🏘️ Voltar à vila' }])
    if (h.energia < 1) return ctx.responder(`⚡ Sem energia! Ela enche em ${dadosDoHeroi(h, ctx.nome).energiaCheia}. Um *energético* (${p}loja) recupera 10.`)
    const nivelAntes = h.nivel
    const r = cacarEmLote(h, lugar, 5, { facil: h.tutorial === 1 })
    const ultima = r.lutas.at(-1)
    const heroi = dadosDoHeroi(h, ctx.nome)
    const perdeu = r.parou === 'derrota'
    const recompensa = `${r.vitorias}/${r.lutas.length} vitórias · +${r.xp} XP · +${r.moedas} moedas`
    const imagem = await cartaoResultado({
        cenario: lugar.cenario, cor: lugar.cor, heroi: { ...heroi, hp: perdeu ? 0 : h.hp }, monstro: { nome: ultima.monstro.nome, hp: ultima.hpMonstro, hpMax: ultima.monstro.hp, nivel: ultima.monstro.nivel },
        venceu: !perdeu, recompensa, drop: r.drops.length ? { sprite: `itens/${r.drops[0]}`, nome: r.drops.length > 1 ? `${r.drops.length} baús` : BAUS[r.drops[0]].nome } : r.essencias ? { sprite: 'itens/essencia', nome: r.essencias > 1 ? `${r.essencias} essências` : 'Essência Sombria' } : null,
        novo: r.novos.length > 0, subiu: h.nivel > nivelAntes ? h.nivel : 0
    })
    const motivo = { derrota: `💀 *${ultima.monstro.nome}* te derrubou${r.perda ? ` (-${formatarMoedas(r.perda)})` : ''}.`, ferido: '🩹 Parou: sua vida ficou baixa.', energia: '⚡ Parou: a energia acabou.' }[r.parou]
    const texto = [
        `⚔️ *CAÇADA* em ${lugar.nome}`, '',
        ...r.lutas.map((l) => `${l.venceu ? '✅' : '💀'} ${l.monstro.nome}${l.venceu ? ` (+${l.xp} XP)` : ''}`), '',
        `+${r.xp} XP · +${formatarMoedas(r.moedas)}`,
        ...(r.novos.length ? [`📖 Novo no bestiário: ${r.novos.map((n) => `*${n}*`).join(', ')}`] : []),
        ...r.drops.map((d) => `🎁 Caiu um ${BAUS[d].emoji} *${BAUS[d].nome}*!`),
        ...(r.essencias ? [`🌑 ${r.essencias > 1 ? `${r.essencias} *Essências Sombrias*` : 'Uma *Essência Sombria*'} pro refino!`] : []),
        ...(r.pocoes ? [`🧪 Bebeu ${r.pocoes} ${r.pocoes === 1 ? 'poção' : 'poções'}.`] : []),
        ...(motivo ? [motivo] : []),
        `❤️ ${h.hp}/${heroi.hpMax}  ⚡ ${h.energia}/${heroi.energiaMax}`
    ].join('\n')
    await ctx.responderComBotoes(texto, perdeu || r.parou === 'ferido'
        ? [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}rpg vila`, texto: '🏘️ Voltar à vila' }]
        : [{ id: `${p}rpg cacar5`, texto: '⚔️ Caçar 5x de novo' }, { id: `${p}rpg`, texto: '↩️ Voltar' }], { imagem })
    if (r.vitorias) {
        await ctx.progredir('batalha', r.vitorias)
        await comemorarNivel(ctx, h, nivelAntes)
    }
}

// Depois de fechar um capítulo: avisa do lugar novo, com o mapa
async function avisarLugarNovo(ctx, heroi) {
    const p = ctx.config.prefixo
    const novo = lugarDoCapitulo(heroi.capitulo)
    const imagem = await cartaoMapa(dadosDoMapa(heroi))
    const texto = heroi.ciclo && heroi.capitulo === 1 ? `🔥 *Novo Jogo+ ${heroi.ciclo}!* Todas as terras estão abertas, e os inimigos ficaram mais fortes.` : `🔓 *Novo lugar aberto: ${novo.emoji} ${novo.nome}!*\n_${novo.descricao}_`
    await ctx.enviarComBotoes(texto, [{ id: `${p}rpg ir ${novo.id}`, texto: `🚶 Ir para ${novo.nome.split(' ')[0]}` }, { id: `${p}rpg vila`, texto: '🏘️ Vila' }], { imagem })
}

async function missao(ctx, h) {
    const p = ctx.config.prefixo
    const lugar = lugarDoHeroi(h)
    const alvo = lugarDoCapitulo(h.capitulo)
    if (lugar.id !== alvo.id) return ctx.responderComBotoes(`📜 A próxima missão é em ${alvo.emoji} *${alvo.nome}*.`, [{ id: `${p}rpg ir ${alvo.id}`, texto: `🚶 Ir para ${alvo.nome.split(' ')[0]}` }])
    const erro = prepararFase(ctx, h)
    if (erro) return ctx.responderComBotoes(erro, [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}rpg`, texto: '↩️ Voltar' }])
    const nivelAntes = h.nivel
    const chefe = h.fase === 5
    const luta = montarFase(ctx, h, { auto: !chefe })

    // chefe: luta por turnos, com os botões de sempre
    if (chefe) {
        return iniciarLuta({
            bat: luta.bat, jid: ctx.jid, enviar: ctx.enviar, enviarComBotoes: ctx.enviarComBotoes, introducao: luta.introducao, titulo: luta.titulo,
            async aoTerminar(sessao) {
                const fim = concluirFase(ctx, luta, sessao.bat)
                this.fim = fim
                return { texto: [...fim.linhas, '', fim.venceu ? `Continue: *${p}rpg*` : `Cure-se e tente de novo: *${p}rpg*`].join('\n') }
            },
            async depois() {
                if (this.fim?.capituloFechado) await avisarLugarNovo(ctx, this.fim.heroi)
                if (this.fim?.venceu) await comemorarNivel(ctx, this.fim.heroi, nivelAntes)
            }
        })
    }

    // missão comum: a luta se resolve sozinha numa mensagem só
    simularTudo(luta.bat)
    const usadas = luta.bat.lados[0].pocoesUsadas
    gastarPocoes(ctx.usuarioId, luta.bat.lados[0].usadasPorTipo)
    const fim = concluirFase(ctx, luta, luta.bat)
    const heroi = dadosDoHeroi(fim.heroi, ctx.nome)
    const inimigo = luta.bat.lados[1]
    const imagem = await cartaoResultado({
        cenario: lugar.cenario, cor: lugar.cor, heroi: { ...heroi, hp: fim.venceu ? fim.heroi.hp : 0 }, monstro: { nome: luta.dados.nome, emoji: luta.dados.emoji, hp: inimigo.hp, hpMax: inimigo.hpMax },
        venceu: fim.venceu, recompensa: fim.venceu ? `+${fim.r.xp} XP · +${fim.r.moedas} moedas` : 'Tente de novo mais forte',
        drop: fim.rec?.bau ? { sprite: `itens/${fim.rec.bau}`, nome: BAUS[fim.rec.bau].nome } : null, subiu: fim.heroi.nivel > nivelAntes ? fim.heroi.nivel : 0
    })
    const texto = [luta.titulo, luta.introducao, '', ...fim.linhas, ...(usadas ? [`🧪 Usou ${usadas} poção(ões).`] : [])].join('\n')
    await ctx.responderComBotoes(texto, fim.venceu
        ? [{ id: `${p}rpg missao`, texto: fim.heroi.fase === 5 ? '👑 Enfrentar o chefe' : '📜 Próxima missão' }, { id: `${p}rpg`, texto: '↩️ Voltar' }]
        : [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}rpg cacar`, texto: '⚔️ Caçar pra treinar' }], { imagem })
    if (fim.venceu) await comemorarNivel(ctx, fim.heroi, nivelAntes)
}

// O que o herói está usando: cartão com os 7 slots, sets e os atributos totais
async function equipamento(ctx, h) {
    const p = ctx.config.prefixo
    const s = statsDe(h)
    const slots = equipadoDe(h)
    const sets = (s.sets ?? []).map((x) => ({ nome: SETS[x.set].nome, n: x.n, set: x.set })).sort((a, b) => b.n - a.n)
    const imagem = await cartaoEquipamento({
        heroi: { nome: nomeCurto(ctx.nome), classe: h.classe, nivel: h.nivel }, cor: { guerreiro: '#922b21', mago: '#6c3483', arqueiro: '#1e8449', ladino: '#2c3e50', clerigo: '#9a7d0a' }[h.classe],
        slots: slots.map((x) => ({ rotulo: x.rotulo, sprite: x.info?.sprite, nome: x.nome, bonus: x.bonusCartao, vazio: x.vazio, raridade: x.info?.raridade })), sets, stats: s
    })
    const pct = (v) => `${Math.round(v * 100)}%`
    const texto = [
        `🧰 *Equipamento de ${nomeCurto(ctx.nome)}*`, '',
        ...slots.map((x) => `${x.emoji} ${x.rotulo}: ${x.vazio ? '_vazio_' : `*${x.nome}* ${x.id} (${x.bonus})`}`), '',
        ...(sets.length ? [...sets.flatMap((x) => [`🧩 *${x.nome}* ${x.n}/4`, ...textoDoSet(x.set, x.n)]), ''] : []),
        `❤️ Vida ${s.hpMax} · ⚔️ Ataque ${s.atk} · 🛡️ Defesa ${s.def}`,
        `🎯 Crítico ${pct(s.crit)} · 💥 Dano crítico +${pct(s.critDano)}${s.perfuracao ? ` · 🗡️ Perfuração ${pct(s.perfuracao)}` : ''}${s.roubo ? ` · 🩸 Roubo ${pct(s.roubo)}` : ''}${s.esquiva ? ` · 💨 Esquiva ${pct(s.esquiva)}` : ''}`,
        ...(s.runas?.length ? [`💠 Runas: ${s.runas.map((r) => `${RUNAS[r.tipo].emoji} ${RUNAS[r.tipo].nome}`).join(', ')}`] : []),
        `🧪 Poção automática nas lutas automáticas: *${h.auto_pocao ? 'ligada' : 'desligada'}*`
    ].join('\n')
    return ctx.responderComBotoes(texto, [
        { id: `${p}arsenal`, texto: '🗃️ Arsenal' },
        { id: `${p}build`, texto: '📊 Minha build' },
        { id: `${p}runa`, texto: '💠 Runas' }, { id: `${p}forja`, texto: '🔮 Forja' },
        { id: `${p}boss`, texto: '👹 Bosses' },
        { id: `${p}lojarpg`, texto: '⚒️ Ferreira' },
        { id: `${p}refinar`, texto: '🔨 Refinar' },
        { id: `${p}rpg pocoes ${h.auto_pocao ? 'off' : 'on'}`, texto: h.auto_pocao ? '🚫 Poção auto: desligar' : '🧪 Poção auto: ligar' },
        { id: `${p}rpg`, texto: '↩️ Voltar' }
    ], { imagem })
}

async function jornada(ctx, h) {
    const d = dadosDaJornada(h, ctx.nome)
    const imagem = await cartaoJornada(d)
    const vistos = d.bestiario.filter((m) => m.visto)
    const texto = [
        `📈 *Jornada de ${nomeCurto(ctx.nome)}*`, '',
        `⚔️ ${h.classe[0].toUpperCase() + h.classe.slice(1)} · Nível ${h.nivel}${h.renascimentos ? ` · ✨ ★${h.renascimentos}` : ''}${h.ciclo ? ` · Novo Jogo+ ${h.ciclo}` : ''}`,
        `💎 Fragmentos da coroa: ${d.fragmentos}/5`,
        `🗺️ Terras abertas: ${d.terras.join(', ')}`,
        `📖 Bestiário: ${vistos.length}/${d.bestiario.length}${vistos.length ? ` (${vistos.map((m) => m.nome).join(', ')})` : ''}`,
        `🔥 Sequência: ${d.seqDias} ${d.seqDias === 1 ? 'dia' : 'dias'}`,
        ...(d.pvp ? [`🤺 PvP: ${d.pvp.rating}${d.pvp.posicao ? ` (${d.pvp.posicao}º)` : ''}`] : [])
    ].join('\n')
    return ctx.responderComBotoes(texto, [{ id: `${ctx.config.prefixo}rpg mapa`, texto: '🗺️ Mapa' }, { id: `${ctx.config.prefixo}rpg`, texto: '↩️ Voltar' }], { imagem })
}

const TIPOS_MURAL = { nivel: 'nivel', niveis: 'nivel', chefes: 'chefes', chefe: 'chefes', pvp: 'pvp', arena: 'pvp', torre: 'torre' }
async function mural(ctx, tipoPedido) {
    const p = ctx.config.prefixo
    const tipo = TIPOS_MURAL[tipoPedido] ?? 'nivel'
    const d = dadosDoRanking(tipo)
    const outros = [['nivel', '💪 Mais fortes'], ['torre', '🗼 Torre'], ['chefes', '👑 Chefes'], ['pvp', '🤺 PvP']].filter(([t]) => t !== tipo).map(([t, rotulo]) => ({ id: `${p}rpg mural ${t}`, texto: rotulo }))
    if (!d.linhas.length) return ctx.responderComBotoes(`🏆 *${d.titulo}*\n\nNinguém aqui ainda. Seja o primeiro!`, [...outros, { id: `${p}rpg`, texto: '↩️ Voltar' }])
    const imagem = await cartaoRanking(d)
    const texto = [`🏆 *${d.titulo}*`, '', ...d.linhas.map((l) => `${l.pos}º ${l.nome} — ${l.valor}`)].join('\n')
    return ctx.responderComBotoes(texto, [...outros, { id: `${p}rpg`, texto: '↩️ Voltar' }], { imagem })
}

async function arena(ctx) {
    const p = ctx.config.prefixo
    const d = dadosDoRanking('pvp')
    const imagem = d.linhas.length ? await cartaoRanking(d) : null
    const texto = [
        '⚔️ *ARENA*', '',
        `Pra desafiar alguém: *${p}pvp @pessoa* (ou *${p}pvp @pessoa 500* valendo moedas).`,
        'A luta é por turnos; quem vence ganha rating.', '',
        ...(d.linhas.length ? d.linhas.slice(0, 5).map((l) => `${l.pos}º ${l.nome} — ${l.valor}`) : ['Ninguém lutou ainda. Seja o primeiro!'])
    ].join('\n')
    return ctx.responderComBotoes(texto, [{ id: `${p}rpg mural pvp`, texto: '🏆 Ranking completo' }, { id: `${p}rpg vila`, texto: '↩️ Voltar' }], { imagem })
}

async function curandeira(ctx, h) {
    const p = ctx.config.prefixo
    const npc = LUGAR.vila.servicos.curandeira
    const s = statsDe(h)
    const falta = s.hpMax - h.hp
    const custo = custoDaCura(h, falta)
    const fala = falta <= 0 ? 'Você está inteirinho! Volte quando a aventura doer.' : custo ? `Essas feridas eu fecho por ${custo} moedas. Quer?` : 'Herói novo não paga aqui. Deixa eu fechar essas feridas.'
    const imagem = await cartaoNpc({ cenario: LUGAR.vila.cenario, cor: LUGAR.vila.cor, npc, fala })
    return ctx.responderComBotoes(`💬 *${npc.nome}:* "${fala}"\n❤️ ${h.hp}/${s.hpMax}`, [...(falta > 0 ? [{ id: `${p}curar`, texto: '🩹 Curar' }] : []), { id: `${p}rpg`, texto: '↩️ Voltar' }], { imagem })
}

// ---- tutorial do Ancião ----
async function falaDoAnciao(ctx, fala, botoes) {
    const npc = LUGAR.vila.npc
    const imagem = await cartaoNpc({ cenario: LUGAR.vila.cenario, cor: LUGAR.vila.cor, npc, fala })
    return ctx.enviarComBotoes(`💬 *${npc.nome}:* "${fala}"`, botoes, { imagem })
}

const botoesDoPasso = (p, passo) => [...passo.botoes(p), { id: `${p}rpg pular`, texto: '⏭️ Já sei jogar' }]

async function tutorial(ctx, h) {
    const p = ctx.config.prefixo
    if (!emTutorial(h)) return ctx.responderComBotoes('🎓 Você já terminou o tutorial. Boa aventura!', [{ id: `${p}rpg`, texto: '▶️ Jogar' }])
    const passo = PASSOS[h.tutorial]
    return falaDoAnciao(ctx, passo.fala, botoesDoPasso(p, passo))
}

async function pular(ctx, h) {
    h.tutorial = FIM
    guardar(h)
    return mostrarLugar(ctx, h, '🎓 Tutorial pulado. Qualquer dúvida, *!rpg falar* na vila.')
}

// Liga/desliga as poções automáticas nas lutas que se resolvem sozinhas (caçar, batalhar, masmorra)
async function pocoesAuto(ctx, h) {
    const p = ctx.config.prefixo
    const pedido = ctx.args[1]?.toLowerCase()
    if (['on', 'ligar', 'sim'].includes(pedido)) h.auto_pocao = 1
    else if (['off', 'desligar', 'nao', 'não'].includes(pedido)) h.auto_pocao = 0
    guardar(h)
    const ligado = Boolean(h.auto_pocao)
    return ctx.responderComBotoes(`🧪 Poção automática: *${ligado ? 'LIGADA' : 'DESLIGADA'}*\n_${ligado ? 'Nas lutas automáticas (caçar, batalhar, masmorra), seu herói bebe uma poção quando a vida cai abaixo de 30%.' : 'Seu herói não bebe poção sozinho. Nas lutas por turnos você continua usando *!pocao*.'}_`,
        [{ id: `${p}rpg pocoes ${ligado ? 'off' : 'on'}`, texto: ligado ? '🚫 Desligar' : '🧪 Ligar' }, { id: `${p}rpg`, texto: '↩️ Voltar' }])
}

// Confere se o passo do tutorial foi cumprido; se foi, o Ancião dá o prêmio e diz o próximo
async function conferirTutorial(ctx, acao) {
    const h = carregarHeroi(ctx.usuarioId)
    const r = h && avancar(h, { acao })
    if (!r) return
    guardar(h)
    const p = ctx.config.prefixo
    if (!r.proximo) return falaDoAnciao(ctx, r.parabens, [{ id: `${p}bau`, texto: '🎁 Abrir o baú' }, { id: `${p}rpg`, texto: '▶️ Continuar' }])
    return falaDoAnciao(ctx, `${r.parabens} ${r.proximo.fala}`, botoesDoPasso(p, r.proximo))
}

// Ainda sem herói: o Ancião recebe e chama pra criar
async function semHeroi(ctx) {
    const p = ctx.config.prefixo
    obterUsuario(ctx.usuarioId, ctx.nome)
    const npc = LUGAR.vila.npc
    const fala = 'Bem-vindo, viajante. A Coroa dos Monarcas foi partida em cinco. Escolha quem você é, e eu te mostro o caminho.'
    const imagem = await cartaoNpc({ cenario: LUGAR.vila.cenario, cor: LUGAR.vila.cor, npc, fala })
    return ctx.responderComBotoes(`💬 *${npc.nome}:* "${fala}"`, [{ id: `${p}rpgcriar`, texto: '🐉 Criar meu herói' }], { imagem })
}

// ---- Salão dos Heróis: arena, mural e renascimento (a vila só cabe 10 botões) ----
async function salao(ctx, h) {
    const p = ctx.config.prefixo
    const r = h.renascimentos ?? 0
    const motivo = motivoSemRenascer(h)
    const texto = [
        '🏛️ *Salão dos Heróis*', '',
        '_Estátuas dos que vieram antes olham pra você. No centro, um altar brilha fraco. Pela janela, a Torre Infinita._', '',
        `🗼 Torre: andar *${h.torre_andar ?? 1}* nesta semana · recorde *${h.torre_recorde ?? 0}*`,
        `✨ Renascimentos: *${r}/${RENASCER_MAX}*${r ? ` (vida, ataque e defesa +${r * 10}%, XP e moedas +${r * 10}%)` : ''}`,
        motivo ? `Pra renascer: ${motivo}` : '*O altar responde a você. Você pode renascer!*'
    ].join('\n')
    return ctx.responderComBotoes(texto, [
        { id: `${p}rpg renascer`, texto: motivo ? '✨ Sobre o renascimento' : '✨ Renascer' },
        { id: `${p}rpg torre`, texto: '🗼 Torre Infinita' }, { id: `${p}boss`, texto: '👹 Bosses' },
        { id: `${p}rpg arena`, texto: '⚔️ Arena' }, { id: `${p}rpg mural`, texto: '🏆 Mural' }, { id: `${p}rpg jornada`, texto: '📈 Minha jornada' },
        { id: `${p}rpg vila`, texto: '↩️ Voltar' }
    ])
}

// O que o renascimento N dá (pros textos e pro cartão)
const ganhosDoRenascimento = (n) => [
    `Vida, ataque e defesa +${n * BONUS_RENASCER.atributos * 100}%`,
    `XP e moedas +${n * BONUS_RENASCER.ganhos * 100}%`,
    `Energia máxima ${energiaMax({ renascimentos: n })}`
]

async function renascerAcao(ctx, h) {
    const p = ctx.config.prefixo
    const voltar = { id: `${p}rpg salao`, texto: '↩️ Voltar' }
    const r = h.renascimentos ?? 0
    const motivo = motivoSemRenascer(h)
    if (motivo) {
        return ctx.responderComBotoes([
            '✨ *Renascimento*', '',
            'Quem renasce volta pro nível 1, mas fica mais forte pra sempre. Cada renascimento dá:',
            `• Vida, ataque e defesa +${BONUS_RENASCER.atributos * 100}%`,
            `• XP e moedas +${BONUS_RENASCER.ganhos * 100}%`,
            `• Energia máxima +${BONUS_RENASCER.energia}`,
            'Equipamento, mochila, moedas, história e ranking ficam.', '',
            `Pede: história zerada e nível ${nivelParaRenascer(h)} (sobe 5 a cada um). Máximo ${RENASCER_MAX}.`,
            `❌ ${motivo}`
        ].join('\n'), [voltar])
    }
    if (ctx.args[1]?.toLowerCase() !== 'confirmar') {
        const imagem = await cartaoRenascer({ heroi: { nome: nomeCurto(ctx.nome), classe: h.classe }, n: r, titulo: `Renascer? ★${r + 1}`, linhas: ['Volta pro nível 1', ...ganhosDoRenascimento(r + 1), 'Equipamento e mochila ficam'] })
        return ctx.responderComBotoes([
            `✨ *Renascer pela ${r + 1}ª vez?*`, '',
            `Você volta pro *nível 1* (está no ${h.nivel}). Em troca, pra sempre:`,
            ...ganhosDoRenascimento(r + 1).map((t) => `• ${t}`),
            '', 'Equipamento, mochila, moedas, história e ranking ficam.'
        ].join('\n'), [{ id: `${p}rpg renascer confirmar`, texto: '✨ Renascer agora' }, voltar], { imagem })
    }
    const nivelAntes = h.nivel
    renascer(h)
    guardar(h)
    const imagem = await cartaoRenascer({ heroi: { nome: nomeCurto(ctx.nome), classe: h.classe }, n: h.renascimentos, titulo: `Renascimento ★${h.renascimentos}`, linhas: ganhosDoRenascimento(h.renascimentos) })
    return ctx.responderComBotoes([
        `✨ *${nomeCurto(ctx.nome)} renasceu!* ★${h.renascimentos}`, '',
        `Nível ${nivelAntes} → 1. Agora, pra sempre:`,
        ...ganhosDoRenascimento(h.renascimentos).map((t) => `• ${t}`),
        ...(h.renascimentos < RENASCER_MAX ? ['', `Próximo renascimento: nível ${nivelParaRenascer(h)}.`] : ['', '👑 *Renascimento máximo!*'])
    ].join('\n'), [{ id: `${p}rpg`, texto: '▶️ Continuar' }], { imagem })
}

// ---- Torre Infinita ----
const nomeBau = (id) => BAUS[id] ? `${BAUS[id].emoji} *${BAUS[id].nome}*` : id
async function torre(ctx, h) {
    const p = ctx.config.prefixo
    if (!podeEntrar(h)) {
        return ctx.responderComBotoes(`🗼 A *Torre Infinita* abre pra quem zerou a história ou chegou ao nível ${NIVEL_TORRE} (você está no ${h.nivel}).`, [{ id: `${p}rpg`, texto: '↩️ Voltar' }])
    }
    const virou = conferirSemana(h)
    guardar(h)
    const acao = ctx.args[1]?.toLowerCase()
    if (acao === 'subir') return torreSubir(ctx, h, 1)
    if (acao === 'subir5') return torreSubir(ctx, h, 5)
    const inimigo = inimigoDoAndar(h.torre_andar, h.torre_semana)
    const imagem = await cartaoTorre({ heroi: { nome: nomeCurto(ctx.nome), classe: h.classe }, andar: h.torre_andar, recorde: h.torre_recorde ?? 0, inimigo, semana: proximaTemporada() })
    const s = statsDe(h)
    const texto = [
        ...(virou && (h.torre_recorde ?? 0) > 0 ? ['🔄 *Nova temporada!* Todo mundo voltou pro andar 1. Os prêmios dos guardiões valem de novo.', ''] : []),
        '🗼 *TORRE INFINITA*', '',
        `Andar *${h.torre_andar}* · recorde *${h.torre_recorde ?? 0}* · recomeça ${proximaTemporada()}`,
        `${inimigo.guardiao ? '💀 Guardião' : '⚔️ Inimigo'}: *${inimigo.nome}* (nível ${inimigo.nivel})`,
        '',
        '• Cada andar gasta 1 de energia e dá XP, moedas e 1 🌑 Essência Sombria',
        '• A cada 10 andares, um Guardião: 3 essências e um baú (raro no 20, épico no 30, lendário no 50)',
        '• Perdeu? Fica no andar, sem perder moedas',
        `❤️ ${h.hp}/${s.hpMax}  ⚡ ${h.energia}/${energiaMax(h)}`
    ].join('\n')
    return ctx.responderComBotoes(texto, [
        { id: `${p}rpg torre subir`, texto: `⬆️ Subir (andar ${h.torre_andar})` },
        { id: `${p}rpg torre subir5`, texto: '⬆️ Subir 5 andares' },
        { id: `${p}rpg mural torre`, texto: '🏆 Ranking da semana' },
        { id: `${p}rpg salao`, texto: '↩️ Voltar' }
    ], { imagem })
}

async function torreSubir(ctx, h, n) {
    const p = ctx.config.prefixo
    const s = statsDe(h)
    if (h.hp < s.hpMax * 0.25) return ctx.responderComBotoes(`🩹 Você está muito ferido (${h.hp}/${s.hpMax}). Cure-se antes de subir.`, [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}rpg torre`, texto: '🗼 Torre' }])
    if (h.energia < 1) return ctx.responder(`⚡ Sem energia! Ela enche em ${dadosDoHeroi(h, ctx.nome).energiaCheia}. Um *energético* (${p}loja) recupera 10.`)
    const nivelAntes = h.nivel
    const r = subirVarios(h, n)
    const ultima = r.lutas.at(-1)
    const venceuTudo = r.parou !== 'derrota'
    const heroi = dadosDoHeroi(h, ctx.nome)
    const vitorias = r.lutas.filter((l) => l.venceu).length
    const recompensa = `${n > 1 ? `${vitorias} andar${vitorias === 1 ? '' : 'es'} · ` : `Andar ${ultima.andar} · `}+${r.xp} XP · +${r.moedas} moedas`
    const imagem = await cartaoResultado({
        cenario: LUGAR.castelo.cenario, cor: '#1f2a5a', heroi: { ...heroi, hp: venceuTudo ? h.hp : 0 },
        monstro: { nome: ultima.inimigo.nome, sprite: ultima.inimigo.sprite, hp: ultima.hpInimigo, hpMax: ultima.inimigo.hp, nivel: ultima.inimigo.nivel },
        venceu: venceuTudo, recompensa,
        drop: r.baus.length ? { sprite: `itens/${r.baus.at(-1)}`, nome: BAUS[r.baus.at(-1)].nome } : r.essencias ? { sprite: 'itens/essencia', nome: `${r.essencias} essência${r.essencias > 1 ? 's' : ''}` } : null,
        subiu: h.nivel > nivelAntes ? h.nivel : 0
    })
    const motivo = { derrota: `💀 *${ultima.inimigo.nome}* te derrubou no andar ${ultima.andar}. Você continua nele.`, ferido: '🩹 Parou: sua vida ficou baixa.', energia: '⚡ Parou: a energia acabou.' }[r.parou]
    const texto = [
        `🗼 *TORRE INFINITA*${r.recorde ? ' · 🏆 *Novo recorde!*' : ''}`, '',
        ...r.lutas.map((l) => `${l.venceu ? '✅' : '💀'} Andar ${l.andar}: ${l.inimigo.nome}${l.venceu ? ` (+${l.xp} XP)` : ''}`), '',
        `+${r.xp} XP · +${formatarMoedas(r.moedas)}${r.essencias ? ` · 🌑 +${r.essencias}` : ''}`,
        ...r.baus.map((b) => `🎁 O Guardião deixou um ${nomeBau(b)}!`),
        ...(r.pocoes ? [`🧪 Bebeu ${r.pocoes} ${r.pocoes === 1 ? 'poção' : 'poções'}.`] : []),
        ...(motivo ? [motivo] : []),
        `Próximo: andar *${h.torre_andar}* · recorde ${h.torre_recorde ?? 0}`,
        `❤️ ${h.hp}/${heroi.hpMax}  ⚡ ${h.energia}/${heroi.energiaMax}`
    ].join('\n')
    await ctx.responderComBotoes(texto, r.parou === 'derrota' || r.parou === 'ferido'
        ? [{ id: `${p}curar`, texto: '🩹 Curar' }, { id: `${p}rpg torre`, texto: '🗼 Torre' }]
        : [{ id: `${p}rpg torre subir`, texto: `⬆️ Andar ${h.torre_andar}` }, { id: `${p}rpg torre subir5`, texto: '⬆️ Subir 5' }, { id: `${p}rpg torre`, texto: '🗼 Torre' }], { imagem })
    if (vitorias) {
        await ctx.progredir('batalha', vitorias)
        await comemorarNivel(ctx, h, nivelAntes)
    }
}

const ACOES = {
    ir: viajar, viajar, mapa, falar, cacar: cacarAqui, caçar: cacarAqui, cacar5: cacarCinco, missao, missão: missao, jornada, curandeira, equipamento, equip: equipamento, pocoes: pocoesAuto, poções: pocoesAuto,
    vila: (ctx, h) => { h.local = 'vila'; guardar(h); return mostrarLugar(ctx, h) },
    mural: (ctx) => mural(ctx, ctx.args[1]?.toLowerCase()),
    ranking: (ctx) => mural(ctx, ctx.args[1]?.toLowerCase()),
    arena: (ctx) => arena(ctx),
    salao, salão: salao, renascer: renascerAcao, torre,
    tutorial, pular
}

export default {
    nome: 'rpg',
    cooldown: 3, // segundos: evita tocar nos botões várias vezes seguidas
    apelidos: ['jogar', 'aventura', 'reino'],
    descricao: 'O RPG num lugar só, tudo pelos botões. Mostra onde seu herói está (caçar, missões da história, viajar pelo mapa, NPCs, jornada, ranking e arena)',
    uso: 'rpg [cacar|missao|viajar|ir lugar|mapa|falar|vila|equipamento|jornada|salao|renascer|torre|mural|arena]',
    async executar(ctx) {
        const h = carregarHeroi(ctx.usuarioId)
        if (!h) return semHeroi(ctx)
        // primeira ação do dia: sequência e prêmio
        const dia = contarDia(h)
        guardar(h)
        const aviso = dia ? `🔥 *${dia.dias}º dia seguido!* +${formatarMoedas(dia.moedas)}${dia.bau ? ` e um ${BAUS[dia.bau].emoji} *${BAUS[dia.bau].nome}*` : ''}` : ''
        const nome = ctx.args[0]?.toLowerCase()
        const acao = ACOES[nome]
        // no meio de uma luta por turnos (chefe, PvP) não dá pra caçar, viajar nem começar outra missão
        if (['cacar', 'caçar', 'cacar5', 'ir', 'viajar', 'vila', 'missao', 'missão', 'renascer', 'torre'].includes(nome) && sessaoDe(ctx.usuarioId)) return ctx.responder('⚔️ Você está numa luta! Termine ela primeiro.')
        // o passo do tutorial pode ter sido feito fora do !rpg (ex.: equipar a arma)
        if (emTutorial(h) && nome !== 'pular') { await conferirTutorial(ctx); Object.assign(h, carregarHeroi(ctx.usuarioId)) }
        if (!acao) await mostrarLugar(ctx, h, aviso)
        else {
            if (aviso) await ctx.responder(aviso)
            await acao(ctx, h)
        }
        if (emTutorial(carregarHeroi(ctx.usuarioId))) await conferirTutorial(ctx, nome)
    }
}
