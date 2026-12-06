# Sants Bot no Termux (Android) 📱

Roda direto no celular, sem PC e sem VPS. Bom pra testar — o bot só fica online enquanto o Termux estiver aberto e o celular ligado.

> ⚠️ Mesmo aviso: bot não oficial pode levar banimento. Use um número secundário, nunca o principal.

## 1. Instalar o Termux certo

Baixe o Termux pelo **F-Droid**, não pela Play Store. A versão da Play Store está desatualizada e quebrada.

- Site oficial: https://termux.dev
- Depois de instalar, abra o Termux.

## 2. Instalar Node.js, Git e FFmpeg

No Termux, copie e cole um por um:

```bash
pkg update && pkg upgrade -y
pkg install -y nodejs git ffmpeg
node -v
```

Precisa de Node 20 ou mais novo. Se o `node -v` mostrar menos que v20, atualize o Termux pelo F-Droid.

## 3. Baixar o Sants Bot

Baixe pelo GitHub (não precisa de zip):

```bash
git clone https://github.com/lucaskeven5700-coder/Sants-bot.git
cd Sants-bot
```

Se você já baixou antes, atualize em vez de baixar de novo:

```bash
cd Sants-bot
git pull
```

## 4. Instalar as dependências (passo importante no Termux)

No Termux, o `sharp` (que o Baileys usa pra figurinha) não tem versão pronta pra ARM e o `npm install` normal pode falhar. Use:

```bash
npm install --legacy-peer-deps
```

Esse comando pula o `sharp` e o bot usa o caminho em JS puro. Figurinha continua funcionando.

Se der erro de memória, feche outros apps e tente de novo.

## 5. Manter o bot acordado

O Android mata app em segundo plano. Faça isso antes de rodar:

1. Configurações do celular > Apps > Termux > Bateria > **Sem restrições / Irrestrito**
2. No Termux:
```bash
termux-wake-lock
```

## 6. Rodar e conectar

```bash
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

Vai aparecer um QR Code no terminal.

1. No WhatsApp do número secundário: **Configurações > Aparelhos conectados > Conectar um aparelho**
2. Escaneie o QR que está no Termux
3. Quando aparecer `✅ Sants Bot conectado!`, mande `!menu` no WhatsApp

### Opção 2 — por código (sem QR, melhor no Termux)

Digite `2` e aperte Enter. Depois digite o número secundário, só dígitos, com DDI + DDD, ex.: `5511999999999`.

Ou pule o menu direto:

```bash
node index.js --codigo 5511999999999
```

Vai aparecer no terminal algo como `🔑 SEU CÓDIGO: 1234-5678`.

1. No WhatsApp do número secundário: **Aparelhos conectados > Conectar com número de telefone**
2. Digite o código de 8 dígitos
3. Quando aparecer `✅ Sants Bot conectado!`, mande `!menu` no WhatsApp

Na primeira conexão é criada a pasta `auth/` com a sessão. Não apague e não compartilhe essa pasta.

Para parar: `Ctrl + C` no Termux.

### Ligar a conversa com IA da Sants (opcional)

A IA faz a Sants conversar com personalidade própria. Ela responde no privado e, no grupo, quando é marcada, respondida, chamada pelo nome ou com `!ia <pergunta>`.

1. Crie uma chave gratuita no Google AI Studio (Gemini) ou na Groq.
2. Na pasta do bot no Termux, guarde a chave só no celular:

```bash
cd Sants-bot
echo 'GEMINI_API_KEY=SUA_CHAVE_AQUI' > .env
npm start
```

Se a chave for da Groq, troque `GEMINI_API_KEY` por `GROQ_API_KEY`.

Nunca mande a chave em grupo, print ou GitHub. Sem chave, os comandos continuam funcionando; só a conversa com IA fica desligada. Para testar, mande `!ia status` e depois `!ia oi, quem é você?` (troque `!` pelo seu prefixo atual).

## 7. Se fechar o Termux, o bot cai

É normal: no Termux o bot só fica online com o celular ligado e o Termux aberto.

Pra deixar 24h online de verdade, o certo é uma VPS ou hospedagem Node.js. O Termux é ótimo pra testar e usar no dia a dia, mas não é 24/7.

## Problemas comuns

- **QR não aparece / some rápido:** rode `node index.js` de novo, limpe a tela com `clear` e escaneie rápido.
- **`npm install` falha no sharp:** use `npm install --legacy-peer-deps` como no passo 4.
- **Bot desconecta sozinho:** bateria do Termux restrita. Coloque Sem restrições e rode `termux-wake-lock`.
- **`node: command not found`:** rode `pkg install -y nodejs` de novo e feche e abra o Termux.
- **Sessão expirou:** apague a pasta `auth/` e rode de novo pra gerar outro QR: `rm -rf auth && node index.js`
- **Erro 405 / "Conexão fechada (código 405)" toda hora:** o WhatsApp recusou a versão velha do bot. Não adianta ficar reiniciando. Faça: `Ctrl+C`, depois `git pull`, depois `rm -rf auth`, depois `node index.js --codigo SEU_NUMERO` (ou `node index.js` para QR).
- **"Não consegui gerar o código: Connection Closed":** mesma causa do 405, ou a sessão anterior ficou suja. Faça `rm -rf auth` e tente de novo com o bot atualizado (`git pull`).
