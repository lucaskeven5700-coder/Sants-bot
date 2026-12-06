/**
 * Sants Bot — bot de WhatsApp completo, feito do zero.
 *
 * Inspiração (conceitos, não cópia de código):
 *  - NazunaBot: sistema de waifu / anime (!roll, !claim, !perfil, raridades)
 *  - Hutao Bot: bot brasileiro multi-funções, tema Hu Tao / Genshin,
 *    menu bonito com emojis, figurinha, jogos de grupo e moderação.
 *
 * Personalidade: divertida, no estilo da Hu Tao — diretora da
 * funerária, adora uma piada com fantasminha 👻 e lanterna. Mas o
 * bot se chama Sants Bot, feito para o Lucas.
 *
 * Biblioteca: @whiskeysockets/baileys (oficial, multi-device).
 * Sem chave de API, sem API externa de anime — tudo local.
 *
 * Como usar:
 *   npm install
 *   node index.js
 *   Escaneie o QR Code em WhatsApp > Aparelhos conectados.
 *   Ou por código de pareamento (sem QR):
 *   node index.js --codigo 5511999999999
 *   Depois digite o código de 8 dígitos em
 *   WhatsApp > Aparelhos conectados > Conectar com número de telefone.
 *
 * Aviso: bots não oficiais violam os Termos do WhatsApp e o número
 * pode ser banido. Use um número secundário, nunca o seu número
 * principal. Veja o README.md.
 */

// Baileys 7.x é ESM-only — por isso o bot usa import, não require.
// A sessão salva na pasta auth/ continua valendo: o 7.x lê o mesmo
// formato do 6.x, então NÃO precisa apagar a auth nem reconectar.
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
  useMultiFileAuthState,
  downloadMediaMessage,
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import pino from 'pino';
import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CAMINHO_CONFIG = path.join(__dirname, 'config.json');
// Config do bot — salva em config.json (não vai para o GitHub):
// dono, subdonos e prefixo. O dono muda tudo isso pelo WhatsApp.
function carregarConfig() {
  const padrao = { dono: null, subdonos: [], prefixo: '!' };
  // DONO_BOT no ambiente (ex.: DONO_BOT=5511999999999 npm start) vale
  // como dono inicial quando ainda não tem config salva.
  const donoEnv = String(process.env.DONO_BOT || '').replace(/\D/g, '');
  if (donoEnv) padrao.dono = `${donoEnv}@s.whatsapp.net`;
  try {
    if (fs.existsSync(CAMINHO_CONFIG)) {
      const salvo = JSON.parse(fs.readFileSync(CAMINHO_CONFIG, 'utf8'));
      return {
        dono: salvo.dono || padrao.dono,
        subdonos: Array.isArray(salvo.subdonos) ? salvo.subdonos : [],
        prefixo: typeof salvo.prefixo === 'string' && salvo.prefixo ? salvo.prefixo : '!',
      };
    }
  } catch {}
  return padrao;
}
function salvarConfig() {
  try {
    fs.writeFileSync(CAMINHO_CONFIG, JSON.stringify(CONFIG, null, 2));
    return true;
  } catch {
    return false;
  }
}
let CONFIG = carregarConfig();
let PREFIXO = CONFIG.prefixo;
function ehDono(userId) {
  return !!CONFIG.dono && userId === CONFIG.dono;
}
function ehSubdono(userId) {
  return CONFIG.subdonos.includes(userId);
}
function ehDonoOuSub(userId) {
  return ehDono(userId) || ehSubdono(userId);
}
function jidDeNumero(numero) {
  const digitos = String(numero || '').replace(/\D/g, '');
  return digitos ? `${digitos}@s.whatsapp.net` : null;
}

// Comandos sem prefixo: só digitar, sem "!".
// Só os mais úteis — letra única só vale sozinha, para não disparar
// no meio de uma conversa normal.
const COMANDOS_SEM_PREFIXO = {
  d: 'delete', // D — apaga a mensagem respondida
  del: 'delete', // del — igual ao D
  s: 'figurinha', // S — faz figurinha da imagem respondida
  take: 'take', // take nome | autor — renomeia a figurinha respondida
  ban: 'kick', // ban @pessoa — expulsa do grupo (igual ao !kick)
  kick: 'kick', // kick @pessoa — igual ao ban
  play: 'play', // play <música ou link> — baixa o áudio do YouTube
  fechargp: 'fechargp', // fechargp — fecha o grupo (só admins)
  abrirgp: 'abrirgp', // abrirgp — abre o grupo (só admins)
};
// Frases sem prefixo com duas palavras — "fechar gp" / "abrir gp".
// "abrir" ou "fechar" sozinhos NÃO valem, para não disparar no meio
// de uma conversa normal.
const FRASES_SEM_PREFIXO = {
  'fechar gp': 'fechargp',
  'fechar grupo': 'fechargp',
  'abrir gp': 'abrirgp',
  'abrir grupo': 'abrirgp',
};
const PASTA_AUTH = 'auth';
const INICIO = Date.now();
const CAMINHO_FOTO_MENU = path.join(__dirname, 'menu.jpg');
const CAMINHO_FIG_BAN = path.join(__dirname, 'ban.webp');
// Foto do menu embutida (menu-image.js, base64) — o GitHub do bot
// não aceita enviar JPG binário pelo conector, por isso a foto vai
// embutida em texto. Se existir um menu.jpg na pasta, ele tem prioridade.
async function obterFotoMenu() {
  try {
    if (fs.existsSync(CAMINHO_FOTO_MENU)) return fs.readFileSync(CAMINHO_FOTO_MENU);
  } catch {}
  try {
    const mod = await import('./menu-image.js');
    const base64 = mod.default;
    if (typeof base64 === 'string' && base64.length > 1000) return Buffer.from(base64, 'base64');
  } catch {}
  return null;
}

// Figurinha de banido (ban-image.js, base64) — enviada junto quando o
// !kick / ban expulsa alguém. Se existir um ban.webp na pasta, ele tem
// prioridade. Se não houver figurinha, o ban continua só com o texto.
async function obterFigBan() {
  try {
    if (fs.existsSync(CAMINHO_FIG_BAN)) return fs.readFileSync(CAMINHO_FIG_BAN);
  } catch {}
  try {
    const mod = await import('./ban-image.js');
    const base64 = mod.default;
    if (typeof base64 === 'string' && base64.length > 1000) return Buffer.from(base64, 'base64');
  } catch {}
  return null;
}

// ---------------------------------------------------------------------------
// Código de pareamento (sem QR Code) — opcional.
// Use: node index.js --codigo 5511999999999
// Ou: NUMERO_BOT=5511999999999 node index.js --codigo
// O número precisa ter DDI + DDD, só dígitos, ex.: 5511999999999.
// Sem --codigo, o bot mostra o painel e pergunta: 1 = QR, 2 = código.
// ---------------------------------------------------------------------------
function obterNumeroPareamento() {
  const numeroEnv = () =>
    String(process.env.NUMERO_BOT || process.env.PAIRING_NUMBER || '').replace(/\D/g, '');
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const a = String(args[i]);
    for (const prefixo of ['--codigo', '--pairing', '--code']) {
      if (a === prefixo) {
        // --codigo sem número na linha de comando: cai para NUMERO_BOT.
        const proximo = String(args[i + 1] || '').replace(/\D/g, '');
        return proximo || numeroEnv();
      }
      if (a.startsWith(prefixo + '=')) {
        const valor = a.slice(prefixo.length + 1).replace(/\D/g, '');
        return valor || numeroEnv();
      }
      // aceita também sem espaço nem =, ex.: --codigo5511999999999
      if (a.startsWith(prefixo) && a.length > prefixo.length) {
        const resto = a.slice(prefixo.length).replace(/\D/g, '');
        if (resto) return resto;
      }
    }
    // aceita número solto, ex.: node index.js 5511999999999
    if (/^\d{10,}$/.test(a)) return a;
  }
  return numeroEnv();
}
let NUMERO_PAREAMENTO = obterNumeroPareamento();
let USAR_CODIGO = NUMERO_PAREAMENTO.length >= 10;

// ---------------------------------------------------------------------------
// Painel inicial em RGB + menu 1 = QR, 2 = código
// ---------------------------------------------------------------------------
const RESET = '\x1b[0m';
function rgb(texto, r, g, b) {
  return `\x1b[38;2;${r};${g};${b}m${texto}${RESET}`;
}
function mostrarPainel() {
  console.clear();
  // Caixa estreita (28 colunas) para caber na tela do Termux sem quebrar.
  // Sem emoji e sem a linha Nazuna + Hutao, que quebrava o painel no celular.
  const borda = rgb('╔════════════════════════════╗', 255, 0, 127);
  const bordaFim = rgb('╚════════════════════════════╝', 255, 0, 127);
  const lateral = rgb('║', 255, 0, 127);
  // SANTS BOT em RGB, letra por letra
  const titulo =
    rgb('S', 255, 0, 85) + ' ' +
    rgb('A', 255, 127, 0) + ' ' +
    rgb('N', 255, 255, 0) + ' ' +
    rgb('T', 0, 255, 127) + ' ' +
    rgb('S', 0, 200, 255) + '   ' +
    rgb('B', 127, 0, 255) + ' ' +
    rgb('O', 255, 0, 255) + ' ' +
    rgb('T', 255, 0, 127);
  console.log(borda);
  console.log(`${lateral}                            ${lateral}`);
  // Título visível: "S A N T S   B O T" = 17 colunas.
  // 6 + 17 + 5 = 28 internos, igual às demais linhas da caixa.
  console.log(`${lateral}      ${titulo}     ${lateral}`);
  console.log(`${lateral}                            ${lateral}`);
  console.log(`${lateral}      Bot de WhatsApp       ${lateral}`);
  console.log(`${lateral}                            ${lateral}`);
  console.log(bordaFim);
  console.log('');
}

// Leitura de linhas com fila.
// rl.question() perde a segunda resposta quando as duas linhas
// chegam juntas (pipe / colar no Termux), porque a segunda linha
// é emitida antes da segunda pergunta ser registrada. Com fila,
// nenhuma linha se perde: cada 'line' vai para a fila ou para
// quem já está esperando por ela.
let INTERFACE_LEITURA = null;
let STDIN_FECHADO = false;
const FILA_LINHAS = [];
const FILA_ESPERA = [];
function obterInterfaceLeitura() {
  if (!INTERFACE_LEITURA) {
    INTERFACE_LEITURA = readline.createInterface({ input: process.stdin, output: process.stdout });
    INTERFACE_LEITURA.on('line', (linha) => {
      if (FILA_ESPERA.length > 0) FILA_ESPERA.shift()(linha);
      else FILA_LINHAS.push(linha);
    });
    // Se o stdin fechar (ex.: Ctrl+D), não trava no prompt: resolve
    // as esperas pendentes com '' e as próximas perguntas devolvem ''.
    INTERFACE_LEITURA.on('close', () => {
      STDIN_FECHADO = true;
      while (FILA_ESPERA.length > 0) FILA_ESPERA.shift()('');
    });
  }
  return INTERFACE_LEITURA;
}
function perguntar(texto) {
  obterInterfaceLeitura();
  process.stdout.write(texto);
  if (STDIN_FECHADO) return Promise.resolve('');
  if (FILA_LINHAS.length > 0) return Promise.resolve(FILA_LINHAS.shift());
  return new Promise((resolve) => FILA_ESPERA.push(resolve));
}

let MODO_ESCOLHIDO = false;
async function escolherModoConexao(jaRegistrado) {
  // Só pergunta uma vez por execução. Na reconexão automática, não pergunta de novo.
  if (MODO_ESCOLHIDO) return;
  MODO_ESCOLHIDO = true;
  // Se já veio --codigo na linha de comando, pula o menu.
  if (USAR_CODIGO) {
    mostrarPainel();
    return;
  }
  // Se já tem sessão salva, conecta direto sem perguntar.
  if (jaRegistrado) {
    mostrarPainel();
    console.log('✅ Sessão salva encontrada, conectando direto...\n');
    return;
  }
  mostrarPainel();
  console.log('Como você quer conectar?');
  console.log(`  ${rgb('[1]', 0, 255, 127)}  QR Code — escanear com o celular`);
  console.log(`  ${rgb('[2]', 0, 200, 255)}  Código — digitar o número e receber um código de 8 dígitos`);
  console.log('');
  let escolha = '';
  while (escolha !== '1' && escolha !== '2') {
    escolha = (await perguntar('Digite 1 ou 2: ')).trim();
    // stdin fechou (ex.: Ctrl+D): não trava — cai para o padrão QR.
    if (STDIN_FECHADO) {
      console.log('\nEntrada fechada, seguindo com QR Code.\n');
      escolha = '1';
      break;
    }
    if (escolha !== '1' && escolha !== '2') {
      console.log('Opção inválida, digite 1 para QR Code ou 2 para código.\n');
    }
  }
  if (escolha === '1') {
    USAR_CODIGO = false;
    console.log('\n📱 Você escolheu QR Code. O QR vai aparecer abaixo, escaneie rápido.\n');
    // Não fecha o readline aqui: fechar com o stdin já no fim faz o
    // Node sair antes de conectar. O bot roda para sempre mesmo,
    // e Ctrl+C continua funcionando para parar.
    return;
  }
  // Opção 2: pede o número
  let numero = '';
  while (numero.length < 10) {
    // stdin fechou no meio: não trava — volta para o QR Code.
    if (STDIN_FECHADO) {
      console.log('\nEntrada fechada, seguindo com QR Code.\n');
      USAR_CODIGO = false;
      return;
    }
    numero = (await perguntar('Digite o número do bot (só dígitos, com DDI + DDD, ex.: 5511999999999): ')).replace(/\D/g, '');
    if (numero.length < 10) {
      console.log('Número curto demais. Confira DDI + DDD + número, só dígitos.\n');
    }
  }
  NUMERO_PAREAMENTO = numero;
  USAR_CODIGO = true;
  console.log(`\n📱 Você escolheu código. Vou gerar o código para +${NUMERO_PAREAMENTO}...\n`);
  // Não fecha o readline aqui (ver comentário na opção 1).
}

// Cooldown do !roll: 30 segundos por pessoa (anti-spam do grupo).
const COOLDOWN_ROLL_MS = 30 * 1000;

// ---------------------------------------------------------------------------
// Regras do grupo — edite à vontade. O !regras mostra esta lista.
// ---------------------------------------------------------------------------
const REGRAS_DO_GRUPO = [
  '1️⃣ Respeite todo mundo — sem xingamento, preconceito ou briga.',
  '2️⃣ Sem spam, flood ou corrente.',
  '3️⃣ Sem conteúdo +18, gore ou pirataria.',
  '4️⃣ Figurinha é com !figurinha (ou só S) respondendo a imagem.',
  '5️⃣ Roll de waifu tem cooldown de 30 segundos por pessoa.',
  '6️⃣ Quem desrespeitar as regras pode levar kick dos admins.',
  '7️⃣ Divirtam-se! 👻',
];

// ---------------------------------------------------------------------------
// Lista local de waifus — sem API externa, sem chave.
// Raridades com peso no sorteio: Comum 50%, Rara 30%, Épica 15%, Lendária 5%.
// Adicione ou troque personagens aqui.
// ---------------------------------------------------------------------------
const WAIFUS = [
  // Comum
  { nome: 'Sakura Haruno', anime: 'Naruto', raridade: 'Comum' },
  { nome: 'Nami', anime: 'One Piece', raridade: 'Comum' },
  { nome: 'Hinata Hyuga', anime: 'Naruto', raridade: 'Comum' },
  { nome: 'Usagi Tsukino', anime: 'Sailor Moon', raridade: 'Comum' },
  { nome: 'Taiga Aisaka', anime: 'Toradora!', raridade: 'Comum' },
  // Rara
  { nome: 'Nezuko Kamado', anime: 'Demon Slayer', raridade: 'Rara' },
  { nome: 'Anya Forger', anime: 'Spy x Family', raridade: 'Rara' },
  { nome: 'Marin Kitagawa', anime: 'My Dress-Up Darling', raridade: 'Rara' },
  { nome: 'Asuna Yuuki', anime: 'Sword Art Online', raridade: 'Rara' },
  { nome: 'Ochaco Uraraka', anime: 'My Hero Academia', raridade: 'Rara' },
  // Épica
  { nome: 'Rem', anime: 'Re:Zero', raridade: 'Épica' },
  { nome: 'Zero Two', anime: 'Darling in the Franxx', raridade: 'Épica' },
  { nome: 'Megumin', anime: 'Konosuba', raridade: 'Épica' },
  { nome: 'Mikasa Ackerman', anime: 'Attack on Titan', raridade: 'Épica' },
  { nome: 'Yor Forger', anime: 'Spy x Family', raridade: 'Épica' },
  // Lendária
  { nome: 'Hatsune Miku', anime: 'Vocaloid', raridade: 'Lendária' },
  { nome: 'Violet Evergarden', anime: 'Violet Evergarden', raridade: 'Lendária' },
  { nome: 'Hu Tao', anime: 'Genshin Impact', raridade: 'Lendária' },
  { nome: 'Frieren', anime: 'Frieren', raridade: 'Lendária' },
  { nome: 'Saber', anime: 'Fate/stay night', raridade: 'Lendária' },
];

// Quiz de anime — perguntas locais, sem API.
const QUIZ = [
  {
    pergunta: 'Qual é o anime da Hatsune Miku?',
    opcoes: ['Naruto', 'Vocaloid', 'One Piece', 'Dragon Ball'],
    correta: 1,
  },
  {
    pergunta: 'Em Demon Slayer, qual é o nome da irmã do Tanjiro?',
    opcoes: ['Nezuko', 'Anya', 'Rem', 'Nami'],
    correta: 0,
  },
  {
    pergunta: 'Em Naruto, qual é o nome do sensei do time 7?',
    opcoes: ['Kakashi Hatake', 'Jiraiya', 'Might Guy', 'Iruka Umino'],
    correta: 0,
  },
  {
    pergunta: 'Em Genshin Impact, a Hu Tao é diretora de quê?',
    opcoes: ['Uma escola', 'Uma funerária', 'Um restaurante', 'Uma guilda'],
    correta: 1,
  },
  {
    pergunta: 'Qual anime tem a Anya Forger?',
    opcoes: ['Spy x Family', 'Re:Zero', 'Konosuba', 'Toradora!'],
    correta: 0,
  },
  {
    pergunta: 'Qual é o poder principal da Megumin, de Konosuba?',
    opcoes: ['Cura', 'Magia de explosão', 'Espada sagrada', 'Teletransporte'],
    correta: 1,
  },
  {
    pergunta: 'Em One Piece, quem é a navegadora do bando do Luffy?',
    opcoes: ['Nami', 'Robin', 'Hinata', 'Yor'],
    correta: 0,
  },
  {
    pergunta: 'Em Re:Zero, qual é o nome da empregada de cabelo azul?',
    opcoes: ['Ram', 'Rem', 'Emilia', 'Frieren'],
    correta: 1,
  },
];

// ---------------------------------------------------------------------------
// Armazenamento em memória (starter).
// - rollAtual: último roll de cada conversa, esperando !claim.
// - colecao: waifus que cada usuário já reivindicou.
// - ultimoRoll: quando cada usuário rolou pela última vez (cooldown).
// - quizAtual: pergunta ativa de cada conversa.
// ATENÇÃO: ao reiniciar o bot, tudo isso é apagado. Para persistir de
// verdade, salve em um arquivo JSON ou em um banco (ex.: SQLite).
// ---------------------------------------------------------------------------
/** Map<`${chatId}:${userId}`, { waifu, reivindicadaPor }> — por usuário,
 *  para o roll de uma pessoa não apagar o roll de outra no mesmo grupo. */
const rollAtual = new Map();
/** Map<userId, waifu[]> */
const colecao = new Map();
/** Map<userId, timestamp> */
const ultimoRoll = new Map();
/** Map<chatId, { pergunta, opcoes, correta }> */
const quizAtual = new Map();

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
function formatarUptime(ms) {
  const segundos = Math.floor(ms / 1000);
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = segundos % 60;
  return `${h}h ${m}m ${s}s`;
}

function emojiRaridade(raridade) {
  return { Comum: '⚪', Rara: '🔵', Épica: '🟣', Lendária: '🟡' }[raridade] || '✨';
}

/** Sorteia uma waifu com peso por raridade. */
function sortearWaifu() {
  const sorteio = Math.random();
  const raridade = sorteio < 0.5 ? 'Comum' : sorteio < 0.8 ? 'Rara' : sorteio < 0.95 ? 'Épica' : 'Lendária';
  const pool = WAIFUS.filter((w) => w.raridade === raridade);
  return pool[Math.floor(Math.random() * pool.length)];
}

function textoMenu() {
  return [
    '👻 *SANTS BOT* 👻',
    'Olá, mortal! Eu sou a Sants Bot, sua guia do além (e do grupo).',
    'Hehe~ Preparada? Vamos ao menu!',
    '',
    '╭─ 🌸 *WAIFU / ANIME* (estilo Nazuna)',
    '│  !roll / !waifu — sorteia uma waifu',
    '│  !claim — reivindica a waifu do último roll',
    '│  !perfil — mostra suas waifus',
    '│  !waifus / !lista — lista todas as waifus do bot',
    '│  !ranking / !top — quem tem mais waifus',
    '╰─ Cooldown do roll: 30s por pessoa',
    '',
    '╭─ 🎲 *JOGOS E DIVERSÃO*',
    '│  !dado [lados] — rola um dado (padrão: 6 lados)',
    '│  !ppt <pedra|papel|tesoura> — pedra, papel e tesoura',
    '│  !quiz — pergunta de anime (responda com !quiz <a|b|c|d>)',
    '╰─',
    '',
    '╭─ 🖼️ *FIGURINHA E GRUPO*',
    '│  !figurinha / !sticker — responda uma imagem com este comando',
    '│  !todos / !tagall / !marcar — marca todo mundo do grupo (só admins)',
    '│  !regras — mostra as regras do grupo',
    '╰─',
    '',
    '╭─ 🎵 *MÚSICA*',
    '│  !play / play <música ou link> — baixa o áudio do YouTube',
    '╰─ Precisa de yt-dlp instalado (pip install yt-dlp)',
    '',
    '╭─ 🛡️ *MODERAÇÃO* (só admins do grupo)',
    '│  !kick / !banir / !remover @pessoa — remove a pessoa do grupo e manda a fig de banido',
    '│  !promover / !promote @pessoa — vira admin do grupo',
    '│  !fechargp / fechar gp — fecha o grupo (só admins falam)',
    '│  !abrirgp / abrir gp — abre o grupo de novo',
    '╰─ O bot também precisa ser admin para isso funcionar.',
    '',
    '╭─ 👑 *DONO DO BOT*',
    '│  !dono — mostra o dono e os subdonos',
    '│  !setdono @pessoa — muda o dono (só o dono)',
    '│  !addsubdono / !delsubdono @pessoa — gerencia subdonos (só o dono)',
    '│  !subdonos — lista os subdonos',
    '│  !setprefix <símbolo> — muda o prefixo (dono e subdonos)',
    '│  !bc <mensagem> — transmite para todos os grupos (dono e subdonos)',
    '│  !reiniciar — reinicia o bot (dono e subdonos)',
    '╰─',
    '',
    '╭─ ⚙️ *GERAL*',
    '│  !menu / !ajuda — mostra este menu',
    '│  !ping — responde pong + tempo online',
    '╰─',
    '',
    '╭─ ⚡ *SEM PREFIXO* (só digitar, sem !)',
    '│  D — apaga a mensagem respondida',
    '│  S — faz figurinha (responda uma imagem com S)',
    '│  take <nome> | <autor> — renomeia a figurinha respondida',
    '│  ban @pessoa — expulsa do grupo com a fig de banido (só admins, igual ao !kick)',
    '│  play <música> — baixa o áudio do YouTube',
    '│  fechar gp / abrir gp — fecha e abre o grupo (só admins)',
    '╰─',
    '',
    '💡 Dica: responda uma foto com !figurinha e depois',
    'use !roll e !claim no grupo. Boa sorte, mortal! 🔥',
  ].join('\n');
}

/** Extrai o texto de uma mensagem (texto simples, legenda ou texto estendido). */
function extrairTexto(msg) {
  const m = msg.message || {};
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  ).trim();
}

/**
 * Interpreta o texto como comando: com prefixo (!) ou sem prefixo
 * (D, S, take, ban...). Devolve { comando, args, partes } ou null
 * quando não é um comando — nesse caso o bot ignora a mensagem
 * em silêncio, sem responder "comando desconhecido" no meio da conversa.
 */
function interpretarComando(texto) {
  if (!texto) return null;
  if (texto.startsWith(PREFIXO)) {
    const partes = texto.slice(PREFIXO.length).trim().split(/\s+/);
    const comando = (partes[0] || '').toLowerCase();
    if (!comando) return null;
    return { comando, args: partes.slice(1), partes };
  }
  const textoMin = texto.trim().toLowerCase();
  for (const [frase, mapeado] of Object.entries(FRASES_SEM_PREFIXO)) {
    if (textoMin === frase || textoMin.startsWith(frase + ' ')) {
      return { comando: mapeado, args: [], partes: [mapeado] };
    }
  }
  const palavras = texto.trim().split(/\s+/);
  const chave = (palavras[0] || '').toLowerCase();
  const mapeado = COMANDOS_SEM_PREFIXO[chave];
  if (!mapeado) return null;
  // 's', 'd' e 'del' só valem sozinhos — "s hoje" é conversa, não comando.
  if ((chave === 's' || chave === 'd' || chave === 'del') && palavras.length > 1) return null;
  const args = palavras.slice(1);
  return { comando: mapeado, args, partes: [mapeado, ...args] };
}

function ehGrupo(chatId) {
  return chatId.endsWith('@g.us');
}

/** Retorna os participantes de um grupo (ou [] se falhar). */
async function participantesDoGrupo(sock, chatId) {
  try {
    const meta = await sock.groupMetadata(chatId);
    return meta.participants || [];
  } catch {
    return [];
  }
}

function ehAdmin(participantes, userId) {
  const p = participantes.find((x) => x.id === userId);
  return !!(p && (p.admin === 'admin' || p.admin === 'superadmin'));
}

/**
 * Converte um buffer de imagem para webp 512x512 (formato de figurinha).
 * Tenta sharp primeiro; se não estiver instalado, tenta ffmpeg (que já
 * vem no Termux). Devolve null se nenhum dos dois funcionar — o handler
 * do !figurinha responde um erro claro nesse caso, sem quebrar o bot.
 */
async function converterParaSticker(buffer) {
  try {
    const { default: sharp } = await import('sharp');
    return await sharp(buffer)
      .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {}
  try {
    const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const tmpIn = path.join(__dirname, `.sticker-${sufixo}.jpg`);
    const tmpOut = path.join(__dirname, `.sticker-${sufixo}.webp`);
    fs.writeFileSync(tmpIn, buffer);
    try {
      await execFileAsync('ffmpeg', [
        '-y', '-i', tmpIn,
        '-vf', 'scale=512:512:force_original_aspect_ratio=decrease',
        '-vframes', '1', tmpOut,
      ]);
      return fs.readFileSync(tmpOut);
    } finally {
      try { fs.unlinkSync(tmpIn); } catch {}
      try { fs.unlinkSync(tmpOut); } catch {}
    }
  } catch {}
  return null;
}

/** Extrai o alvo de um comando de moderação: @mencionado ou mensagem citada. */
function extrairAlvo(msg, partes) {
  const m = msg.message || {};
  // Ao responder uma imagem ou vídeo, o contextInfo fica dentro da
  // imageMessage/videoMessage — não só na extendedTextMessage.
  const ctx =
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo;
  const mencionados = ctx?.mentionedJid || [];
  if (mencionados.length > 0) return mencionados[0];
  if (ctx?.participant) return ctx.participant;
  const numero = (partes[1] || '').replace(/[^0-9]/g, '');
  if (numero) return `${numero}@s.whatsapp.net`;
  return null;
}

// ---------------------------------------------------------------------------
// Conexão
// ---------------------------------------------------------------------------
// Por que buscar a versão do WhatsApp Web?
// O WhatsApp rejeita com erro 405 quando o bot anuncia uma versão antiga
// do WhatsApp Web. O fetchLatestBaileysVersion() pode devolver a versão
// velha embutida no pacote. Já o fetchLatestWaWebVersion() lê a versão
// atual de web.whatsapp.com e funciona. Por isso tentamos ele primeiro
// e só usamos o outro como reserva, checando isLatest.
async function escolherVersaoWhatsApp() {
  try {
    const waWeb = await fetchLatestWaWebVersion();
    if (waWeb?.isLatest && waWeb.version) {
      console.log(`   Versão do WhatsApp Web: ${waWeb.version.join('.')}`);
      return waWeb.version;
    }
    console.log('   Aviso: não consegui confirmar a versão mais nova do WhatsApp Web, tentando a do Baileys...');
  } catch (e) {
    console.log(`   Aviso: fetchLatestWaWebVersion falhou (${e.message}), tentando a do Baileys...`);
  }
  try {
    const baileys = await fetchLatestBaileysVersion();
    if (baileys?.isLatest && baileys.version) return baileys.version;
    if (baileys?.version) {
      console.log('   Aviso: usando versão do Baileys (pode estar desatualizada e dar erro 405).');
      return baileys.version;
    }
  } catch (e) {
    console.log(`   Aviso: fetchLatestBaileysVersion falhou (${e.message}).`);
  }
  return undefined; // deixa o Baileys usar o padrão dele
}

// Reconexão com backoff: sem isso, um 408 entra em loop infinito
// tentando a cada 3 segundos para sempre. Conta as tentativas, aumenta
// o intervalo e para após 10, pedindo para rodar o bot de novo.
let TENTATIVAS_RECONEXAO = 0;
const MAX_TENTATIVAS_RECONEXAO = 10;
const INTERVALOS_RECONEXAO_S = [3, 3, 5, 10, 10, 15, 30, 30, 30, 30];
// O aviso "modo código ativado" aparece só uma vez por execução.
let AVISOU_MODO_CODIGO = false;

async function iniciar() {
  const { state, saveCreds } = await useMultiFileAuthState(PASTA_AUTH);
  // Tem sessão salva? No Baileys 7, `creds.registered` só vira true no
  // pareamento por CÓDIGO — quem conectou por QR fica com registered:
  // false para sempre, mesmo com a sessão válida. Por isso a sessão é
  // detectada pela presença de `creds.me` (identidade do aparelho), que
  // o QR preenche. Checar só `registered` fazia o bot pedir o painel
  // toda vez, como se não tivesse login.
  const TEM_SESSAO = !!(state.creds.me || state.creds.registered);
  // Painel RGB + menu 1 = QR, 2 = código (pula se já veio --codigo ou se já tem sessão)
  await escolherModoConexao(TEM_SESSAO);
  const version = await escolherVersaoWhatsApp();

  const sock = makeWASocket({
    ...(version ? { version } : {}),
    auth: state,
    // Antes era 'silent', mas no Baileys 7 os erros de descriptografia
    // (Bad MAC) passam por aqui — com silent eles sumiam do log e o bot
    // parecia não receber nada. 'error' mostra só os erros, sem poluir.
    logger: pino({ level: 'error' }),
    printQRInTerminal: false, // o QR é impresso manualmente abaixo
  });

  sock.ev.on('creds.update', saveCreds);

  // Código de pareamento: só pede o código se ainda não tiver sessão.
  // Se já tiver sessão salva na pasta auth/, conecta direto sem pedir nada.
  if (USAR_CODIGO && !TEM_SESSAO) {
    try {
      console.log(`\n📱 Pedindo código de pareamento para +${NUMERO_PAREAMENTO}...`);
      console.log('   Aguarde alguns segundos, o código de 8 dígitos vai aparecer abaixo.\n');
      const codigo = await sock.requestPairingCode(NUMERO_PAREAMENTO);
      console.log(`🔑 SEU CÓDIGO: ${codigo}`);
      console.log('   No WhatsApp, vá em: Aparelhos conectados > Conectar com número de telefone');
      console.log(`   Digite o código ${codigo} no número +${NUMERO_PAREAMENTO}\n`);
    } catch (e) {
      console.log(`\n❌ Não consegui gerar o código: ${e.message}`);
      console.log('   Confira o número (só dígitos, com DDI + DDD) e tente de novo.');
      console.log('   Ex.: node index.js --codigo 5511999999999');
      console.log('   Ou rode sem --codigo para usar o QR Code.');
      console.log('   Se der "Connection Closed" toda hora, apague a pasta auth e tente de novo:');
      console.log('   rm -rf auth   (depois rode o bot de novo)\n');
    }
  }

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !USAR_CODIGO) {
      console.log('\n📱 Escaneie o QR Code no WhatsApp:');
      console.log('   WhatsApp > Aparelhos conectados > Conectar um aparelho');
      console.log('   O QR troca a cada ~20 segundos, escaneie rápido.');
      console.log('   Se preferir código, saia com Ctrl+C e rode: node index.js --codigo 5511999999999\n');
      qrcode.generate(qr, { small: true });
    }

    // Mostra só uma vez: antes repetia a cada QR gerado (~20s) no modo código.
    if (qr && USAR_CODIGO) {
      if (!AVISOU_MODO_CODIGO) {
        console.log('\n💡 Modo código ativado — ignorando o QR Code. Use o código de 8 dígitos acima.');
        AVISOU_MODO_CODIGO = true;
      }
    }

    if (connection === 'open') {
      TENTATIVAS_RECONEXAO = 0; // conectou: zera o contador de reconexão
      console.log('✅ Sants Bot conectado! 👻');
      console.log(`   Prefixo: ${PREFIXO}   |   Comandos: !menu, !ping, !figurinha, !roll, !claim, !perfil, !waifus, !ranking, !dado, !ppt, !quiz, !todos, !regras, !kick, !promover, !play, !fechargp, !abrirgp   |   Sem prefixo: D, S, take, ban, play, fechar gp, abrir gp`);
    }

    if (connection === 'close') {
      const motivo = lastDisconnect?.error?.output?.statusCode;
      const deslogado = motivo === DisconnectReason.loggedOut;
      console.log(`\n❌ Conexão fechada (código ${motivo}).`);
      if (deslogado) {
        // 401 = sessão inválida / desconectado. A pasta auth ficou suja
        // depois das tentativas que falharam, e sem apagar ela o erro
        // se repete toda vez. Apaga sozinho para a próxima tentativa já vir limpa.
        try { fs.rmSync(PASTA_AUTH, { recursive: true, force: true }); } catch {}
        console.log('   Você foi desconectado (erro 401).');
        console.log('   Apaguei a pasta "auth" suja. Rode de novo:');
        console.log('   npm start');
        console.log('   Depois escolha 1 para QR ou 2 para código.');
        return;
      }
      // 405 = o WhatsApp recusou a versão do WhatsApp Web que o bot anunciou.
      // Reconectar em loop não resolve, só repete o erro. Pare e avise.
      if (motivo === 405) {
        console.log('   Erro 405: o WhatsApp recusou a versão do bot.');
        console.log('   Faça isso, nessa ordem:');
        console.log('   1) Aperte Ctrl+C para parar');
        console.log('   2) git pull   (para pegar a correção da versão)');
        console.log('   3) rm -rf auth   (limpa a sessão que falhou)');
        console.log('   4) npm start e escolha 1 para QR ou 2 para código');
        return;
      }
      TENTATIVAS_RECONEXAO += 1;
      if (TENTATIVAS_RECONEXAO > MAX_TENTATIVAS_RECONEXAO) {
        console.log(`   Desisti de reconectar após ${MAX_TENTATIVAS_RECONEXAO} tentativas.`);
        console.log('   Rode npm start de novo para tentar conectar.');
        return;
      }
      const esperaS = INTERVALOS_RECONEXAO_S[Math.min(TENTATIVAS_RECONEXAO - 1, INTERVALOS_RECONEXAO_S.length - 1)];
      console.log(`   Tentando reconectar em ${esperaS} segundos... (tentativa ${TENTATIVAS_RECONEXAO}/${MAX_TENTATIVAS_RECONEXAO})`);
      setTimeout(iniciar, esperaS * 1000);
    }
  });

  // -------------------------------------------------------------------------
  // Recebimento de mensagens
  // -------------------------------------------------------------------------
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    // Log de depuração: mostra TODA mensagem que chega, para saber se o
    // bot está recebendo, de quem, e se foi ignorada (fromMe = enviada
    // pela própria conta do bot, que ele ignora de propósito).
    console.log(
      `📩 msg: chat=${msg.key.remoteJid} de=${msg.key.participant || msg.key.remoteJid} fromMe=${!!msg.key.fromMe} temMsg=${!!msg.message}`,
    );
    if (!msg.message || msg.key.fromMe) return;

    const chatId = msg.key.remoteJid; // conversa (grupo ou privado)
    const remetente = msg.key.participant || chatId; // quem enviou
    // Baileys 7: o remetente pode vir como LID (@lid) e o número de
    // telefone fica no campo alternativo (participantAlt / remoteJidAlt).
    // O dono/subdono pode estar salvo com o número — por isso as
    // verificações de dono consideram as duas formas.
    const remetenteAlt = msg.key.participantAlt || msg.key.remoteJidAlt || null;
    const souDono = ehDono(remetente) || (remetenteAlt ? ehDono(remetenteAlt) : false);
    const souDonoOuSub =
      souDono || ehSubdono(remetente) || (remetenteAlt ? ehSubdono(remetenteAlt) : false);
    const texto = extrairTexto(msg);
    // Com prefixo (!) ou sem prefixo (D, S, take, ban...).
    // Texto normal de conversa devolve null e o bot ignora em silêncio.
    const interpretado = interpretarComando(texto);
    console.log(`📩 texto=${JSON.stringify((texto || '').slice(0, 60))} comando=${interpretado ? interpretado.comando : 'nenhum (conversa normal)'}`);
    if (!interpretado) return;

    const { comando, args, partes } = interpretado;

    // Envia a resposta na mesma conversa, citando a mensagem original.
    const responder = (textoResposta, opcoes = {}) =>
      sock.sendMessage(chatId, { text: textoResposta, ...opcoes }, { quoted: msg });

    try {
      // !menu e !ajuda — com a foto do poster Sants
      if (comando === 'menu' || comando === 'ajuda') {
        const fotoMenu = await obterFotoMenu();
        if (fotoMenu) {
          try {
            await sock.sendMessage(
              chatId,
              { image: fotoMenu, caption: textoMenu() },
              { quoted: msg }
            );
          } catch (erroFoto) {
            // Se a foto falhar, o usuário ainda recebe o menu em texto.
            console.error('Falha ao enviar a foto do menu, enviando só o texto:', erroFoto.message);
            await responder(textoMenu());
          }
        } else {
          await responder(textoMenu());
        }
        return;
      }

      // !ping
      if (comando === 'ping') {
        await responder(`🏓 pong!\n⏱️ Online há: ${formatarUptime(Date.now() - INICIO)}\n👻 A Sants Bot está viva... ou quase!`);
        return;
      }

      // !sticker / !figurinha — responda uma imagem com o comando.
      if (comando === 'sticker' || comando === 'figurinha') {
        const citada = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const imagemCitada = citada?.imageMessage;
        const imagemDireta = msg.message?.imageMessage;

        if (!imagemCitada && !imagemDireta) {
          await responder('🖼️ Para criar uma figurinha, responda uma imagem com !figurinha.');
          return;
        }

        // Baixa a imagem citada (ou a enviada junto com o comando).
        const mensagemImagem = imagemCitada
          ? { key: msg.key, message: citada }
          : msg;
        const buffer = await downloadMediaMessage(mensagemImagem, 'buffer', {});

        // O Baileys espera figurinha em webp — JPEG direto não vira sticker.
        const webp = await converterParaSticker(buffer);
        if (!webp) {
          await responder('⚠️ Não consegui criar a figurinha. Confira se a imagem é válida ou rode `npm install sharp` no Termux e tente de novo.');
          return;
        }
        await sock.sendMessage(chatId, { sticker: webp }, { quoted: msg });
        return;
      }

      // D / del — sem prefixo: apaga a mensagem respondida.
      // Para apagar mensagem de outra pessoa, o bot precisa ser admin do grupo.
      if (comando === 'delete') {
        const m = msg.message || {};
        const ctx =
          m.extendedTextMessage?.contextInfo ||
          m.imageMessage?.contextInfo ||
          m.videoMessage?.contextInfo ||
          m.stickerMessage?.contextInfo;
        const idCitada = ctx?.stanzaId;
        const autorCitada = ctx?.participant;
        if (!idCitada) {
          await responder('🗑️ Para apagar, responda a mensagem com D.');
          return;
        }
        try {
          await sock.sendMessage(chatId, {
            delete: {
              remoteJid: chatId,
              fromMe: autorCitada === sock.user?.id,
              id: idCitada,
              ...(autorCitada ? { participant: autorCitada } : {}),
            },
          });
        } catch {
          await responder('⚠️ Não consegui apagar. Para apagar mensagem de outra pessoa, o bot precisa ser admin do grupo.');
        }
        return;
      }

      // take — sem prefixo: renomeia a figurinha respondida.
      // Uso: responda uma figurinha com: take Nome do pack | Autor
      // Sem nome, usa "Sants Bot" / "Sants".
      if (comando === 'take') {
        const citada = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const stickerCitada = citada?.stickerMessage;
        const stickerDireta = msg.message?.stickerMessage;
        if (!stickerCitada && !stickerDireta) {
          await responder('🏷️ Para renomear, responda uma figurinha com: take Nome do pack | Autor');
          return;
        }
        const mensagemSticker = stickerCitada
          ? { key: msg.key, message: citada }
          : msg;
        const buffer = await downloadMediaMessage(mensagemSticker, 'buffer', {});
        const [pack, autor] = args.join(' ').split('|').map((s) => s.trim());
        await sock.sendMessage(
          chatId,
          { sticker: buffer, packname: pack || 'Sants Bot', author: autor || 'Sants' },
          { quoted: msg },
        );
        return;
      }

      // !play / play — baixa o áudio do YouTube com yt-dlp (externo).
      // Precisa de yt-dlp instalado no sistema (`pip install yt-dlp`)
      // e de ffmpeg para converter para mp3 (já vem no Termux).
      // Sem yt-dlp, o bot explica como instalar em vez de fingir que baixou.
      if (comando === 'play') {
        const busca = args.join(' ').trim();
        if (!busca) {
          await responder('🎵 Use: play <nome da música ou link do YouTube>\nExemplo: play Imagine Dragons Believer');
          return;
        }
        try {
          await execFileAsync('yt-dlp', ['--version']);
        } catch {
          await responder(
            [
              '🎵 Para o play funcionar, instale o yt-dlp no Termux:',
              '',
              'pip install yt-dlp',
              '',
              'Depois use play de novo. O ffmpeg já vem instalado.',
            ].join('\n'),
          );
          return;
        }
        await responder('🎵 Baixando o áudio, aguarde... 🎧');
        const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const base = path.join(__dirname, `.play-${sufixo}`);
        const url = /^https?:\/\//i.test(busca) ? busca : `ytsearch1:${busca}`;
        try {
          await execFileAsync(
            'yt-dlp',
            [
              '--no-playlist', '--no-warnings', '--max-filesize', '25M',
              '-x', '--audio-format', 'mp3', '--audio-quality', '5',
              '-o', `${base}.%(ext)s`, url,
            ],
            { timeout: 180000 },
          );
          const arquivo = `${base}.mp3`;
          if (!fs.existsSync(arquivo)) {
            await responder('⚠️ Não achei o áudio. Tente outro nome ou link.');
            return;
          }
          if (fs.statSync(arquivo).size > 30 * 1024 * 1024) {
            await responder('⚠️ O áudio ficou grande demais para enviar no WhatsApp.');
            return;
          }
          await sock.sendMessage(
            chatId,
            { audio: fs.readFileSync(arquivo), mimetype: 'audio/mpeg', fileName: `${busca.slice(0, 50)}.mp3` },
            { quoted: msg },
          );
        } catch (e) {
          console.error('Erro no play:', e.message);
          await responder('⚠️ Não consegui baixar esse áudio. Confira o nome/link e tente de novo.');
        } finally {
          // Limpa os arquivos temporários do download (.mp3 ou restos).
          try {
            for (const f of fs.readdirSync(__dirname)) {
              if (f.startsWith(`.play-${sufixo}.`)) fs.unlinkSync(path.join(__dirname, f));
            }
          } catch {}
        }
        return;
      }

      // !download / !tiktok / !yt / !baixar — PLACEHOLDER, não implementado.
      // Baixar vídeo de TikTok / YouTube precisa de uma lib externa
      // (ex.: yt-dlp, instalado no sistema, chamado via child_process)
      // e pode violar os termos dessas plataformas. Por isso este bot
      // NÃO baixa nada: ele só explica. Se quiser implementar um dia,
      // o lugar é aqui — veja o bloco comentado abaixo.
      //
      // --- PLACEHOLDER COMENTADO (não execute sem entender os riscos) ---
      // import { execFile } from 'node:child_process';
      // // Exige: yt-dlp instalado no sistema (`pip install yt-dlp` ou apt).
      // // execFile('yt-dlp', ['-f', 'mp4', url, '-o', 'video.mp4'], ...)
      // // Depois: sock.sendMessage(chatId, { video: fs.readFileSync('video.mp4') })
      // ------------------------------------------------------------------
      if (comando === 'download' || comando === 'tiktok' || comando === 'yt' || comando === 'baixar') {
        await responder(
          [
            '⬇️ Download de vídeo não está disponível nesta versão do bot.',
            '',
            'Baixar vídeo de TikTok / YouTube precisa de uma ferramenta',
            'externa (ex.: yt-dlp) e pode violar os termos dessas',
            'plataformas — por isso o bot não baixa vídeo.',
            '',
            '🎵 Para áudio, use: play <nome da música ou link>',
            'O play baixa só o áudio do YouTube (precisa de yt-dlp).',
          ].join('\n'),
        );
        return;
      }

      // !roll / !waifu — sorteia uma waifu para a conversa (com cooldown).
      if (comando === 'roll' || comando === 'waifu') {
        const agora = Date.now();
        const ultimo = ultimoRoll.get(remetente) || 0;
        const faltaMs = COOLDOWN_ROLL_MS - (agora - ultimo);
        if (faltaMs > 0) {
          const faltaSeg = Math.ceil(faltaMs / 1000);
          await responder(`⏳ Calma, mortal! Espere ${faltaSeg}s para rolar de novo.`);
          return;
        }
        ultimoRoll.set(remetente, agora);

        const waifu = sortearWaifu();
        rollAtual.set(`${chatId}:${remetente}`, { waifu, reivindicadaPor: null });
        await responder(
          [
            '🎲 *Você rolou uma waifu!*',
            '',
            `${emojiRaridade(waifu.raridade)} *${waifu.nome}*`,
            `📺 Anime: ${waifu.anime}`,
            `✨ Raridade: ${waifu.raridade}`,
            '',
            'Digite !claim para reivindicar ela antes de outra pessoa!',
          ].join('\n'),
        );
        return;
      }

      // !claim — reivindica a waifu do último roll da conversa.
      if (comando === 'claim') {
        const atual = rollAtual.get(`${chatId}:${remetente}`);
        if (!atual) {
          await responder('🎲 Nenhuma waifu rolada aqui ainda. Use !roll primeiro.');
          return;
        }
        if (atual.reivindicadaPor) {
          await responder('😢 Essa waifu já foi reivindicada. Use !roll para sortear outra. Hehe~');
          return;
        }
        atual.reivindicadaPor = remetente;
        const minhas = colecao.get(remetente) || [];
        minhas.push(atual.waifu);
        colecao.set(remetente, minhas);
        await responder(
          `🎉 Você reivindicou *${atual.waifu.nome}* (${atual.waifu.anime})!\n` +
            `Ela agora está na sua coleção. Veja com !perfil`,
        );
        return;
      }

      // !perfil — mostra as waifus reivindicadas pelo usuário.
      if (comando === 'perfil') {
        const minhas = colecao.get(remetente) || [];
        const nome = remetente.split('@')[0];
        if (minhas.length === 0) {
          await responder(
            `👤 Perfil de @${nome}\n\nVocê ainda não tem waifus. 👻\nUse !roll e depois !claim para começar sua coleção!`,
            { mentions: [remetente] },
          );
          return;
        }
        const lista = minhas
          .map((w, i) => `${i + 1}. ${emojiRaridade(w.raridade)} ${w.nome} — ${w.anime} (${w.raridade})`)
          .join('\n');
        await responder(`👤 Perfil de @${nome}\n📦 Coleção (${minhas.length}):\n\n${lista}`, { mentions: [remetente] });
        return;
      }

      // !waifus — lista todas as waifus disponíveis, por raridade.
      if (comando === 'waifus' || comando === 'lista') {
        const porRaridade = ['Lendária', 'Épica', 'Rara', 'Comum']
          .map((r) => {
            const lista = WAIFUS.filter((w) => w.raridade === r)
              .map((w) => `  ${emojiRaridade(r)} ${w.nome} — ${w.anime}`)
              .join('\n');
            return `${emojiRaridade(r)} *${r}:*\n${lista}`;
          })
          .join('\n\n');
        await responder(`🌸 *Waifus do Sants Bot* (${WAIFUS.length}):\n\n${porRaridade}\n\nUse !roll para sortear uma!`);
        return;
      }

      // !ranking — quem tem mais waifus (só em memória).
      if (comando === 'ranking' || comando === 'top') {
        const ranking = [...colecao.entries()]
          .map(([userId, lista]) => ({ userId, total: lista.length }))
          .sort((a, b) => b.total - a.total)
          .slice(0, 10);
        if (ranking.length === 0) {
          await responder('🏆 Ninguém tem waifu ainda. Use !roll e !claim para entrar no ranking!');
          return;
        }
        const lista = ranking
          .map((r, i) => `${i + 1}. @${r.userId.split('@')[0]} — ${r.total} waifu(s)`)
          .join('\n');
        await responder(`🏆 *Ranking de colecionadores:*\n\n${lista}`, { mentions: ranking.map((r) => r.userId) });
        return;
      }

      // !dado [lados] — rola um dado. Padrão: 6 lados.
      if (comando === 'dado') {
        // parseInt aceitaria "6abc" como 6 — exige só dígitos.
        if (args[0] !== undefined && !/^\d+$/.test(args[0])) {
          await responder('🎲 Use: !dado [lados] — o número de lados precisa ser só dígitos. Ex.: !dado 20');
          return;
        }
        const lados = args[0] ? parseInt(args[0], 10) : NaN;
        const max = Number.isFinite(lados) && lados >= 2 && lados <= 100 ? lados : 6;
        const resultado = Math.floor(Math.random() * max) + 1;
        await responder(`🎲 Você rolou um dado de ${max} lados: *${resultado}*`);
        return;
      }

      // !ppt <pedra|papel|tesoura> — pedra, papel e tesoura contra o bot.
      if (comando === 'ppt') {
        const jogada = (args[0] || '').toLowerCase();
        const mapa = { pedra: 'pedra', p: 'pedra', papel: 'papel', pa: 'papel', tesoura: 'tesoura', t: 'tesoura' };
        const voce = mapa[jogada];
        if (!voce) {
          await responder('✊✋✌️ Use: !ppt <pedra|papel|tesoura>\nExemplo: !ppt pedra');
          return;
        }
        const opcoes = ['pedra', 'papel', 'tesoura'];
        const bot = opcoes[Math.floor(Math.random() * opcoes.length)];
        const emoji = { pedra: '✊', papel: '✋', tesoura: '✌️' };
        let resultado;
        if (voce === bot) resultado = '🤝 Empate!';
        else if (
          (voce === 'pedra' && bot === 'tesoura') ||
          (voce === 'papel' && bot === 'pedra') ||
          (voce === 'tesoura' && bot === 'papel')
        ) resultado = '🎉 Você ganhou! A Hu Tao... digo, a Sants Bot deixa você ganhar dessa vez. Hehe~';
        else resultado = '😈 Eu ganhei! Melhor sorte na próxima, mortal!';
        await responder(`Você: ${emoji[voce]} ${voce}\nEu: ${emoji[bot]} ${bot}\n\n${resultado}`);
        return;
      }

      // !quiz — pergunta de anime. Sem argumento: nova pergunta.
      // Com letra (a/b/c/d): responde a pergunta ativa.
      if (comando === 'quiz') {
        const letra = (args[0] || '').toLowerCase();
        if (!letra) {
          // Não sobrescreve um quiz em andamento no mesmo chat.
          if (quizAtual.has(chatId)) {
            await responder('🧠 Já tem uma pergunta em andamento aqui! Responda com !quiz <a|b|c|d> antes de pedir outra.');
            return;
          }
          const q = QUIZ[Math.floor(Math.random() * QUIZ.length)];
          quizAtual.set(chatId, q);
          const opcoes = q.opcoes.map((o, i) => `${'abcd'[i]}) ${o}`).join('\n');
          await responder(`🧠 *Quiz de anime!*\n\n${q.pergunta}\n\n${opcoes}\n\nResponda com: !quiz <a|b|c|d>`);
          return;
        }
        const atual = quizAtual.get(chatId);
        if (!atual) {
          await responder('🧠 Nenhuma pergunta ativa. Use !quiz para começar uma!');
          return;
        }
        const indice = 'abcd'.indexOf(letra);
        if (indice === -1) {
          await responder('🧠 Responda com uma letra: !quiz <a|b|c|d>');
          return;
        }
        const certa = 'abcd'[atual.correta];
        const acertou = indice === atual.correta;
        quizAtual.delete(chatId);
        await responder(
          acertou
            ? `✅ Acertou! A resposta era *${certa}) ${atual.opcoes[atual.correta]}*. Parabéns, mortal! 🎉`
            : `❌ Errou! A resposta certa era *${certa}) ${atual.opcoes[atual.correta]}*. Tente de novo com !quiz`,
        );
        return;
      }

      // !todos / !tagall / !marcar — marca todo mundo do grupo (só admins).
      if (comando === 'todos' || comando === 'tagall' || comando === 'marcar') {
        if (!ehGrupo(chatId)) {
          await responder('👥 O !todos só funciona em grupo.');
          return;
        }
        const participantes = await participantesDoGrupo(sock, chatId);
        if (!ehAdmin(participantes, remetente)) {
          await responder('🛡️ Só admins do grupo podem usar o !todos.');
          return;
        }
        const ids = participantes.map((p) => p.id);
        const textoTodos = args.join(' ') || 'Atenção, pessoal!';
        const mencoes = ids.map((id) => `@${id.split('@')[0]}`).join(' ');
        await sock.sendMessage(chatId, { text: `📢 ${textoTodos}\n\n${mencoes}`, mentions: ids }, { quoted: msg });
        return;
      }

      // !regras — mostra as regras do grupo.
      if (comando === 'regras') {
        await responder(`📜 *Regras do grupo:*\n\n${REGRAS_DO_GRUPO.join('\n')}`);
        return;
      }

      // !kick — remove alguém do grupo (só admins, só em grupo).
      if (comando === 'kick' || comando === 'banir' || comando === 'remover') {
        if (!ehGrupo(chatId)) {
          await responder('🛡️ O !kick só funciona em grupo.');
          return;
        }
        const participantes = await participantesDoGrupo(sock, chatId);
        if (!ehAdmin(participantes, remetente)) {
          await responder('🛡️ Só admins do grupo podem usar o !kick.');
          return;
        }
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('🛡️ Use: !kick @pessoa  (ou responda a mensagem dela com !kick)');
          return;
        }
        if (alvo === remetente) {
          await responder('😅 Você não pode se dar kick, mortal!');
          return;
        }
        if (alvo === sock.user?.id) {
          await responder('😅 Não posso dar kick em mim mesmo, mortal!');
          return;
        }
        try {
          await sock.groupParticipantsUpdate(chatId, [alvo], 'remove');
          // Figurinha de banido junto com a expulsão — se falhar, o
          // texto abaixo ainda é enviado, o ban não depende da figurinha.
          try {
            const figBan = await obterFigBan();
            if (figBan) await sock.sendMessage(chatId, { sticker: figBan }, { quoted: msg });
          } catch {}
          await responder(`👢 @${alvo.split('@')[0]} foi removido do grupo.`, { mentions: [alvo] });
        } catch {
          await responder('⚠️ Não consegui remover. O bot também precisa ser admin do grupo.');
        }
        return;
      }

      // !promover — vira admin do grupo (só admins, só em grupo).
      if (comando === 'promover' || comando === 'promote') {
        if (!ehGrupo(chatId)) {
          await responder('🛡️ O !promover só funciona em grupo.');
          return;
        }
        const participantes = await participantesDoGrupo(sock, chatId);
        if (!ehAdmin(participantes, remetente)) {
          await responder('🛡️ Só admins do grupo podem usar o !promover.');
          return;
        }
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('🛡️ Use: !promover @pessoa  (ou responda a mensagem dela com !promover)');
          return;
        }
        if (alvo === sock.user?.id) {
          await responder('😅 Não posso me promover, eu já sou o bot! 👻');
          return;
        }
        try {
          await sock.groupParticipantsUpdate(chatId, [alvo], 'promote');
          await responder(`👑 @${alvo.split('@')[0]} agora é admin do grupo!`, { mentions: [alvo] });
        } catch {
          await responder('⚠️ Não consegui promover. O bot também precisa ser admin do grupo.');
        }
        return;
      }

      // !fechargp / fechar gp — fecha o grupo: só admins mandam mensagem.
      if (comando === 'fechargp' || comando === 'fechar') {
        if (!ehGrupo(chatId)) {
          await responder('🛡️ O fechar gp só funciona em grupo.');
          return;
        }
        const participantes = await participantesDoGrupo(sock, chatId);
        if (!ehAdmin(participantes, remetente)) {
          await responder('🛡️ Só admins do grupo podem fechar o grupo.');
          return;
        }
        try {
          await sock.groupSettingUpdate(chatId, 'announcement');
          await responder('🔒 Grupo fechado! Agora só os admins podem mandar mensagem.');
        } catch {
          await responder('⚠️ Não consegui fechar o grupo. O bot também precisa ser admin do grupo.');
        }
        return;
      }

      // !abrirgp / abrir gp — abre o grupo de novo: todo mundo pode falar.
      if (comando === 'abrirgp' || comando === 'abrir') {
        if (!ehGrupo(chatId)) {
          await responder('🛡️ O abrir gp só funciona em grupo.');
          return;
        }
        const participantes = await participantesDoGrupo(sock, chatId);
        if (!ehAdmin(participantes, remetente)) {
          await responder('🛡️ Só admins do grupo podem abrir o grupo.');
          return;
        }
        try {
          await sock.groupSettingUpdate(chatId, 'not_announcement');
          await responder('🔓 Grupo aberto! Todo mundo pode mandar mensagem de novo.');
        } catch {
          await responder('⚠️ Não consegui abrir o grupo. O bot também precisa ser admin do grupo.');
        }
        return;
      }

      // !dono — mostra quem é o dono e os subdonos do bot.
      if (comando === 'dono') {
        const dono = CONFIG.dono ? `@${CONFIG.dono.split('@')[0]}` : 'ninguém ainda';
        const subs = CONFIG.subdonos.length
          ? CONFIG.subdonos.map((s) => `@${s.split('@')[0]}`).join(', ')
          : 'nenhum';
        await responder(
          `👑 *Dono do Sants Bot:* ${dono}\n🤝 *Subdonos:* ${subs}\n\nO dono muda com: !setdono @pessoa`,
          { mentions: [CONFIG.dono, ...CONFIG.subdonos].filter(Boolean) },
        );
        return;
      }

      // !setdono — muda o dono do bot (só o dono atual).
      // Se ainda não tem dono, a primeira pessoa a usar vira dona —
      // por isso o primeiro !setdono precisa ser no privado com o bot,
      // nunca no grupo, ou configure DONO_BOT no Termux.
      if (comando === 'setdono') {
        if (!CONFIG.dono && ehGrupo(chatId)) {
          await responder('👑 Ainda não tem dono. O primeiro !setdono precisa ser no privado com o bot, não no grupo.');
          return;
        }
        if (CONFIG.dono && !souDono) {
          await responder('👑 Só o dono do bot pode mudar o dono. Veja quem é com !dono');
          return;
        }
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('👑 Use: !setdono @pessoa  (ou responda a mensagem dela com !setdono)');
          return;
        }
        CONFIG.dono = alvo;
        salvarConfig();
        await responder(`👑 O dono do bot agora é @${alvo.split('@')[0]}!`, { mentions: [alvo] });
        return;
      }

      // !addsubdono — adiciona um subdono (só o dono).
      if (comando === 'addsubdono') {
        if (!souDono) {
          await responder('👑 Só o dono do bot pode adicionar subdono.');
          return;
        }
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('👑 Use: !addsubdono @pessoa');
          return;
        }
        if (alvo === CONFIG.dono) {
          await responder('👑 Essa pessoa já é o dono do bot!');
          return;
        }
        if (!CONFIG.subdonos.includes(alvo)) {
          CONFIG.subdonos.push(alvo);
          salvarConfig();
        }
        await responder(`🤝 @${alvo.split('@')[0]} agora é subdono do bot!`, { mentions: [alvo] });
        return;
      }

      // !delsubdono — remove um subdono (só o dono).
      if (comando === 'delsubdono') {
        if (!souDono) {
          await responder('👑 Só o dono do bot pode remover subdono.');
          return;
        }
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('👑 Use: !delsubdono @pessoa');
          return;
        }
        CONFIG.subdonos = CONFIG.subdonos.filter((s) => s !== alvo);
        salvarConfig();
        await responder(`🤝 @${alvo.split('@')[0]} não é mais subdono do bot.`, { mentions: [alvo] });
        return;
      }

      // !subdonos — lista os subdonos do bot.
      if (comando === 'subdonos') {
        const lista = CONFIG.subdonos.length
          ? CONFIG.subdonos.map((s, i) => `${i + 1}. @${s.split('@')[0]}`).join('\n')
          : 'Nenhum subdono ainda. O dono adiciona com !addsubdono @pessoa';
        await responder(`🤝 *Subdonos do Sants Bot:*\n\n${lista}`, { mentions: CONFIG.subdonos });
        return;
      }

      // !setprefix — muda o prefixo do bot (dono e subdonos).
      if (comando === 'setprefix') {
        if (!souDonoOuSub) {
          await responder('👑 Só o dono (ou subdono) pode mudar o prefixo do bot.');
          return;
        }
        const novo = (args[0] || '').trim();
        if (!novo || novo.length > 3) {
          await responder('👑 Use: !setprefix <símbolo>\nExemplo: !setprefix .  (depois os comandos viram .menu, .ping...)');
          return;
        }
        CONFIG.prefixo = novo;
        PREFIXO = novo;
        salvarConfig();
        await responder(`👑 Prefixo mudado para "${novo}"! Agora os comandos são ${novo}menu, ${novo}ping...`);
        return;
      }

      // !bc / !transmitir — transmite uma mensagem para todos os grupos
      // do bot (dono e subdonos).
      if (comando === 'bc' || comando === 'transmitir') {
        if (!souDonoOuSub) {
          await responder('👑 Só o dono (ou subdono) pode transmitir mensagem.');
          return;
        }
        const textoBc = args.join(' ').trim();
        if (!textoBc) {
          await responder('👑 Use: !bc <mensagem>\nExemplo: !bc O bot vai reiniciar às 22h!');
          return;
        }
        let grupos = {};
        try {
          grupos = await sock.groupFetchAllParticipating();
        } catch {
          await responder('⚠️ Não consegui listar os grupos do bot.');
          return;
        }
        const ids = Object.keys(grupos);
        let enviadas = 0;
        for (const gid of ids) {
          try {
            await sock.sendMessage(gid, { text: `📢 *Mensagem do dono do Sants Bot:*\n\n${textoBc}` });
            enviadas++;
          } catch {}
        }
        await responder(`📢 Transmitido para ${enviadas} de ${ids.length} grupo(s).`);
        return;
      }

      // !reiniciar — reinicia o bot (dono e subdonos).
      // O processo sai; no Termux, rode npm start de novo para ligar.
      if (comando === 'reiniciar') {
        if (!souDonoOuSub) {
          await responder('👑 Só o dono (ou subdono) pode reiniciar o bot.');
          return;
        }
        await responder('🔄 Reiniciando o Sants Bot... Rode npm start de novo no Termux para ligar.');
        setTimeout(() => process.exit(0), 1000);
        return;
      }

      // Comando desconhecido com o prefixo — ajuda rápida.
      await responder('❓ Comando desconhecido, mortal! Digite !menu para ver os comandos. 👻');
    } catch (erro) {
      console.error('Erro ao processar comando:', erro);
      try {
        await responder('⚠️ Ocorreu um erro ao processar o comando. Tente de novo.');
      } catch (erroResposta) {
        // Se o socket caiu, responder também falha — não gera rejeição solta.
        console.error('Não consegui responder o erro (socket caiu?):', erroResposta.message);
      }
    }
  });
}

iniciar().catch((erro) => {
  console.error('Falha ao iniciar o bot:', erro);
  process.exit(1);
});
