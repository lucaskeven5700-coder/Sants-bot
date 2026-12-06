# Sants Bot 👻

Bot de WhatsApp completo, feito do zero com [Baileys](https://github.com/Whiskeysockets/Baileys) (biblioteca oficial, multi-device).

Inspiração (conceitos, não cópia de código):

- **NazunaBot:** sistema de waifu / anime — `!roll`, `!claim`, `!perfil`, raridades.
- **Hutao Bot:** bot brasileiro multi-funções, tema Hu Tao / Genshin — menu completo e bonito com emojis, figurinha, jogos de grupo e moderação.

> **Nome do bot:** Sants Bot — feito para o Lucas.
>
> **Personalidade:** a Sants é uma bot feminina, divertida, esperta e carinhosa, com um toque de fantasminha 👻 e lanterna. Com a IA ligada, ela conversa com personalidade própria em vez de responder de forma genérica.

## Comandos

Prefixo: `!`

O `!menu` é o índice: `!menuadm` (admin do grupo), `!brincadeiras` (jogos, rankings e medidores), `!menudono` (dono do bot), `!menualuguel`, `!menudownload`, `!menurpg` (economia e relacionamento) e `!menuutilidades`. Cada submenu lista os comandos com a descrição.

### 🌸 Waifu / Anime (estilo Nazuna)

| Comando | O que faz |
| --- | --- |
| `!roll` | Sorteia uma waifu aleatória na conversa (cooldown: 30s por pessoa) |
| `!waifu` | Mesmo que `!roll` |
| `!claim` | Reivindica a waifu do último roll da conversa |
| `!perfil` | Mostra as waifus que você já reivindicou |
| `!waifus` | Lista todas as waifus do bot, por raridade |
| `!ranking` | Quem tem mais waifus (top 10) |

Raridades (com peso no sorteio): ⚪ Comum 50%, 🔵 Rara 30%, 🟣 Épica 15%, 🟡 Lendária 5%.

São 20 waifus locais, incluindo Hatsune Miku, Rem, Zero Two, Nezuko, Anya, Megumin e a própria **Hu Tao** (Lendária, de Genshin Impact). A coleção de cada pessoa fica salva em `waifus.json` e sobrevive a reinícios do bot (o arquivo não vai para o GitHub).

Exemplo:

```
!roll
→ 🎲 Você rolou uma waifu! Hatsune Miku — Vocaloid (Lendária)
!claim
→ 🎉 Você reivindicou Hatsune Miku!
!perfil
→ 👤 Perfil ... 📦 Coleção (1): Hatsune Miku
```

### 🎲 Jogos e diversão

| Comando | O que faz |
| --- | --- |
| `!dado [lados]` | Rola um dado (padrão: 6 lados, ex.: `!dado 20`) |
| `!ppt <pedra\|papel\|tesoura>` | Pedra, papel e tesoura contra o bot (ex.: `!ppt pedra`) |
| `!quiz` | Pergunta de anime — responda com `!quiz <a\|b\|c\|d>` |

### 🖼️ Figurinha e grupo

| Comando | O que faz |
| --- | --- |
| `!figurinha` | Responda uma imagem ou um vídeo (até 10 segundos) para virar figurinha (vídeo vira figurinha animada) |
| `!figsom` | Responda um vídeo (até 10 segundos) para virar figurinha animada **com o som do vídeo** (recurso novo do WhatsApp; pode não funcionar em aparelhos sem a atualização) |
| `!sticker` | Mesmo que `!figurinha` |
| `!todos [mensagem]` | Marca todo mundo do grupo (só admins) |
| `!tagall` | Mesmo que `!todos` |
| `!regras` | Mostra as regras do grupo |

### 🛡️ Moderação (só admins do grupo)

| Comando | O que faz |
| --- | --- |
| `!kick @pessoa` | Remove a pessoa do grupo (ou responda a mensagem dela com `!kick`) |
| `!ban @pessoa` | Mesmo que `!kick`, e manda a figurinha de banido |
| Responder com a fig BANIDO! | Bane quem você marcou com a figurinha |
| `!promover @pessoa` | Vira admin do grupo (ou responda a mensagem dela com `!promover`); apelido: `!seradm` |
| `!rebaixar @pessoa` | Tira a administração de alguém (vira membro comum); apelido: `!sermembro` |
| `!fechargp` / `fechar gp` | Fecha o grupo — só admins podem mandar mensagem |
| `!abrirgp` / `abrir gp` | Abre o grupo de novo — todo mundo pode falar |
| `!grupo f` / `!grupo a` | Fecha / abre o grupo |
| `!tempo-pg fechar HH:MM` | Programa fechar o grupo no horário (todos os dias) |
| `!tempo-pg abrir HH:MM` | Programa abrir o grupo no horário |
| `!mute @pessoa` / `!unmute @pessoa` | Silencia (apaga as mensagens) / dessilencia |
| `!blacklist @pessoa` | Mensagens apagadas; quem entra é expulso |
| `!adverter @pessoa` | Advertência (3 = ban) |
| `!marcar @pessoa` | Marca um membro específico |
| `!todos` / `!tagall` / `!totag` | Marca todo mundo do grupo |
| `!linkgp` | Gera o link de convite do grupo |
| `!inativos [n]` | Lista quem falou menos de n vezes (sem n: nunca falou) |
| `!addsticker` | Salva a figurinha respondida na pasta `stickers/` |
| `!regras` | Mostra as regras do grupo |

O bot também precisa ser admin do grupo para `!kick` e `!promover` funcionarem. Se ele não for admin, ele avisa.

### 🔍 Proteções do grupo (só admins, liga/desliga com `on`/`off`)

| Comando | O que faz |
| --- | --- |
| `!antilink on/off` | Apaga mensagem com link |
| `!antidelete on/off` | Mostra mensagem apagada no grupo |
| `!antispam on/off` | Segura flood de mensagens |
| `!antitrava on/off` | Apaga texto gigante/trava |
| `!autoresposta add gatilho \| resposta` | Resposta automática do grupo (admins) |
| `!setwelcome <texto>` / `!setdespedida <texto>` | Boas-vindas/despedida personalizada (use `@user`) |
| `!enquete pergunta \| opção 1 \| opção 2` | Cria enquete |
| `!lembrete <minutos> <texto>` | Lembrete na conversa |
| `!antipay on/off` | Bane quem mandar mensagem de pagamento (Pix) |
| `!antifantasma on/off` | Bane quem mandar mensagem invisível (só caracteres invisíveis) |
| `!xingamentos on/off` | Apaga mensagem com palavrão |
| `!views on/off` | Anti view-once: revela foto/vídeo de visualização única |
| `!welcome on/off` | Boas-vindas quando alguém entra no grupo |
| `!despedida on/off` | Despedida quando alguém sai do grupo (só quando sai por conta própria; expulsão já tem a mensagem do kick) |
| `!autofigu on/off` | Converte imagem enviada em figurinha sozinho |
| `!brincadeiras on/off` | Liga/desliga os jogos e brincadeiras no grupo |
| `!cooldown <segundos>` | Intervalo entre comandos por pessoa (0 = sem limite) |
| `!d` | Mostra as proteções ativas neste grupo |

### 🎲 Brincadeiras (`!brincadeiras`)

Medidores (`!gay`, `!feio`, `!lindo`, `!rico`... — mais de 100), ações com membros (`!tapa @pessoa`, `!beijo @pessoa`, `!abracar @pessoa`... — mandam um GIF de anime junto), rankings Top 5 (`!rankgay`, `!rankcorno`, `!rankrico`...), `!jokenpo` + `!rankjkp`, `!roleta`, `!moeda`, `!piada`, `!ship @a @b`, `!dado` e `!quiz`. Dá para desligar tudo no grupo com `!brincadeiras off`.

### ⚙️ Geral

| Comando | O que faz |
| --- | --- |
| `!menu` | Mostra o menu completo, com todas as seções |
| `!ajuda` | Mesmo que `!menu` |
| `!ping` | Responde `pong` + tempo online do bot |
| `!ia <pergunta>` | Conversa com a IA no papel da Sants (apelidos: `!sants`, `!perguntar`) |
| `!ia status` | Mostra se a IA está ligada |
| `!ia on/off` | Liga/desliga a conversa com IA no grupo (só admins) |
| `!menudownload` | Menu de baixar TikTok, Instagram e YouTube |
| `!tiktok <link>` / `!insta <link>` / `!yt <link>` | Baixa o vídeo do link público |
| `!download <link>` | Baixa vídeo de TikTok, Instagram ou YouTube |

### 👻 Conversa com IA e personalidade da Sants

Com uma chave de IA configurada, a Sants conversa de verdade, com a personalidade dela: bot feminina, divertida, chama o dono de mestre de vez em quando, reconhece a subdona e lembra das últimas mensagens de cada pessoa naquela conversa.

- **No privado:** ela responde a conversa normalmente.
- **No grupo:** ela só responde quando é marcada, quando respondem uma mensagem dela, quando chamam pelo nome (“Sants, ...”) ou com `!ia <pergunta>` — assim não vira spam.
- **Comandos têm prioridade:** texto de comando não vai para a IA.
- Um admin pode desligar em um grupo com `!ia off` e religar com `!ia on`.
- O histórico recente fica só na memória do bot e some ao reiniciar.

Para ligar, crie uma chave gratuita no Google AI Studio (Gemini) ou na Groq e guarde **só no aparelho**, em um arquivo `.env` na pasta do bot:

```bash
echo 'GEMINI_API_KEY=SUA_CHAVE_AQUI' > .env
npm start
```

ou, usando a Groq:

```bash
echo 'GROQ_API_KEY=SUA_CHAVE_AQUI' > .env
npm start
```

Nunca coloque a chave no GitHub, em grupo ou em print. O arquivo `.env` já está no `.gitignore`. Sem chave, o bot continua funcionando normalmente; só a conversa com IA fica desligada.

Atenção à privacidade: as mensagens que chamam a IA são enviadas ao provedor escolhido (Google/Gemini ou Groq) para gerar a resposta. Não use a conversa para mandar senha, documento ou dado sensível.

### 👑 Dono do bot

| Comando | O que faz |
| --- | --- |
| `!dono` | Mostra o dono e as subdonas do bot |
| `!setdono @pessoa` | Muda o dono do bot (só o dono atual) |
| `!adddono @pessoa` | Registra outro número seu como dono (só o dono) — os dois valem como dono |
| `!deldono @pessoa` | Remove um número extra de dono (só o dono; o principal só muda com `!setdono`) |
| `!addsubdono @pessoa` | Adiciona uma subdona (só o dono) |
| `!delsubdono @pessoa` | Remove uma subdona (só o dono) |
| `!subdonos` | Lista as subdonas |
| `!setprefix <símbolo>` | Muda o prefixo do bot (dono e subdonas) |
| `!setfigban` | Troca a figurinha de banir: responda uma figurinha com ele (dono e subdonas) |
| `!delfigban` | Remove a figurinha personalizada e volta a fig BANIDO! original (dono e subdonas) |
| `!mododono on/off` | No grupo, só o dono usa os comandos (só o dono) |
| `!menualuguel` | Menu completo do aluguel por dias |
| `!aluguelmodo on/off` | Liga/desliga a exigência de aluguel nos grupos (só o dono) |
| `!alugar <dias>` | Ativa o aluguel do grupo por dias (só o dono; no privado, `!alugar <dias> <id do grupo>`) |
| `!renovar <dias>` | Soma dias ao aluguel que ainda resta (só o dono) |
| `!aluguel` | Mostra status, tempo restante e vencimento do aluguel do grupo |
| `!cancelaraluguel` | Cancela o aluguel do grupo (só o dono) |
| `!grupolivre` | Deixa o grupo vitalício, sem vencimento (só o dono) |
| `!listaaluguel` | Lista os grupos alugados com nome, tempo restante e vencimento (só o dono; a lista também aparece no `!menualuguel` do dono) |
| `!bangp` | Bane o grupo de usar o bot (só o dono) |
| `!desbangp <id do grupo>` | Desbane o grupo — rode no privado com o bot (só o dono) |
| `!listabangp` | Lista os grupos banidos (só o dono) |
| `!bc <mensagem>` | Transmite a mensagem para todos os grupos do bot (dono e subdonas) |
| `!backup` | Envia o resumo + o arquivo `config.json` (só o dono) |
| `!reiniciar` / `!restart` | Reinicia o bot (dono e subdonas) — depois rode `npm start` de novo no Termux |

O dono, as subdonas e o prefixo ficam salvos no arquivo `config.json`, criado na pasta do bot — ele **não** vai para o GitHub. Para já começar com o dono certo, rode o bot assim no Termux:

```
DONO_BOT=5511999999999 npm start
```

(trocando pelo seu número, só dígitos com DDI + DDD). Sem isso, a primeira pessoa a mandar `!setdono` no **privado** com o bot vira dono — por isso faça isso rápido assim que ligar o bot, e nunca no grupo.

### 🏠 Aluguel manual por dias

Para alugar a Sants para outros grupos, o pagamento é manual (você recebe fora do bot) e o dono ativa os dias:

1. Nos seus grupos, use `!grupolivre` para eles nunca vencerem.
2. Ligue a exigência com `!aluguelmodo on`.
3. No grupo do cliente, use `!alugar 30` (ou no privado: `!alugar 30 <id do grupo>`).
4. Para renovar somando ao tempo restante, use `!renovar 30`.

Com o modo ligado, grupo sem aluguel ativo ou vencido não usa comandos, IA nem proteções; só `!aluguel` e `!dono` continuam liberados para a pessoa saber o status e falar com o dono. O dono e as subdonas sempre passam. A Sants avisa 3 dias antes de vencer e quando vence. O modo começa desligado para não travar grupos antigos de surpresa.

### ⚡ Sem prefixo (só digitar, sem `!`)

| Comando | O que faz |
| --- | --- |
| `D` | Apaga a mensagem respondida (o bot precisa ser admin para apagar mensagem de outra pessoa) |
| `S` | Faz figurinha — responda uma imagem com `S` |
| `take <nome> \| <autor>` | Renomeia a figurinha respondida (ex.: `take Meu Pack \| Eu`) |
| `ban @pessoa` | Expulsa a pessoa do grupo, igual ao `!kick` (só admins) |
| `play <música>` | Baixa o áudio do YouTube (precisa de `yt-dlp`, veja abaixo) |
| `fechar gp` / `abrir gp` | Fecha e abre o grupo (só admins) |

### 🎵 Música

| Comando | O que faz |
| --- | --- |
| `!play <música ou link>` / `play <música ou link>` | Baixa o áudio do YouTube e manda no chat |

O play usa o `yt-dlp` (externo) e o `ffmpeg` para converter para mp3. Para ativar no Termux:

```
pip install yt-dlp
```

Sem o `yt-dlp`, o bot avisa como instalar em vez de fingir que baixou.

## Download de vídeo (TikTok / Instagram / YouTube)

Abra com `!menudownload`. Comandos: `!tiktok <link>`, `!insta <link>`, `!yt <link>` e `!download <link>` (qualquer um dos três). Usa o `yt-dlp` externo — instale no Termux com `pip install yt-dlp`.

Limites para caber no WhatsApp e não travar o celular: vídeo de até 10 minutos, até 720p e 45 MB, um download por conversa de cada vez. Só link público; Instagram privado ou que pede login não baixa.

## Como instalar

Precisa de **Node.js 20 ou mais novo**.

```bash
cd sants-bot
npm install
```

## Como rodar

```bash
node index.js
# ou
npm start
```

Vai aparecer o painel **SANTS BOT** em RGB e o menu:

```
[1]  QR Code — escanear com o celular
[2]  Código — digitar o número e receber um código de 8 dígitos
Digite 1 ou 2:
```

### Opção 1 — por QR Code

Digite `1` e aperte Enter.

1. Vai aparecer um **QR Code** no terminal.
2. No celular, abra o WhatsApp > **Aparelhos conectados** > **Conectar um aparelho**.
3. Escaneie o QR Code.
4. Quando aparecer `✅ Sants Bot conectado!`, já pode mandar `!menu` no WhatsApp.

### Opção 2 — por código de pareamento (sem QR)

Digite `2` e aperte Enter. Depois digite o número do bot, só dígitos, com DDI + DDD, ex.: `5511999999999`.

Ou pule o menu direto pela linha de comando:

```bash
node index.js --codigo 5511999999999
```

1. Vai aparecer um código de 8 dígitos no terminal, ex.: `🔑 SEU CÓDIGO: 1234-5678`
2. No WhatsApp do número do bot, vá em **Aparelhos conectados > Conectar com número de telefone**.
3. Digite o código de 8 dígitos.
4. Quando aparecer `✅ Sants Bot conectado!`, já pode mandar `!menu`.

Depois da primeira conexão, a sessão fica salva na pasta `auth/` e o bot conecta direto, sem pedir QR nem código de novo.

Na primeira conexão, o bot cria a pasta `auth/` com a sessão. Não compartilhe essa pasta com ninguém — ela dá acesso à conta do WhatsApp conectada.

Para parar o bot, aperte `Ctrl + C` no terminal.

## Personalizar

- **Waifus:** edite a lista `WAIFUS` no começo do `index.js` (nome, anime e raridade). O peso das raridades está na função `sortearWaifu()`.
- **Quiz:** edite a lista `QUIZ` no `index.js` (pergunta, 4 opções e índice da correta).
- **Regras:** edite `REGRAS_DO_GRUPO` no `index.js`.
- **Cooldown do roll:** troque `COOLDOWN_ROLL_MS` no `index.js` (padrão: 30 segundos).
- **Prefixo:** troque a constante `PREFIXO` no `index.js` (padrão: `!`).
- **Novos comandos:** copie o bloco de um comando dentro do `sock.ev.on('messages.upsert', ...)` e adapte.

## Persistência

O roll atual, a coleção de cada usuário, o cooldown e o quiz ativo ficam **só na memória** nesta versão. Se o bot reiniciar, a coleção é apagada.

Para persistir de verdade, salve os dados em um arquivo `colecao.json` ou em um banco como SQLite — isso é um bom próximo passo do projeto.

## ⚠️ Aviso importante — leia antes de usar

Bots com Baileys **não são oficiais** e violam os Termos de Serviço do WhatsApp. O número conectado **pode ser banido** pelo WhatsApp, temporária ou permanentemente.

- Use **um número secundário**, nunca o seu número principal.
- Não use para spam, nem para mandar mensagem em massa.
- Se o número for banido, você pode perder o acesso às conversas dele.

Para empresas ou uso comercial, a alternativa segura é a **API oficial do WhatsApp Business** (WhatsApp Business Platform / Cloud API), que é aprovada pelo WhatsApp e não usa QR Code nem sessão não oficial.

## Arquivos

- `index.js` — código do bot (conexão, waifu, jogos, grupo e moderação)
- `package.json` — dependências e script `npm start`
- `README.md` — este arquivo
- `auth/` — criada na primeira conexão (sessão, não commitar nem compartilhar)


## RPG, economia e relacionamento (`!menurpg`)

Economia salva em `rpg.json` (não vai para o GitHub): `!carteira`, `!daily`, `!trabalhar`, `!depositar`, `!sacar`, `!transferir`, `!roubar`, `!rankricos`, `!loja`, `!comprar`, `!inventario`, `!usar` e `!slots`. Conversar rende XP e sobe de level.

Relacionamento: `!namorar @pessoa`, `!aceitarnamoro`, `!recusarnamoro`, `!relacionamento`, `!casar @pessoa` (precisa estar namorando), `!aceitarcasamento`, `!terminar`, `!divorcio` e `!presentear <moedas>`.

Jogos sociais: `!verdade`, `!desafio`, `!velha @pessoa` + `!jogada <1-9>`, `!forca` + `!chute <letra>` e `!confess` no privado (confissão anônima para um grupo).

## Utilidades, logos e edição (`!menuutilidades`)

`!tts`, `!traduzir`, `!clima`, `!qr`, `!ocr` (responder imagem), `!calculadora`, `!letra`, `!futebol`, `!anime`, `!serie`, `!buscar` e `!print <link>`. Logos e edição: `!logo <texto> [1-4]`, `!toimg`, `!mp3`, `!efeitoimagem`, `!efeitoaudio`, `!meme` e `!comprimir` respondendo a mídia.
