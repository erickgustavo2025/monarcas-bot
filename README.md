# 👑 Monarcas Bot

Bot de WhatsApp multiuso feito com [Baileys](https://baileys.wiki) (`@whiskeysockets/baileys` 7.0.0-rc14): administração de grupo, economia, jogos, figurinhas, áudio, vídeo e utilidades.

> ⚠️ O Baileys **não é oficial**. Usar um bot pode causar banimento do número. Use um **número secundário**, não faça spam nem envio em massa.

## Como rodar

Precisa de **Node 22.13 ou superior** (o banco SQLite vem embutido no Node).

```bash
npm install
npm start
```

Na primeira vez aparece um **QR code** no terminal: no celular do número do bot vá em *Configurações → Aparelhos conectados → Conectar um aparelho* e escaneie. A sessão fica salva em `auth_info_baileys/` (**é como uma chave privada: nunca envie pro GitHub** — já está no `.gitignore`). Se o bot reiniciar, ele reconecta sozinho, exceto se você deslogar o aparelho.

**IA (`!ia`):** copie `.env.example` para `.env` e coloque sua chave grátis do [Groq](https://console.groq.com/keys) em `GROQ_API_KEY`. O `.env` não vai pro Git. Sem a chave, só o `!ia` fica desligado.

O ffmpeg (áudio/vídeo) e o sharp (imagens) já vêm nas dependências, não precisa instalar nada no sistema. Se o ffmpeg reclamar de permissão depois de clonar o projeto em outra máquina: `chmod u+x node_modules/@ffmpeg-installer/*/ffmpeg`.

## Destaques

- **Figurinha achatada:** `!s` estica a imagem para preencher todo o quadrado 512×512 (sem bordas e sem cortar). Funciona com foto, vídeo e GIF (vira figurinha animada) e grava o nome do pacote/autor. `!s cortar` e `!s inteira` mudam o encaixe; `!scircle`, `!stexto`, `!meme` e `!rename` completam o kit.
- **Menu numerado:** `!menu` (ou `-menu`) lista as categorias; responda com o número ou use `!menu adm`. `!ajuda <comando>` explica qualquer comando. Tudo gerado a partir dos comandos.
- **Administração:** ban, promover/rebaixar, abrir/fechar, marcar todos, avisos (3 = removido), anti-link, anti-flood, palavras proibidas, silenciar, lista negra, x9, aprovação automática de entrada, boas-vindas/despedida, regras, bot on/off por grupo. Só admins usam, e o bot precisa ser admin do grupo.
- **Economia e banco:** daily, trabalhar, minerar, pescar, loja, roubo com escudo, transferências, banco com rendimento e investimento, perfil com XP e níveis.
- **Cassino e apostas entre jogadores:** caça-níquel, roleta, blackjack, crash, raspadinha, corrida de cavalos, `!apostar @pessoa` (cara ou coroa estilo Loritta), `!rinha` (todo mundo entra, um leva o pote), jogo da velha, forca e quiz.
- **Roubo balanceado:** chance de 20% a 60% conforme o nível, multa vai pra vítima se falhar, 1h de proteção depois de ser roubado, banco/escudo/clã protegem.
- **RPG por turnos:** 5 classes com habilidades próprias (Golpe Brutal, Bola de Fogo, Chuva de Flechas, Golpe nas Sombras, Luz Sagrada), mana, defesa, poções, crítico e atordoamento. Cada jogada tem 60s; quem demora joga no automático, e `!auto` deixa a IA lutar por você.
- **Modo história:** `!historia` com 5 capítulos (25 fases, chefe no fim de cada um), narrativa por classe, baús nos chefes e Novo Jogo+ infinito. Energia (`!energia`) controla o ritmo.
- **PvP:** `!pvp @pessoa [aposta]` por turnos, ranking Elo (`!rankpvp`), taxa de 5% nas apostas e limite de prêmios diários contra farm.
- **Clãs:** `!clan` (criar, convidar, banco do clã, expulsar, liderança); o clã sobe de nível com as vitórias dos membros e dá até +18% de moedas e XP.
- **Progressão viciante:** 3 missões diárias (`!missoes`), daily com sequência de dias, 15 conquistas (`!conquistas`), baús com acessórios comuns a lendários (`!bau`, `!equipar`), perfil completo (`!perfil`) e `!guia` pra quem está começando.
- **Casamento:** pedir em casamento, aceitar/recusar, divorciar.
- **Brincadeiras:** mais de 35 medidores (gado, lindo, mito...), 16 interações, verdade ou desafio, charadas, ship, sorteios.
- **Áudio e vídeo:** vídeo para MP3, áudio de voz, 9 efeitos de áudio, figurinha animada para vídeo, compressor.
- **Imagem:** 14 efeitos (preto e branco, sépia, pixelar...) e gerador de imagem por IA.
- **IA:** `!ia` responde perguntas (Groq, modelo gpt-oss-120b), com limite diário por pessoa; `!imagine` gera imagens.
- **Pesquisas:** CEP, DDD, CNPJ, feriados, Pokémon, Wikipédia, IP, GitHub, clima, cotação, tradutor.

## Comandos

O prefixo é `!`. Todos os comandos abaixo aparecem no `!menu` do bot.

### 🧭 geral (5)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!ajuda comando` | `!help` `!como` `!comando` | Explica um comando: o que faz, como usar e apelidos | — |
| `!guia` | `!tutorial` `!comecar` `!começar` `!rpg` | Guia rápido de como jogar: economia, herói, história, PvP, clãs e apostas | — |
| `!info` | `!status` `!sobre` `!botinfo` | Informações do bot: tempo ligado, comandos, usuários | — |
| `!menu [categoria]` | `!comandos` `!start` | Mostra as categorias e os comandos do bot | — |
| `!ping` | — | Testa se o bot está vivo e mostra a velocidade | — |

### 💰 economia (16)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!bio sua frase` | `!setbio` | Define a frase que aparece no seu perfil (até 60 caracteres) | — |
| `!comprar item [quantidade]` | `!buy` | Compra um item da loja (de 1 a 99 por vez) | — |
| `!conquistas` | `!achievements` `!trofeus` `!medalhas` | Suas conquistas e as que faltam (cada uma dá moedas) | — |
| `!daily` | `!diario` `!diária` `!diaria` | Resgata moedas grátis 1x por dia. Dias seguidos aumentam o prêmio (até 1400) e a cada 7 dias vem um Baú Raro | — |
| `!inventario` | `!mochila` `!inv` | Mostra os itens que você tem | — |
| `!loja` | `!shop` `!mercado` | Mostra os itens à venda | — |
| `!minerar` | `!mine` `!cavar` | Minera e ganha de 150 a 400 moedas (precisa de picareta, a cada 20 min) | — |
| `!missoes` | `!missões` `!missao` `!diarias` `!tarefas` | 3 missões novas por dia, cada uma dá moedas. Completou as 3: ganha um Baú Raro | — |
| `!pagar @pessoa valor` | `!pay` `!transferir` `!doar` | Manda moedas pra outra pessoa do grupo | 👥 grupo |
| `!perfil [@pessoa]` | `!profile` `!xp` `!eu` `!p` | Seu perfil completo: nível, moedas, herói, PvP, clã, casamento e conquistas. Marque alguém pra ver o perfil dele | — |
| `!pescar` | `!fish` `!pesca` | Pesca e ganha moedas (precisa de vara, a cada 15 min). Às vezes só vem lixo | — |
| `!rank` | `!top` `!ranking` | Os 10 mais ricos do bot | — |
| `!rankxp` | `!toplevel` `!ranknivel` | Os 10 maiores níveis do bot | — |
| `!roubar @pessoa` | `!rob` `!assaltar` | Tenta roubar a carteira de alguém. Chance de 20% a 60% (depende dos níveis). Falhou: paga multa pra vítima. Banco, escudo e clã protegem | 👥 grupo |
| `!saldo` | `!carteira` `!bal` `!moedas` | Mostra quantas moedas você tem e sua posição no ranking | — |
| `!trabalhar` | `!work` `!trampar` | Trabalha e ganha entre 80 e 200 moedas (a cada 30 min) | — |

### 🏦 banco (5)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!banco` | `!extrato` `!saldobanco` | Mostra sua carteira e o que está guardado no banco (o banco não pode ser roubado) | — |
| `!depositar valor|tudo` | `!dep` `!guardar` | Guarda moedas no banco, protegidas de roubo | — |
| `!investir valor|tudo` | `!invest` `!bolsa` | Investe moedas da carteira: pode render até +120% ou perder até 30%. Mínimo 100, a cada hora | — |
| `!rendimento` | `!juros` `!rendimentos` | Seu dinheiro no banco rende 2% por dia (máx. 2000 moedas). Resgate uma vez a cada 24h | — |
| `!sacar valor|tudo` | `!saque` `!retirar` | Tira moedas do banco para a carteira | — |

### 🎰 cassino (11)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!blackjack valor|tudo` | `!bj` `!21` | Blackjack contra o dealer: chegue o mais perto de 21 sem estourar. Blackjack paga 2,5x. Depois use !pedir e !parar | 👥 grupo |
| `!pedir` | `!hit` `!carta` | No blackjack: pede mais uma carta | 👥 grupo |
| `!parar` | `!stand` `!fico` | No blackjack: fica com as cartas que tem e o dealer joga | 👥 grupo |
| `!corrida cavalo(1-5) valor` | `!cavalos` `!horse` | Corrida de cavalos: escolhe o número (1 a 5) e aposta. Acertar o vencedor paga 4,5x | — |
| `!crash valor [alvo]  ex: crash 100 2.5` | `!foguete` `!aviaozinho` | Escolhe um multiplicador-alvo e aposta: se o foguete passar dele, você ganha (alvo maior = mais arriscado) | — |
| `!duelo @pessoa valor` | `!duel` `!x1` `!apostar` `!coinflip` `!cf` | Aposta moedas contra alguém no cara ou coroa (estilo Loritta). A pessoa aceita com !aceitar e o vencedor leva tudo, menos 5% de taxa | 👥 grupo |
| `!raspadinha` | `!raspa` `!scratch` | Raspadinha de 50 moedas: 3 símbolos iguais ou mais ganham prêmio (até 200) | — |
| `!rinha valor  |  rinha começar` | `!emojifight` `!arena-emoji` | Rinha de emoji (estilo Loritta): abre uma rodada valendo X; quem quiser entra com !entrar pagando o mesmo valor. Em 60s um vencedor leva o pote (taxa de 5%) | 👥 grupo |
| `!entrar` | `!participar` `!join` | Entra na rinha aberta no grupo (paga o mesmo valor de quem abriu) | 👥 grupo |
| `!roleta vermelho|preto|verde|número valor` | `!roulette` | Aposta em vermelho/preto (2x), verde ou num número de 0 a 36 (36x) | — |
| `!slot valor|tudo` | `!cacaniquel` `!maquininha` | Caça-níquel: 2 iguais paga 1,7x, 3 iguais paga 5x (💎 10x, 7️⃣ 20x) | — |

### 🎮 jogos (6)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!dado [lados]` | `!d` `!roll` | Rola um dado (padrão 6 lados, máx. 1000) | — |
| `!forca [letra|parar]` | `!hangman` | Jogo da forca em grupo: todo mundo manda letras soltas. Quem completa ganha 150 moedas | 👥 grupo |
| `!moeda [cara|coroa] [valor|tudo]` | `!caraoucoroa` `!cc` | Cara ou coroa. Dá pra apostar moedas: dobra se acertar | — |
| `!ppt pedra|papel|tesoura [aposta]` | `!pedrapapeltesoura` `!jokenpo` | Pedra, papel ou tesoura contra o bot. Aposta opcional: ganhou dobra | — |
| `!quiz` | `!pergunta` `!trivia` | Pergunta de conhecimentos gerais. Responde com A, B, C ou D em até 30s: o primeiro a acertar ganha 100 moedas | — |
| `!velha @pessoa` | `!jogodavelha` `!ttt` | Jogo da velha com outra pessoa. Marca o adversário; ele aceita jogando. Use "velha parar" pra cancelar | 👥 grupo |

### 🐉 rpg (22)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!bau [raro]` | `!abrirbau` `!baus` `!baú` `!chest` | Abre um baú da mochila (comum, raro, épico ou lendário). Sem dizer qual, abre o mais simples | — |
| `!atacar` | `!atk` `!atacar1` `!a` | ⚔️ Na luta por turnos: ataque normal | — |
| `!defender` | `!def` `!defesa` | 🛡️ Na luta por turnos: reduz o próximo dano pela metade e recupera mana | — |
| `!hab` | `!habilidade` `!skill` `!especial` | ✨ Na luta por turnos: usa a habilidade da sua classe (gasta mana) | — |
| `!pocao` | `!pot` `!poção` `!beber` | 🧪 Na luta por turnos: bebe uma poção (cura 35%) | — |
| `!auto` | `!automatico` `!modoauto` | 🤖 Liga/desliga o modo automático na luta atual: a IA joga por você | — |
| `!desistir` | `!fugir` `!render` `!gg` | 🏳️ Desiste da luta atual (conta como derrota) | — |
| `!batalhar` | `!lutar` `!cacar` `!hunt` | Luta rápida (automática) contra um monstro do seu nível. Gasta 1 de energia; ganha XP e moedas; se perder, desmaia | — |
| `!classes` | `!classe` `!rpgajuda` | Mostra as classes do RPG e como começar | — |
| `!curar` | `!heal` `!curarse` | Paga uma curandeira pra recuperar toda a vida do herói (1 moeda a cada 2 HP perdidos) | — |
| `!dungeon` | `!masmorra` `!torre` | Masmorra: 4 monstros seguidos e um chefe no fim (sem descanso!). Recompensa em dobro. Gasta 3 de energia e exige HP acima de 60% | — |
| `!energia` | `!stamina` `!en` | Mostra sua energia (máx. 15, +1 a cada 10 min). Batalha gasta 1, história 1, masmorra 3 | — |
| `!equipar item` | `!comprarrpg` `!equip` | Compra e equipa arma/armadura do ferreiro, ou equipa um acessório que você tem na mochila (o antigo volta pra mochila) | — |
| `!historia [jogar|auto]` | `!história` `!campanha` `!story` | Modo história: 5 capítulos com chefes, recompensas e Novo Jogo+. Luta por turnos ("jogar") ou automática ("auto"). Cada fase gasta 1 de energia | — |
| `!lojarpg` | `!ferreiro` `!equipamentos` | Mostra armas e armaduras à venda para o seu herói | — |
| `!pvp @pessoa [aposta]` | `!desafiar` `!batalharcom` `!x1rpg` | Desafia alguém pra um duelo de heróis por turnos (com modo auto). Aposta opcional (taxa de 5%; níveis com até 5 de diferença). Vale ranking | 👥 grupo |
| `!rankpvp` | `!toppvp` `!rankingpvp` `!arena` | Ranking de PvP (rating Elo) | — |
| `!rankingrpg` | `!toprpg` `!rankrpg` | Os 10 heróis de maior nível | — |
| `!rpgcriar classe` | `!criarguerreiro` `!criarheroi` `!rpgstart` | Cria seu herói do RPG escolhendo a classe (guerreiro, mago, arqueiro, ladino, clerigo) | — |
| `!rpgperfil` | `!perfilrpg` `!heroi` | Ficha completa do seu herói: atributos, equipamentos, habilidade, história, PvP e energia | — |
| `!treinar` | `!treino` `!train` | Treina no campo: metade do XP de uma batalha, sem risco. Gasta 1 de energia; até 10 por dia | — |
| `!usar energetico` | `!consumir` | Usa um item da mochila. Por enquanto: energético (+5 de energia). Poções se usam durante a luta (!pocao) | — |

### 🛡️ clãs (2)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!clan [criar|info|convidar|membros|depositar|sacar|expulsar|lider|sair|dissolver]` | `!cla` `!clã` `!guilda` | Clãs: crie, convide amigos, junte moedas no banco do clã e suba de nível pra ganhar bônus nas lutas | — |
| `!clans` | `!rankclans` `!topclans` `!clãs` | Ranking dos clãs por XP | — |

### 💍 casamento (5)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!casar @pessoa` | `!propor` `!noivar` | Pede alguém em casamento. A pessoa responde com !aceitar ou !recusar | 👥 grupo |
| `!aceitar` | `!sim` `!accept` | Aceita o pedido que você recebeu (casamento, duelo...) | — |
| `!recusar` | `!nao` `!recusa` `!decline` | Recusa o pedido que você recebeu | — |
| `!divorciar` | `!divorcio` `!terminar` | Termina o seu casamento | — |
| `!casamento` | `!parceiro` `!meucasamento` | Mostra com quem você é casado(a) e há quanto tempo | — |

### 🎉 brincadeiras (68)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!bola8 sua pergunta?` | `!8ball` `!pergunta8` `!oraculo` | Faz uma pergunta de sim ou não pra bola 8 mágica | — |
| `!chance de eu ficar rico` | `!probabilidade` `!sera` | Diz a chance (em %) de algo acontecer | — |
| `!piada` | `!joke` | 😂 Piada aleatório | — |
| `!fato` | `!curiosidade` | 🧠 Você sabia? aleatório | — |
| `!conselho` | `!dica` | 💡 Conselho do dia aleatório | — |
| `!cantada` | `!paquera` | 😘 Cantada aleatório | — |
| `!abracar @pessoa` | `!abraco` `!hug` | 🤗 Abracar em quem você marcar | 👥 grupo |
| `!beijar @pessoa` | `!beijo` `!kiss` | 😘 Beijar em quem você marcar | 👥 grupo |
| `!tapa @pessoa` | `!slap` | 👋 Tapa em quem você marcar | 👥 grupo |
| `!cafune @pessoa` | `!carinho` | 🥰 Cafune em quem você marcar | 👥 grupo |
| `!matar @pessoa` | `!kill` | 💀 Matar em quem você marcar | 👥 grupo |
| `!morder @pessoa` | `!bite` | 😬 Morder em quem você marcar | 👥 grupo |
| `!chutar @pessoa` | `!kick2` | 🦵 Chutar em quem você marcar | 👥 grupo |
| `!cutucar @pessoa` | `!poke` | 👉 Cutucar em quem você marcar | 👥 grupo |
| `!elogiar @pessoa` | `!elogio` | 🌟 Elogiar em quem você marcar | 👥 grupo |
| `!aplaudir @pessoa` | `!clap` | 👏 Aplaudir em quem você marcar | 👥 grupo |
| `!dancar @pessoa` | `!dance` | 💃 Dancar em quem você marcar | 👥 grupo |
| `!mimar @pessoa` | `!mimo` | 🍼 Mimar em quem você marcar | 👥 grupo |
| `!zoar @pessoa` | `!troll` | 🤡 Zoar em quem você marcar | 👥 grupo |
| `!cumprimentar @pessoa` | `!oi` `!salve` | 🤝 Cumprimentar em quem você marcar | 👥 grupo |
| `!parabenizar @pessoa` | `!parabens` | 🎂 Parabenizar em quem você marcar | 👥 grupo |
| `!consolar @pessoa` | `!consolo` | 🫂 Consolar em quem você marcar | 👥 grupo |
| `!verdade` | `!truth` `!vdd` | 🤫 Verdade aleatório(a) | — |
| `!desafio` | `!dare` | 😈 Desafio aleatório(a) | — |
| `!eununca` | `!nunca` | 🙈 Eu nunca aleatório(a) | — |
| `!travalingua` | `!trava` | 👅 Trava-língua aleatório(a) | — |
| `!charada` | `!adivinha` | 🧩 Manda uma charada. Use !resposta pra ver a resposta | — |
| `!resposta` | `!gabarito` | 🧩 Mostra a resposta da última charada | — |
| `!topgp gado` | `!rankgp` `!topmembros` | Ranking de brincadeira do grupo: quem mais tem determinada característica hoje | 👥 grupo |
| `!gado [@pessoa]` | — | 🐂 Mede o quanto você (ou quem marcar) é gado. Muda a cada dia | — |
| `!lindo [@pessoa]` | — | 😍 Mede o quanto você (ou quem marcar) é lindo(a). Muda a cada dia | — |
| `!feio [@pessoa]` | — | 🦆 Mede o quanto você (ou quem marcar) é feio(a). Muda a cada dia | — |
| `!inteligente [@pessoa]` | — | 🧠 Mede o quanto você (ou quem marcar) é inteligente. Muda a cada dia | — |
| `!burro [@pessoa]` | — | 🥔 Mede o quanto você (ou quem marcar) é burro(a). Muda a cada dia | — |
| `!sortudo [@pessoa]` | — | 🍀 Mede o quanto você (ou quem marcar) é sortudo(a). Muda a cada dia | — |
| `!azarado [@pessoa]` | — | 🐈‍⬛ Mede o quanto você (ou quem marcar) é azarado(a). Muda a cada dia | — |
| `!corno [@pessoa]` | — | 🦌 Mede o quanto você (ou quem marcar) é corno(a). Muda a cada dia | — |
| `!bebado [@pessoa]` | — | 🍺 Mede o quanto você (ou quem marcar) é bêbado(a). Muda a cada dia | — |
| `!preguicoso [@pessoa]` | — | 🦥 Mede o quanto você (ou quem marcar) é preguiçoso(a). Muda a cada dia | — |
| `!fofo [@pessoa]` | — | 🧸 Mede o quanto você (ou quem marcar) é fofo(a). Muda a cada dia | — |
| `!hacker [@pessoa]` | — | 💻 Mede o quanto você (ou quem marcar) é hacker. Muda a cada dia | — |
| `!rico [@pessoa]` | — | 🤑 Mede o quanto você (ou quem marcar) é rico(a). Muda a cada dia | — |
| `!pobre [@pessoa]` | — | 🪙 Mede o quanto você (ou quem marcar) é pobre. Muda a cada dia | — |
| `!nerd [@pessoa]` | — | 🤓 Mede o quanto você (ou quem marcar) é nerd. Muda a cada dia | — |
| `!maluco [@pessoa]` | — | 🤪 Mede o quanto você (ou quem marcar) é maluco(a). Muda a cada dia | — |
| `!famoso [@pessoa]` | — | 🌟 Mede o quanto você (ou quem marcar) é famoso(a). Muda a cada dia | — |
| `!educado [@pessoa]` | — | 🎩 Mede o quanto você (ou quem marcar) é educado(a). Muda a cada dia | — |
| `!romantico [@pessoa]` | — | 🌹 Mede o quanto você (ou quem marcar) é romântico(a). Muda a cada dia | — |
| `!ciumento [@pessoa]` | — | 😒 Mede o quanto você (ou quem marcar) é ciumento(a). Muda a cada dia | — |
| `!mentiroso [@pessoa]` | — | 🤥 Mede o quanto você (ou quem marcar) é mentiroso(a). Muda a cada dia | — |
| `!fiel [@pessoa]` | — | 🐕 Mede o quanto você (ou quem marcar) é fiel. Muda a cada dia | — |
| `!cringe [@pessoa]` | — | 😬 Mede o quanto você (ou quem marcar) é cringe. Muda a cada dia | — |
| `!estiloso [@pessoa]` | — | 😎 Mede o quanto você (ou quem marcar) é estiloso(a). Muda a cada dia | — |
| `!bravo [@pessoa]` | — | 😡 Mede o quanto você (ou quem marcar) é estressado(a). Muda a cada dia | — |
| `!carente [@pessoa]` | — | 🥺 Mede o quanto você (ou quem marcar) é carente. Muda a cada dia | — |
| `!simpatico [@pessoa]` | — | 😊 Mede o quanto você (ou quem marcar) é simpático(a). Muda a cada dia | — |
| `!valente [@pessoa]` | — | 🦁 Mede o quanto você (ou quem marcar) é valente. Muda a cada dia | — |
| `!engracado [@pessoa]` | — | 🤡 Mede o quanto você (ou quem marcar) é engraçado(a). Muda a cada dia | — |
| `!gamer [@pessoa]` | — | 🎮 Mede o quanto você (ou quem marcar) é gamer. Muda a cada dia | — |
| `!pegador [@pessoa]` | — | 😏 Mede o quanto você (ou quem marcar) é pegador(a). Muda a cada dia | — |
| `!fitness [@pessoa]` | — | 💪 Mede o quanto você (ou quem marcar) é fitness. Muda a cada dia | — |
| `!dorminhoco [@pessoa]` | — | 😴 Mede o quanto você (ou quem marcar) é dorminhoco(a). Muda a cada dia | — |
| `!fofoqueiro [@pessoa]` | — | 🗣️ Mede o quanto você (ou quem marcar) é fofoqueiro(a). Muda a cada dia | — |
| `!mito [@pessoa]` | — | 🏆 Mede o quanto você (ou quem marcar) é mito. Muda a cada dia | — |
| `!atrasado [@pessoa]` | — | ⏰ Mede o quanto você (ou quem marcar) é atrasado(a). Muda a cada dia | — |
| `!quem é o mais atrasado?` | `!quemseria` `!who` | Escolhe quem do grupo mais combina com a frase (zoeira) | 👥 grupo |
| `!ship @pessoa1 @pessoa2` | `!par` `!shipar` | Calcula a compatibilidade entre duas pessoas marcadas (o resultado é sempre o mesmo pro mesmo par) | 👥 grupo |
| `!sorteio [motivo]` | `!sortear` `!rifa` | Sorteia alguém do grupo | 👥 grupo |

### 🖼️ figurinhas (6)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!qc texto  |  (respondendo) qc` | `!quote` `!balao` `!citacao` | Cria uma figurinha de balão de conversa (foto, nome e texto). Use com um texto ou respondendo uma mensagem de alguém | — |
| `!rename pacote | autor` | `!pacote` `!take` `!swm` | Troca o nome do pacote e do autor de uma figurinha. Responde a figurinha com !rename pacote / autor | — |
| `!s [cortar|inteira]` | `!sticker` `!figurinha` `!fig` | Foto, vídeo ou GIF vira figurinha ACHATADA (esticada pra preencher o quadrado). Manda com a legenda !s ou responde a mídia com !s | — |
| `!scircle` | `!redonda` `!circulo` `!sredonda` | Transforma uma foto em figurinha REDONDA. Manda com a legenda !scircle ou responde uma foto | — |
| `!stexto seu texto` | `!ttp` `!figtexto` `!attp` | Cria uma figurinha só com texto (letras brancas com contorno preto) | — |
| `!toimg` | `!paraimagem` `!foto` `!img` | Transforma uma figurinha em foto. Responde a figurinha com !toimg | — |

### 🎨 imagem (15)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!pb` | `!pretoebranco` `!cinza` | ⚫ Preto e branco. Manda a foto com a legenda !pb ou responde uma foto/figurinha | — |
| `!sepia` | `!antigo` | 🟤 Foto antiga (sépia). Manda a foto com a legenda !sepia ou responde uma foto/figurinha | — |
| `!blur` | `!desfocar` | 🌫️ Desfoca a imagem. Manda a foto com a legenda !blur ou responde uma foto/figurinha | — |
| `!inverter` | `!negativo` | 🔁 Inverte as cores (negativo). Manda a foto com a legenda !inverter ou responde uma foto/figurinha | — |
| `!espelhar` | `!flop` | 🪞 Espelha na horizontal. Manda a foto com a legenda !espelhar ou responde uma foto/figurinha | — |
| `!virar` | `!flip` | 🙃 Vira de cabeça pra baixo. Manda a foto com a legenda !virar ou responde uma foto/figurinha | — |
| `!girar` | `!rotacionar` | 🔄 Gira 90 graus. Manda a foto com a legenda !girar ou responde uma foto/figurinha | — |
| `!contraste` | `!contrast` | 🌗 Aumenta o contraste. Manda a foto com a legenda !contraste ou responde uma foto/figurinha | — |
| `!brilho` | `!clarear` | ☀️ Deixa mais claro. Manda a foto com a legenda !brilho ou responde uma foto/figurinha | — |
| `!escurecer` | `!dark` | 🌑 Deixa mais escuro. Manda a foto com a legenda !escurecer ou responde uma foto/figurinha | — |
| `!saturar` | `!cores` | 🌈 Cores bem vivas. Manda a foto com a legenda !saturar ou responde uma foto/figurinha | — |
| `!nitidez` | `!sharp` | 🔍 Aumenta a nitidez. Manda a foto com a legenda !nitidez ou responde uma foto/figurinha | — |
| `!borda` | `!moldura` | 🖼️ Adiciona moldura branca. Manda a foto com a legenda !borda ou responde uma foto/figurinha | — |
| `!pixelar` | `!pixel` | 🟦 Pixeliza a imagem. Manda a foto com a legenda !pixelar ou responde uma foto/figurinha | — |
| `!meme texto de cima | texto de baixo` | `!memegen` `!legenda` | Cria um meme: texto em cima e embaixo da foto. Manda a foto com a legenda !meme topo / baixo | — |

### 🎧 áudio e vídeo (5)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!comprimir` | `!compress` `!diminuir` | Diminui o tamanho de um vídeo (480p). Responde o vídeo com !comprimir | — |
| `!efeito nome` | `!audio` `!fx` | Aplica um efeito num áudio: rapido, lento, grave, agudo, nightcore, eco, reverso, robo, volume. Responde o áudio com !efeito nome | — |
| `!tomp3` | `!mp3` `!extrairaudio` | Transforma um vídeo ou áudio em MP3. Responde o vídeo/áudio com !tomp3 | — |
| `!tovideo` | `!togif` `!tomp4` `!paravideo` | Transforma uma figurinha animada em vídeo (GIF). Responde a figurinha com !tovideo | — |
| `!tovoz` | `!toptt` `!paravoz` | Transforma um áudio/vídeo em áudio de voz (aquele de gravar, com ondinha). Responde com !tovoz | — |

### 🔎 pesquisas (9)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!cep 01001000` | `!consultacep` `!endereco` | Consulta um CEP e mostra o endereço | — |
| `!cnpj 00000000000191` | `!empresa` `!consultacnpj` | Consulta dados públicos de uma empresa pelo CNPJ | — |
| `!ddd 11` | `!consultaddd` | Mostra o estado e algumas cidades de um DDD | — |
| `!feriados` | `!feriado` `!proximoferiado` | Mostra os próximos feriados nacionais | — |
| `!github usuario` | `!gh` `!perfilgithub` | Mostra o perfil público de alguém no GitHub | — |
| `!ip 8.8.8.8` | `!consultaip` `!whois` | Mostra país, cidade e provedor de um endereço IP | — |
| `!pokemon pikachu` | `!pokedex` `!pkm` | Mostra a ficha de um Pokémon (nome ou número). Sem nome, sorteia um | — |
| `!signo 25/12` | `!zodiaco` | Descobre o signo a partir da data de nascimento (dia/mês) | — |
| `!wiki santos dumont` | `!wikipedia` `!quemfoi` `!oqueé` | Resumo de um assunto na Wikipédia em português | — |

### 🤖 ia (2)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!ia sua pergunta` | `!ai` `!gpt` `!pergunta-ia` `!chatia` | Pergunta qualquer coisa pra inteligência artificial (Groq). Dá pra responder uma mensagem pra ela usar de contexto. Limite de 40 por dia por pessoa | — |
| `!imagine um gato astronauta` | `!imagem-ia` `!gerarimagem` `!ia-img` | Gera uma imagem por inteligência artificial a partir de um texto (pode demorar até 40s). Em inglês costuma sair melhor | — |

### 🛠️ utilidades (22)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!calc 2+2*5` | `!calcular` `!conta` `!math` | Calculadora: + - * / % ^ ( ), pi, e, sqrt(), abs(), round()... | — |
| `!clima cidade` | `!tempo` `!previsao` `!weather` | Clima atual de uma cidade | — |
| `!cotacao [moeda]` | `!cotação` `!dolar` `!moedas-hoje` | Cotação em reais: dólar, euro e bitcoin (ou escolha: libra, ethereum...) | — |
| `!escolher pizza, hambúrguer, sushi` | `!decida` `!ou` `!sorte` | Escolhe uma opção pra você (separe por vírgula ou "ou") | — |
| `!hora` | `!data` `!horas` `!agora` | Data e hora atuais (horário de Brasília) | — |
| `!lembrar 30m tomar água` | `!lembrete` `!remind` `!avisame` | Te avisa daqui um tempo (s, m, h, d; ex: 30m, 2h, 1h30m). O aviso chega mesmo se o bot reiniciar | — |
| `!lembretes` | `!meuslembretes` | Lista seus lembretes ativos (use "lembretes limpar" pra apagar todos) | — |
| `!qr texto` | `!qrcode` | Gera um QR code a partir de um texto ou link | — |
| `!senha [tamanho]` | `!password` `!gerarsenha` | Gera uma senha forte aleatória (8 a 40 caracteres). Evite usar em contas importantes pelo WhatsApp! | — |
| `!maiusculo texto` | `!upper` `!caixaalta` | 🔠 Deixa o texto EM MAIÚSCULAS. Também funciona respondendo uma mensagem | — |
| `!minusculo TEXTO` | `!lower` `!caixabaixa` | 🔡 Deixa o texto em minúsculas. Também funciona respondendo uma mensagem | — |
| `!invertertexto amor` | `!inverttxt` `!textoreverso` | 🔁 Escreve o texto de trás pra frente. Também funciona respondendo uma mensagem | — |
| `!espacado olá` | `!spaced` | 🔤 Espaça as letras do texto. Também funciona respondendo uma mensagem | — |
| `!leet elite` | `!1337` | 👾 Transforma o texto em linguagem hacker (1337). Também funciona respondendo uma mensagem | — |
| `!contar seu texto aqui` | `!count` `!tamanho` | 🔢 Conta caracteres, palavras e linhas de um texto. Também funciona respondendo uma mensagem | — |
| `!base64 texto  |  base64 dec dGV4dG8=` | `!b64` | 🔐 Codifica ou decodifica Base64. Use "dec" pra decodificar | — |
| `!binario texto  |  binario dec 01101111 01101001` | `!bin` `!binary` | 💾 Converte texto em binário. Use "dec" pra voltar | — |
| `!morse sos` | — | 📡 Texto para código Morse e de volta (detecta sozinho) | — |
| `!hash sha256 texto` | `!sha` `!md5` | 🧬 Calcula o hash de um texto (sha256, sha1 ou md5). Sem algoritmo, usa sha256 | — |
| `!numero 1 10` | `!rand` `!aleatorio` `!sorteionumero` | 🎲 Sorteia um número entre dois valores (padrão 1 a 100) | — |
| `!idade 25/12/1990` | `!age` `!aniversario` | 🎂 Calcula a idade e quanto falta pro próximo aniversário (dia/mês/ano) | — |
| `!traduzir en texto` | `!tr` `!translate` | Traduz um texto pra outro idioma (código de 2 letras: en, es, fr, pt...). Pode responder uma mensagem | — |

### ⚙️ adm (37)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!abrir` | `!open` | Abre o grupo: todo mundo pode mandar mensagem | 👮 admin, 🤖 bot admin |
| `!add 5511999999999` | `!adicionar` | Adiciona um número ao grupo (com DDI e DDD, só números) | 👮 admin, 🤖 bot admin |
| `!admins` | `!adms` `!administradores` | Lista e chama os admins do grupo | 👥 grupo |
| `!antiflood on|off` | `!antispam` | Apaga mensagens de quem manda mais de 6 em 8 segundos (não vale pra admins). Reincidência dá aviso | 👮 admin, 🤖 bot admin |
| `!antilink on|tudo|off` | — | Apaga links de quem não é admin e dá aviso (3 avisos = removido). "on" bloqueia convites de grupo, "tudo" bloqueia qualquer link | 👮 admin, 🤖 bot admin |
| `!apagar` | `!del` `!delete` | Apaga a mensagem que você responder, pra todo mundo | 👮 admin, 🤖 bot admin |
| `!autoaprovacao on|off` | `!aprovarauto` `!autoaprovar` | Aprova automaticamente quem pedir pra entrar no grupo (funciona se o grupo exige aprovação de admin) | 👮 admin, 🤖 bot admin |
| `!aviso @pessoa [motivo]` | `!warn` `!advertir` | Dá um aviso a alguém. Com 3 avisos a pessoa é removida | 👮 admin |
| `!avisos [@pessoa]` | `!warns` | Mostra quantos avisos alguém tem (sem marcar, mostra os seus) | 👥 grupo |
| `!ban @pessoa` | `!remover` `!kick` `!expulsar` | Remove alguém do grupo. Marca ou responde a pessoa | 👮 admin, 🤖 bot admin |
| `!boasvindas on|off|texto` | `!welcome` `!bv` | Liga/desliga a mensagem de boas-vindas ou define o texto. Use {nome} e {grupo} | 👮 admin |
| `!bot on|off` | `!botonoff` `!ativarbot` | Liga ou desliga o bot neste grupo (desligado, ele ignora todos os comandos). Só admins | 👮 admin |
| `!desc nova descrição` | `!descricao` `!setdesc` | Muda a descrição do grupo | 👮 admin, 🤖 bot admin |
| `!despedida on|off|texto` | `!bye` `!goodbye` | Liga/desliga a mensagem de despedida ou define o texto. Use {nome} e {grupo} | 👮 admin |
| `!fechar` | `!close` `!silenciargrupo` | Fecha o grupo: só admins podem mandar mensagem | 👮 admin, 🤖 bot admin |
| `!grupo` | `!infogrupo` `!groupinfo` | Mostra informações e configurações do grupo | 👥 grupo |
| `!hidetag mensagem` | `!avisar` `!recado` | Manda um recado que notifica todo mundo, sem mostrar a lista de marcações | 👮 admin |
| `!limparavisos @pessoa` | `!resetavisos` `!perdoar` | Zera os avisos de alguém | 👮 admin |
| `!link` | `!convite` `!linkgrupo` | Mostra o link de convite do grupo | 👮 admin, 🤖 bot admin |
| `!listanegra add 5511999999999` | `!blacklist` `!bloqueados` | Lista negra do grupo: números que são removidos automaticamente se tentarem entrar. Use add, rem ou lista | 👮 admin |
| `!marcar [mensagem]` | `!todos` `!everyone` `!tagall` | Marca todo mundo do grupo, com uma mensagem opcional | 👮 admin |
| `!nome novo nome` | `!setnome` `!renomear` | Muda o nome do grupo | 👮 admin, 🤖 bot admin |
| `!proibir palavra` | `!banirpalavra` `!addpalavra` | Proíbe uma palavra no grupo: quem usar tem a mensagem apagada e leva aviso (3 = removido) | 👮 admin, 🤖 bot admin |
| `!liberar palavra` | `!tirarpalavra` `!rmpalavra` | Libera uma palavra que estava proibida | 👮 admin |
| `!proibidas` | `!palavrasproibidas` | Lista as palavras proibidas do grupo | 👮 admin |
| `!promover @pessoa` | `!promote` `!daradm` | Dá admin pra alguém. Marca ou responde a pessoa | 👮 admin, 🤖 bot admin |
| `!rebaixar @pessoa` | `!demote` `!tiraradm` | Tira o admin de alguém. Marca ou responde a pessoa | 👮 admin, 🤖 bot admin |
| `!regras` | `!rules` | Mostra as regras do grupo | 👥 grupo |
| `!revogar` | `!resetlink` `!novolink` | Invalida o link de convite atual e gera um novo | 👮 admin, 🤖 bot admin |
| `!rvo (respondendo a mídia)` | `!revelar` `!viewonce` `!vu` | Revela uma mídia de visualização única: responde a mensagem com !rvo e o bot reenvia como mídia normal. Só admins (uso de moderação) | 👮 admin |
| `!setregras texto` | `!definirregras` | Define as regras do grupo (use "apagar" pra remover) | 👮 admin |
| `!sider [dias] [confirmar]` | `!inativos` `!fantasmas` `!sumidos` | Lista quem não manda mensagem há X dias (padrão 7). Com "confirmar" no fim, remove os inativos (só vale depois do bot observar o grupo por X dias) | 👮 admin |
| `!ativos` | `!topativos` `!rankmsgs` | Os 10 membros que mais falaram no grupo desde que o bot começou a observar | 👥 grupo |
| `!silenciar @pessoa` | `!mute` `!calar` | Silencia alguém: o bot apaga todas as mensagens da pessoa até você usar !desilenciar | 👮 admin, 🤖 bot admin |
| `!desilenciar @pessoa` | `!unmute` `!falar` | Tira o silêncio de alguém | 👮 admin |
| `!silenciados` | — | Mostra quantas pessoas estão silenciadas no grupo | 👮 admin |
| `!x9 on|off` | `!dedoduro` `!avisaradm` | Avisa no grupo quando alguém é promovido, rebaixado, adicionado ou removido (e por quem) | 👮 admin |

## Como adicionar um comando

Crie um arquivo em `src/comandos/<categoria>/nome.js` — ele é carregado sozinho e entra no `!menu`:

```js
export default {
    nome: 'oi',
    apelidos: ['ola'],
    descricao: 'Cumprimenta a pessoa',
    cooldown: 5,        // segundos de espera por usuário (opcional)
    // soGrupo: true,   // só em grupo
    // soAdmin: true,   // só admins do grupo
    // botAdmin: true,  // o bot precisa ser admin
    async executar(ctx) {
        await ctx.responder(`Oi, ${ctx.nome}!`)
    }
}
```

O `ctx` traz: `responder()`, `recusar()` (responde que não deu e não gasta o `cooldown`), `args`, `usuarioId`, `alvos()` (pessoas marcadas), `grupo()`, `baixar()`/`localizarMidia()` (mídia), e mais. Categorias novas: adicione em `src/config.js` e crie a pasta.

## Estrutura

```
index.js              conexão com o WhatsApp (QR, reconexão)
src/tratador.js       lê mensagens, checa permissões, cooldown, anti-link, XP
src/carregador.js     carrega os comandos de src/comandos/
src/banco.js          SQLite (dados/monarcas.sqlite): economia, avisos, configs, lembretes
src/grupo.js          admins, menções e metadados de grupo (trata LID/número)
src/ffmpeg.js         conversões de áudio/vídeo
src/figurinha.js      conversão de imagens para figurinha
src/comandos/         um arquivo por comando, uma pasta por categoria
test/                 testes num grupo de mentira, sem parear número
```

Pra testar: `npm test`. Não usa WhatsApp, internet nem o banco de verdade, e o GitHub roda sozinho a cada envio.

Os dados dos usuários ficam em `dados/` (fora do Git). Faça backup dessa pasta e de `auth_info_baileys/` se for mudar de máquina.

## Observações

- O prefixo aceito é `!` ou `-` (mude em `src/config.js`).
- Identificação de usuário: o Baileys v7 usa LID (`@lid`) em vez de número. O bot junta os dois no mesmo usuário (veja `src/identidade.js`).
- Moedas são virtuais, sem depósito, saque ou valor real. Partidas pendentes de blackjack, rinha e PvP são canceladas e estornadas uma única vez no reinício; falha de aviso não duplica o saldo.
- Lembretes e enquetes usam uma fila isolada: falhas de um item não bloqueiam os demais; enquetes encerradas não aceitam novos votos.
- Ranking de moedas e XP são **globais** (todos os grupos juntos). Moedas no banco não podem ser roubadas.
- Alguns comandos dependem de sites gratuitos (clima, cotação, tradutor, pesquisas, imagem por IA) e podem falhar se o site estiver fora do ar. Eles avisam e não derrubam o bot.
- **Não incluído de propósito:** download de vídeos/áudios de sites (depende de ferramentas externas e de direitos autorais), conteúdo +18, busca de países (a API passou a exigir cadastro com chave), Uno e dominó.
