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

O ffmpeg (áudio/vídeo) e o sharp (imagens) já vêm nas dependências, não precisa instalar nada no sistema. Se o ffmpeg reclamar de permissão depois de clonar o projeto em outra máquina: `chmod u+x node_modules/@ffmpeg-installer/*/ffmpeg`.

## Destaques

- **Figurinha achatada:** `!s` estica a imagem para preencher todo o quadrado 512×512 (sem bordas e sem cortar). Funciona com foto, vídeo e GIF (vira figurinha animada). `!s cortar` e `!s inteira` mudam o encaixe.
- **Menu numerado:** `!menu` lista as categorias; responda com o número ou use `!menu jogos`. Gerado automaticamente a partir dos comandos.
- **Administração:** ban, promover/rebaixar, abrir/fechar, marcar todos, avisos (3 = removido), anti-link, boas-vindas/despedida, regras e mais. Só admins usam, e o bot precisa ser admin do grupo.
- **Economia:** daily, trabalhar, minerar, pescar, loja, roubo com escudo, transferências, perfil com XP e níveis.
- **Jogos:** caça-níquel, roleta, pedra-papel-tesoura, cara ou coroa com aposta, jogo da velha, forca e quiz.

## Comandos

O prefixo é `!`. Todos os comandos abaixo aparecem no `!menu` do bot.

### 🧭 Geral (3)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!info` | `!status` `!sobre` `!botinfo` | Informações do bot: tempo ligado, comandos, usuários | — |
| `!menu [categoria]` | `!help` `!ajuda` `!comandos` | Mostra todas as categorias e comandos | — |
| `!ping` | — | Testa se o bot está vivo e mostra a velocidade | — |

### 💰 Economia (14)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!bio sua frase` | `!setbio` | Define a frase que aparece no seu perfil (até 60 caracteres) | — |
| `!comprar item [quantidade]` | `!buy` | Compra um item da loja | — |
| `!daily` | `!diario` `!diária` `!diaria` | Resgata 500 moedas grátis, uma vez por dia | — |
| `!inventario` | `!mochila` `!inv` | Mostra os itens que você tem | — |
| `!loja` | `!shop` `!mercado` | Mostra os itens à venda | — |
| `!minerar` | `!mine` `!cavar` | Minera e ganha de 150 a 400 moedas (precisa de picareta, a cada 20 min) | — |
| `!pagar @pessoa valor` | `!pay` `!transferir` `!doar` | Manda moedas pra outra pessoa do grupo | 👥 grupo |
| `!perfil` | `!profile` `!nivel` `!xp` `!eu` | Seu perfil: nível, XP, moedas e posição no ranking | — |
| `!pescar` | `!fish` `!pesca` | Pesca e ganha moedas (precisa de vara, a cada 15 min). Às vezes só vem lixo | — |
| `!rank` | `!top` `!ranking` | Os 10 mais ricos do bot | — |
| `!rankxp` | `!toplevel` `!ranknivel` | Os 10 maiores níveis do bot | — |
| `!roubar @pessoa` | `!rob` `!assaltar` | Tenta roubar moedas de alguém (45% de chance; se falhar, você paga multa). Escudo protege | 👥 grupo |
| `!saldo` | `!carteira` `!bal` `!moedas` | Mostra quantas moedas você tem e sua posição no ranking | — |
| `!trabalhar` | `!work` `!trampar` | Trabalha e ganha entre 80 e 200 moedas (a cada 30 min) | — |

### 🎮 Jogos (8)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!dado [lados]` | `!d` `!roll` | Rola um dado (padrão 6 lados, máx. 1000) | — |
| `!forca [letra|parar]` | `!hangman` | Jogo da forca em grupo: todo mundo manda letras soltas. Quem completa ganha 150 moedas | 👥 grupo |
| `!moeda [cara|coroa] [valor|tudo]` | `!caraoucoroa` `!cc` | Cara ou coroa. Dá pra apostar moedas: dobra se acertar | — |
| `!ppt pedra|papel|tesoura [aposta]` | `!pedrapapeltesoura` `!jokenpo` | Pedra, papel ou tesoura contra o bot. Aposta opcional: ganhou dobra | — |
| `!quiz` | `!pergunta` `!trivia` | Pergunta de conhecimentos gerais. Responde com A, B, C ou D em até 30s: o primeiro a acertar ganha 100 moedas | — |
| `!roleta vermelho|preto|verde|número valor` | `!roulette` | Aposta em vermelho/preto (2x), verde (14x) ou num número de 0 a 36 (36x) | — |
| `!slot valor|tudo` | `!cacaniquel` `!maquininha` | Caça-níquel: 2 iguais devolve 2x, 3 iguais paga 5x (💎 10x, 7️⃣ 20x) | — |
| `!velha @pessoa` | `!jogodavelha` `!ttt` | Jogo da velha com outra pessoa. Marca o adversário; ele aceita jogando. Use "velha parar" pra cancelar | 👥 grupo |

### 🎉 Diversão (12)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!bola8 sua pergunta?` | `!8ball` `!pergunta8` `!oraculo` | Faz uma pergunta de sim ou não pra bola 8 mágica | — |
| `!piada` | `!joke` | 😂 Piada aleatório | — |
| `!fato` | `!curiosidade` | 🧠 Você sabia? aleatório | — |
| `!conselho` | `!dica` | 💡 Conselho do dia aleatório | — |
| `!cantada` | `!paquera` | 😘 Cantada aleatório | — |
| `!abracar @pessoa` | `!abraco` `!hug` | 🤗 Interage com alguém marcado | 👥 grupo |
| `!tapa @pessoa` | `!slap` | 👋 Interage com alguém marcado | 👥 grupo |
| `!cafune @pessoa` | `!carinho` | 🥰 Interage com alguém marcado | 👥 grupo |
| `!medidor coisa [@pessoa]` | `!quantoe` `!taxa` | Mede o quanto você (ou quem marcar) tem de alguma coisa (zoeira) | — |
| `!quem é o mais atrasado?` | `!quemseria` `!who` | Escolhe quem do grupo mais combina com a frase (zoeira) | 👥 grupo |
| `!ship @pessoa1 @pessoa2` | `!casal` `!par` | Calcula a compatibilidade entre duas pessoas marcadas (o resultado é sempre o mesmo pro mesmo par) | 👥 grupo |
| `!sorteio [motivo]` | `!sortear` `!rifa` | Sorteia alguém do grupo | 👥 grupo |

### 🎧 Áudio e Vídeo (5)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!comprimir` | `!compress` `!diminuir` | Diminui o tamanho de um vídeo (480p). Responde o vídeo com !comprimir | — |
| `!efeito nome` | `!audio` `!fx` | Aplica um efeito num áudio: rapido, lento, grave, agudo, nightcore, eco, reverso, robo, volume. Responde o áudio com !efeito nome | — |
| `!tomp3` | `!mp3` `!extrairaudio` | Transforma um vídeo ou áudio em MP3. Responde o vídeo/áudio com !tomp3 | — |
| `!tovideo` | `!togif` `!tomp4` `!paravideo` | Transforma uma figurinha animada em vídeo (GIF). Responde a figurinha com !tovideo | — |
| `!tovoz` | `!toptt` `!paravoz` | Transforma um áudio/vídeo em áudio de voz (aquele de gravar, com ondinha). Responde com !tovoz | — |

### 🛠️ Utilidades (12)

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
| `!s [cortar|inteira]` | `!sticker` `!figurinha` `!fig` | Foto, vídeo ou GIF vira figurinha ACHATADA (esticada pra preencher o quadrado). Manda com a legenda !s ou responde a mídia com !s | — |
| `!senha [tamanho]` | `!password` `!gerarsenha` | Gera uma senha forte aleatória (8 a 40 caracteres). Evite usar em contas importantes pelo WhatsApp! | — |
| `!toimg` | `!paraimagem` `!foto` `!img` | Transforma uma figurinha em foto. Responde a figurinha com !toimg | — |
| `!traduzir en texto` | `!tr` `!translate` | Traduz um texto pra outro idioma (código de 2 letras: en, es, fr, pt...). Pode responder uma mensagem | — |

### 👥 Grupo (23)

| Comando | Apelidos | O que faz | Exige |
|---|---|---|---|
| `!abrir` | `!open` | Abre o grupo: todo mundo pode mandar mensagem | 👮 admin, 🤖 bot admin |
| `!add 5511999999999` | `!adicionar` | Adiciona um número ao grupo (com DDI e DDD, só números) | 👮 admin, 🤖 bot admin |
| `!admins` | `!adms` `!administradores` | Lista e chama os admins do grupo | 👥 grupo |
| `!antilink on|tudo|off` | — | Apaga links de quem não é admin e dá aviso (3 avisos = removido). "on" bloqueia convites de grupo, "tudo" bloqueia qualquer link | 👮 admin, 🤖 bot admin |
| `!apagar` | `!del` `!delete` | Apaga a mensagem que você responder, pra todo mundo | 👮 admin, 🤖 bot admin |
| `!aviso @pessoa [motivo]` | `!warn` `!advertir` | Dá um aviso a alguém. Com 3 avisos a pessoa é removida | 👮 admin |
| `!avisos [@pessoa]` | `!warns` | Mostra quantos avisos alguém tem (sem marcar, mostra os seus) | 👥 grupo |
| `!ban @pessoa` | `!remover` `!kick` `!expulsar` | Remove alguém do grupo. Marca ou responde a pessoa | 👮 admin, 🤖 bot admin |
| `!boasvindas on|off|texto` | `!welcome` `!bv` | Liga/desliga a mensagem de boas-vindas ou define o texto. Use {nome} e {grupo} | 👮 admin |
| `!desc nova descrição` | `!descricao` `!setdesc` | Muda a descrição do grupo | 👮 admin, 🤖 bot admin |
| `!despedida on|off|texto` | `!bye` `!goodbye` | Liga/desliga a mensagem de despedida ou define o texto. Use {nome} e {grupo} | 👮 admin |
| `!fechar` | `!close` `!silenciargrupo` | Fecha o grupo: só admins podem mandar mensagem | 👮 admin, 🤖 bot admin |
| `!grupo` | `!infogrupo` `!groupinfo` | Mostra informações e configurações do grupo | 👥 grupo |
| `!hidetag mensagem` | `!avisar` `!recado` | Manda um recado que notifica todo mundo, sem mostrar a lista de marcações | 👮 admin |
| `!limparavisos @pessoa` | `!resetavisos` `!perdoar` | Zera os avisos de alguém | 👮 admin |
| `!link` | `!convite` `!linkgrupo` | Mostra o link de convite do grupo | 👮 admin, 🤖 bot admin |
| `!marcar [mensagem]` | `!todos` `!everyone` `!tagall` | Marca todo mundo do grupo, com uma mensagem opcional | 👮 admin |
| `!nome novo nome` | `!setnome` `!renomear` | Muda o nome do grupo | 👮 admin, 🤖 bot admin |
| `!promover @pessoa` | `!promote` `!daradm` | Dá admin pra alguém. Marca ou responde a pessoa | 👮 admin, 🤖 bot admin |
| `!rebaixar @pessoa` | `!demote` `!tiraradm` | Tira o admin de alguém. Marca ou responde a pessoa | 👮 admin, 🤖 bot admin |
| `!regras` | `!rules` | Mostra as regras do grupo | 👥 grupo |
| `!revogar` | `!resetlink` `!novolink` | Invalida o link de convite atual e gera um novo | 👮 admin, 🤖 bot admin |
| `!setregras texto` | `!definirregras` | Define as regras do grupo (use "apagar" pra remover) | 👮 admin |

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

O `ctx` traz: `responder()`, `args`, `usuarioId`, `alvos()` (pessoas marcadas), `grupo()`, `baixar()`/`localizarMidia()` (mídia), e mais. Categorias novas: adicione em `src/config.js` e crie a pasta.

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
```

Os dados dos usuários ficam em `dados/` (fora do Git). Faça backup dessa pasta e de `auth_info_baileys/` se for mudar de máquina.

## Observações

- Identificação de usuário: o Baileys v7 usa LID (`@lid`) em vez de número. O bot junta os dois no mesmo usuário (veja `src/identidade.js`).
- Ranking de moedas e XP são **globais** (todos os grupos juntos).
- Não há download de vídeos/áudios de sites (YouTube etc.): depende de ferramentas externas e de direitos autorais.
