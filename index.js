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
 * A conversa com IA é opcional: usa Gemini ou Groq com a chave guardada
 * só no aparelho (.env local, fora do GitHub). Sem chave, os comandos
 * continuam funcionando normalmente.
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
  generateWAMessageFromContent,
  getMediaKeys,
  prepareWAMessageMedia,
  proto,
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import pino from 'pino';
import crypto from 'node:crypto';
import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);

// Menus e dados das brincadeiras/detecção (menus.js).
import {
  textoMenu,
  textoMenuAdm,
  textoMenuBrincadeiras,
  textoMenuAluguel,
  assinaturaSants,
  textoMenuDownload,
  textoMenuRpg,
  textoMenuUtilidades,
  textoMenuDono,
  textoDono,
  comPrefixo,
  textoChegadaDona,
  textoSaidaDona,
  textoChegadaSubdona,
  textoSaidaSubdona,
  textoBemVindo,
  textoDespedida,
  MEDIDORES,
  ACOES,
  RANKS,
  PIADAS,
  fraseShip,
  LINK_REGEX,
  PAGAMENTO_REGEX,
  temPalavrao,
  ehMensagemFantasma,
} from './menus.js';
import {
  carregarArquivoEnvIA,
  detectarChamadaIA,
  iaConfigurada,
  nomeProvedorIA,
  responderComIA,
  transcreverAudioIA,
} from './ia.js';
import {
  adicionarDiasAluguel,
  aluguelAtivo,
  formatarDataAluguel,
  formatarRestanteAluguel,
  listarAlugueis,
  podeUsarGrupo,
  statusAluguel,
  textoListaAlugueis,
  textoStatusAluguel,
} from './aluguel.js';
import {
  emojiPlataforma,
  nomePlataforma,
  validarLinkDownload,
} from './downloads.js';
import {
  DESAFIOS, LOJA_RPG, PALAVRAS_FORCA, VERDADES,
  baixarImagemUrl, buscarAnime, buscarFutebol, buscarSerie, buscarWeb,
  calcularExpressao, carregarRpg, climaCidade, formatarMoedas,
  girarSlots, jogadorRpg, letraMusica, nivelRpg, salvarRpg, svgLogo,
  tabuleiroVelha, textoCarteira, textoForca, traduzirTexto, vencedorVelha,
} from './extras.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Chave da IA só no aparelho: .env local (não vai para o GitHub).
carregarArquivoEnvIA(path.join(__dirname, '.env'));

const CAMINHO_CONFIG = path.join(__dirname, 'config.json');
// Config do bot — salva em config.json (não vai para o GitHub):
// dono, subdonas e prefixo. O dono muda tudo isso pelo WhatsApp.
function carregarConfig() {
  // grupos: configurações por grupo (antis, mutes, blacklist,
  // advertências, placar do jokenpô, atividade, programação fechar/abrir).
  // gruposBanidos: grupos que não podem usar o bot (!bangp / !desbangp).
  // aluguelObrigatorio: quando ligado, grupo só funciona com aluguel ativo.
  const padrao = { dono: null, donoLid: null, donoExtras: [], subdonos: [], subdonosLid: [], prefixo: '!', figBanHash: null, grupos: {}, gruposBanidos: [], aluguelObrigatorio: false, lembretes: [], pvSoDono: false, autoVisualizar: false, nomeSubdona: '', botDesligado: false };
  // DONO_BOT no ambiente (ex.: DONO_BOT=5511999999999 npm start) vale
  // como dono inicial quando ainda não tem config salva.
  const donoEnv = String(process.env.DONO_BOT || '').replace(/\D/g, '');
  if (donoEnv) padrao.dono = `${donoEnv}@s.whatsapp.net`;
  try {
    if (fs.existsSync(CAMINHO_CONFIG)) {
      const salvo = JSON.parse(fs.readFileSync(CAMINHO_CONFIG, 'utf8'));
      return {
        dono: salvo.dono || padrao.dono,
        donoLid: typeof salvo.donoLid === 'string' ? salvo.donoLid : null,
        donoExtras: Array.isArray(salvo.donoExtras) ? salvo.donoExtras : [],
        subdonos: Array.isArray(salvo.subdonos) ? salvo.subdonos : [],
        subdonosLid: Array.isArray(salvo.subdonosLid) ? salvo.subdonosLid : [],
        prefixo: typeof salvo.prefixo === 'string' && salvo.prefixo ? salvo.prefixo : '!',
        figBanHash: typeof salvo.figBanHash === 'string' ? salvo.figBanHash : null,
        grupos: salvo.grupos && typeof salvo.grupos === 'object' ? salvo.grupos : {},
        gruposBanidos: Array.isArray(salvo.gruposBanidos) ? salvo.gruposBanidos : [],
        aluguelObrigatorio: salvo.aluguelObrigatorio === true,
        lembretes: Array.isArray(salvo.lembretes) ? salvo.lembretes : [],
        pvSoDono: salvo.pvSoDono === true,
        autoVisualizar: salvo.autoVisualizar === true,
        nomeSubdona: typeof salvo.nomeSubdona === 'string' ? salvo.nomeSubdona : '',
        botDesligado: salvo.botDesligado === true,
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

// RPG/economia salvo em rpg.json (não vai para o GitHub).
const CAMINHO_RPG = path.join(__dirname, 'rpg.json');
let RPG = carregarRpg(CAMINHO_RPG);
let ultimoSaveRpg = 0;
function salvarRpgThrottled() {
  const agora = Date.now();
  if (agora - ultimoSaveRpg > 10000) {
    ultimoSaveRpg = agora;
    salvarRpg(CAMINHO_RPG, RPG);
  }
}
// Jogos e proteções em memória.
const jogosVelha = new Map();
const jogosForca = new Map();
const confessGrupos = new Map();
const historicoSpam = new Map();
const cacheMensagens = new Map();
// Últimas chaves de mensagem por grupo, para o !limpar apagar em massa.
const chavesRecentesGrupo = new Map();
const ultimoXpPorUsuario = new Map();
const timersLembretes = new Map();
function agendarLembretes(sock) {
  for (const timer of timersLembretes.values()) clearTimeout(timer);
  timersLembretes.clear();
  const agora = Date.now();
  CONFIG.lembretes = (CONFIG.lembretes || []).filter((l) => l && l.quando > agora - 60000);
  for (const lembrete of CONFIG.lembretes) {
    const delay = Math.max(0, lembrete.quando - agora);
    const timer = setTimeout(async () => {
      try {
        await sock.sendMessage(lembrete.chatId, {
          text: `⏰ *Lembrete* @${String(lembrete.remetente).split('@')[0]}: ${lembrete.texto}`,
          mentions: [lembrete.remetente],
        });
      } catch {}
      CONFIG.lembretes = (CONFIG.lembretes || []).filter((l) => l !== lembrete);
      salvarConfig();
    }, delay);
    timersLembretes.set(lembrete, timer);
  }
}

// Configuração de um grupo (cria com padrões se ainda não existe).
// Garante os campos novos mesmo em grupos salvos antes deles existirem.
function configGrupo(chatId) {
  if (!CONFIG.grupos || typeof CONFIG.grupos !== 'object') CONFIG.grupos = {};
  if (!CONFIG.grupos[chatId]) CONFIG.grupos[chatId] = {};
  const g = CONFIG.grupos[chatId];
  const padroes = {
    antilink: false, antipay: false, antifantasma: false,
    antipalavrao: false, autofigu: false, welcome: false,
    despedida: false, ia: true,
    antiviewonce: false, brincadeiras: true, cooldownSeg: 0,
    soDono: false, soAdm: false, aluguel: null,
    antidelete: false, antispam: false, antitrava: false, antiroubo: false,
    autorespostas: {}, welcomeTexto: null, despedidaTexto: null,
    mutes: [], blacklist: [], advertencias: {}, jokenpo: {},
    atividade: {}, fecharEm: null, abrirEm: null,
  };
  for (const [chave, valor] of Object.entries(padroes)) {
    if (g[chave] === undefined) g[chave] = valor;
  }
  if (!Array.isArray(g.mutes)) g.mutes = [];
  if (!Array.isArray(g.blacklist)) g.blacklist = [];
  if (!g.autorespostas || typeof g.autorespostas !== 'object') g.autorespostas = {};
  return g;
}

// Salva a config no máximo 1x a cada 10s (a atividade de cada mensagem
// do grupo incrementa o contador; gravar no disco a cada mensagem seria
// desperdício).
let ultimoSaveConfig = 0;
function salvarConfigThrottled() {
  const agora = Date.now();
  if (agora - ultimoSaveConfig > 10000) {
    ultimoSaveConfig = agora;
    salvarConfig();
  }
}

// Agenda fechar/abrir de grupo no horário (HH:MM) — !tempo-pg.
// Reagenda sozinho para o dia seguinte depois de executar.
// O mapa evita agendar o mesmo horário duas vezes (ex.: !tempo-pg
// digitado de novo): o timer antigo é cancelado antes.
const timersTempoPg = new Map();
function agendarUmTempoPg(sock, gid, chave, hhmm, modo) {
  if (!hhmm) return;
  const [h, m] = String(hhmm).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return;
  const agora = new Date();
  const alvo = new Date(agora);
  alvo.setHours(h, m, 0, 0);
  if (alvo <= agora) alvo.setDate(alvo.getDate() + 1);
  const delay = alvo - agora;
  const chaveTimer = `${gid}:${chave}`;
  if (timersTempoPg.has(chaveTimer)) clearTimeout(timersTempoPg.get(chaveTimer));
  const timer = setTimeout(async () => {
    try {
      await sock.groupSettingUpdate(gid, modo);
      await sock.sendMessage(gid, {
        text: comPrefixo(modo === 'announcement'
          ? '🔒 Grupo fechado (programado pelo !tempo-pg).'
          : '🔓 Grupo aberto (programado pelo !tempo-pg).', PREFIXO),
      });
    } catch {}
    agendarUmTempoPg(sock, gid, chave, hhmm, modo);
  }, delay);
  timersTempoPg.set(chaveTimer, timer);
}

function agendarTempoPg(sock) {
  for (const [gid, cfg] of Object.entries(CONFIG.grupos || {})) {
    agendarUmTempoPg(sock, gid, 'fecharEm', cfg.fecharEm, 'announcement');
    agendarUmTempoPg(sock, gid, 'abrirEm', cfg.abrirEm, 'not_announcement');
  }
}
let PREFIXO = CONFIG.prefixo;
function ehDono(userId) {
  // O dono pode ter mais de um número (!adddono) — todos valem como dono.
  return !!CONFIG.dono && (userId === CONFIG.dono || (CONFIG.donoExtras || []).includes(userId));
}
function ehSubdono(userId) {
  return CONFIG.subdonos.includes(userId);
}
function ehDonoOuSub(userId) {
  return ehDono(userId) || ehSubdono(userId);
}

// Avisos de aluguel: 3 dias antes de vencer e quando vence. Roda ao
// conectar e de hora em hora; as marcas no config evitam aviso repetido.
let timerAvisosAluguel = null;
async function verificarAvisosAluguel(sock) {
  if (!CONFIG.aluguelObrigatorio) return;
  let mudou = false;
  for (const [gid, cfg] of Object.entries(CONFIG.grupos || {})) {
    if (!cfg?.aluguel || cfg.aluguel.vitalicio) continue;
    const status = statusAluguel(cfg.aluguel);
    try {
      if (status.estado === 'ativo' && status.restanteMs <= 3 * 24 * 60 * 60 * 1000 && !cfg.aluguel.avisado3Dias) {
        await sock.sendMessage(gid, {
          text: `⏳ O aluguel da Sants neste grupo vence em ${formatarRestanteAluguel(status.restanteMs)} (${formatarDataAluguel(status.expiraEm)}). Para renovar, fale com o dono. Veja quem é com ${PREFIXO}dono.`,
        });
        cfg.aluguel.avisado3Dias = true;
        mudou = true;
      } else if (status.estado === 'vencido' && !cfg.aluguel.avisadoVencido) {
        await sock.sendMessage(gid, {
          text: `⏰ O aluguel da Sants neste grupo venceu. Para renovar, fale com o dono. Veja quem é com ${PREFIXO}dono.`,
        });
        cfg.aluguel.avisadoVencido = true;
        mudou = true;
      }
    } catch {}
  }
  if (mudou) salvarConfig();
}
function agendarAvisosAluguel(sock) {
  if (timerAvisosAluguel) clearInterval(timerAvisosAluguel);
  verificarAvisosAluguel(sock).catch(() => {});
  timerAvisosAluguel = setInterval(() => verificarAvisosAluguel(sock).catch(() => {}), 60 * 60 * 1000);
}

// Resolve um JID (LID ou PN) para o número de telefone, quando o
// Baileys conhecer o mapeamento. O alvo de um !kick pode vir como
// LID, e o dono está salvo como PN — sem isso a proteção falharia.
async function pnDeJid(sock, jid) {
  if (!jid) return null;
  if (jid.endsWith('@s.whatsapp.net')) return jid;
  try {
    return await sock.signalRepository?.lidMapping?.getPNForLID(jid);
  } catch { return null; }
}

// 'dono' | 'subdona' | null — quem o bot nunca expulsa, adverte ou
// coloca na blacklist: o dono e as subdonas (vale LID e PN).
async function motivoProtegido(sock, userId) {
  if (!userId) return null;
  if (ehDono(userId) || userId === CONFIG.donoLid) return 'dono';
  if (ehSubdono(userId) || (CONFIG.subdonosLid || []).includes(userId)) return 'subdona';
  const pn = await pnDeJid(sock, userId);
  if (!pn) return null;
  if (ehDono(pn)) return 'dono';
  if (ehSubdono(pn)) return 'subdona';
  return null;
}

// Participante do evento group-participants.update: no Baileys 7 ele vem
// como OBJETO ({ id, lid, phoneNumber/pn }), não como string JID.
// Tratar como string faz o dono nunca ser reconhecido (e o @ virar
// "[object Object]"). Normaliza para os JIDs conhecidos dele.
function jidsDoParticipante(p) {
  if (typeof p === 'string') return [p];
  if (p && typeof p === 'object') {
    return [p.id, p.lid, p.phoneNumber, p.pn].filter(Boolean);
  }
  return [];
}
function jidDoParticipante(p) {
  return jidsDoParticipante(p)[0] || null;
}
// motivoProtegido para um participante do evento (objeto ou string):
// testa o LID e o número, porque o evento pode trazer os dois.
async function motivoProtegidoParticipante(sock, p) {
  for (const j of jidsDoParticipante(p)) {
    const tipo = await motivoProtegido(sock, j);
    if (tipo) return tipo;
  }
  return null;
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

// Hash (SHA-256, base64) da figurinha de banido — é assim que o bot
// reconhece a fig quando alguém manda ela de volta (o WhatsApp guarda
// o hash do arquivo em fileSha256). Se o dono registrar outra fig com
// !setfigban, o hash salvo em config.json vale no lugar deste.
let hashFigBanCache = null;
async function obterHashFigBan() {
  if (CONFIG.figBanHash) return CONFIG.figBanHash;
  if (hashFigBanCache) return hashFigBanCache;
  const figBan = await obterFigBan();
  if (!figBan) return null;
  hashFigBanCache = crypto.createHash('sha256').update(figBan).digest('base64');
  return hashFigBanCache;
}

// Função pura: a mensagem de figurinha é a fig de banido?
// fileSha256 vem como Buffer/Uint8Array do Baileys; se vier como
// string, compara direto.
function ehFigBan(stickerMsg, hashBase64) {
  if (!stickerMsg || !hashBase64) return false;
  const hash = stickerMsg.fileSha256;
  if (!hash) return false;
  const base64 = hash instanceof Uint8Array ? Buffer.from(hash).toString('base64') : String(hash);
  return base64 === hashBase64;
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
// Armazenamento.
// - colecao: waifus que cada usuário já reivindicou — SALVA em waifus.json,
//   então sobrevive a reinícios do bot (é o dado que importa guardar).
// - rollAtual: último roll de cada conversa, esperando !claim (transitório:
//   se o bot reiniciar, o roll se perde — é só rodar !roll de novo).
// - ultimoRoll: quando cada usuário rolou pela última vez (cooldown).
// - quizAtual: pergunta ativa de cada conversa.
// - ultimoComandoPorUsuario / ultimoAvisoCooldown: cooldown do !cooldown.
// Estes últimos são só em memória e zeram ao reiniciar (sem problema).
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
// Cooldown por pessoa/grupo (!cooldown) — só em memória, zera ao reiniciar.
const ultimoComandoPorUsuario = new Map();
const ultimoAvisoCooldown = new Map();
// Conversa com IA: últimas mensagens por pessoa/conversa, só em memória.
// Não salva conversa em arquivo; ao reiniciar, a Sants esquece o assunto.
const historicoIA = new Map();
const ultimoUsoIA = new Map();
const ultimoAvisoIASemChave = new Map();
// Aviso de grupo sem aluguel: no máximo 1 por minuto em cada grupo.
const ultimoAvisoAluguelGrupo = new Map();
// Um download de vídeo por conversa de cada vez (não travar o Termux).
const downloadsEmAndamento = new Set();

// Coleção de waifus persistida em arquivo (não vai para o GitHub).
const ARQUIVO_WAIFUS = path.join(__dirname, 'waifus.json');

/** Carrega a coleção salva (se existir); arquivo ausente ou corrompido = começa vazia. */
function carregarWaifus() {
  try {
    const dados = JSON.parse(fs.readFileSync(ARQUIVO_WAIFUS, 'utf8'));
    if (dados && typeof dados === 'object') {
      for (const [userId, lista] of Object.entries(dados)) {
        if (Array.isArray(lista)) colecao.set(userId, lista.filter((w) => w && w.nome));
      }
    }
  } catch {} // ainda não existe: começa vazia
}

/** Salva a coleção em waifus.json (escrita atômica via arquivo temporário). */
function salvarWaifus() {
  try {
    const tmp = `${ARQUIVO_WAIFUS}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(colecao), null, 2));
    fs.renameSync(tmp, ARQUIVO_WAIFUS);
    return true;
  } catch { return false; }
}

carregarWaifus();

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

function contextoDaMensagem(msg) {
  const m = msg.message || {};
  return (
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    m.stickerMessage?.contextInfo ||
    null
  );
}

function mesmoJid(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const [usuarioA, servidorA] = String(a).split('@');
  const [usuarioB, servidorB] = String(b).split('@');
  return servidorA === servidorB && usuarioA.split(':')[0] === usuarioB.split(':')[0];
}

function textoDaMensagemCitada(msg) {
  const citada = contextoDaMensagem(msg)?.quotedMessage;
  if (!citada) return '';
  return (
    citada.conversation ||
    citada.extendedTextMessage?.text ||
    citada.imageMessage?.caption ||
    citada.videoMessage?.caption ||
    ''
  ).trim();
}

/**
 * Conversa com a IA já no papel da Sants. Guarda só as últimas mensagens
 * de cada pessoa naquela conversa, para ela lembrar do assunto sem salvar
 * conversa em arquivo.
 */
async function conversarComIA({ sock, msg, chatId, remetente, textoUsuario, nome, papel, ehGrupoMsg }) {
  const chave = `${chatId}:${remetente}`;
  const agora = Date.now();
  if (agora - (ultimoUsoIA.get(chave) || 0) < 4000) return false;
  ultimoUsoIA.set(chave, agora);

  if (!iaConfigurada()) {
    if (agora - (ultimoAvisoIASemChave.get(chatId) || 0) > 10 * 60 * 1000) {
      ultimoAvisoIASemChave.set(chatId, agora);
      await sock.sendMessage(chatId, {
        text: '👻 Quero conversar, mas minha IA ainda não foi ligada pelo mestre. Os comandos continuam funcionando normalmente.',
      }, { quoted: msg }).catch(() => {});
    }
    return true;
  }

  const entradaAnterior = historicoIA.get(chave);
  const historico = entradaAnterior && agora - entradaAnterior.atualizadoEm < 2 * 60 * 60 * 1000
    ? entradaAnterior.mensagens
    : [];

  try {
    await sock.sendPresenceUpdate?.('composing', chatId).catch(() => {});
    const resposta = await responderComIA({
      texto: textoUsuario,
      historico,
      nome,
      papel,
      prefixo: PREFIXO,
      ehGrupo: ehGrupoMsg,
      nomeSubdona: CONFIG.nomeSubdona || '',
    });
    await sock.sendMessage(chatId, { text: resposta.texto }, { quoted: msg });
    historicoIA.set(chave, {
      atualizadoEm: Date.now(),
      mensagens: [
        ...historico,
        { role: 'user', content: textoUsuario },
        { role: 'assistant', content: resposta.texto },
      ].slice(-8),
    });
    if (historicoIA.size > 200) {
      const maisAntiga = [...historicoIA.entries()].sort((a, b) => a[1].atualizadoEm - b[1].atualizadoEm)[0]?.[0];
      if (maisAntiga) historicoIA.delete(maisAntiga);
    }
  } catch (erro) {
    console.error('Erro na IA da Sants:', erro.message);
    const frases = [
      '👻 Minha cabecinha de fantasma travou agora. Tenta de novo daqui a pouquinho?',
      '🕯️ A lanterna piscou e eu perdi o fio da conversa. Manda de novo?',
      '👻 Deu um nó no meu pensamento agora. Tenta outra vez?',
    ];
    await sock.sendMessage(chatId, {
      text: frases[Math.floor(Math.random() * frases.length)],
    }, { quoted: msg }).catch(() => {});
  } finally {
    await sock.sendPresenceUpdate?.('paused', chatId).catch(() => {});
  }
  return true;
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

// Brincadeiras ativas? No privado sempre sim; no grupo, conforme
// o !brincadeiras on/off do grupo.
function brincadeirasAtivas(chatId) {
  if (!ehGrupo(chatId)) return true;
  return configGrupo(chatId).brincadeiras !== false;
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
    // WhatsApp quer figurinha 512x512 e leve (até ~100 KB): quadro
    // quadrado com fundo transparente e qualidade caindo até caber.
    // Sem isso, foto detalhada vira figurinha cinza que não abre.
    let menor = null;
    for (const qualidade of [80, 60, 40, 25]) {
      const webp = await sharp(buffer)
        .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: qualidade })
        .toBuffer();
      menor = webp;
      if (webp.length <= 100 * 1024) return webp;
    }
    return menor;
  } catch {}
  try {
    const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const tmpIn = path.join(__dirname, `.sticker-${sufixo}.jpg`);
    const tmpOut = path.join(__dirname, `.sticker-${sufixo}.webp`);
    fs.writeFileSync(tmpIn, buffer);
    try {
      await execFileAsync('ffmpeg', [
        '-y', '-i', tmpIn,
        '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0', '-quality', '60',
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

/**
 * Converte um buffer de vídeo (até 10 segundos) para webp animado
 * 512x512 (figurinha animada). Usa ffmpeg com tentativas de qualidade
 * decrescente para tentar ficar abaixo de 500 KB, limite do WhatsApp
 * para figurinhas animadas. Devolve null se o ffmpeg falhar.
 */
async function converterVideoParaSticker(buffer) {
  const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const tmpIn = path.join(__dirname, `.sticker-video-${sufixo}.mp4`);
  const tmpOut = path.join(__dirname, `.sticker-video-${sufixo}.webp`);
  fs.writeFileSync(tmpIn, buffer);
  try {
    for (const [fps, qualidade] of [[15, 75], [12, 60], [10, 50]]) {
      try {
        await execFileAsync('ffmpeg', [
          '-y', '-i', tmpIn, '-t', '10',
          '-vf', `scale=512:512:force_original_aspect_ratio=decrease,fps=${fps},pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0`,
          '-loop', '0', '-c:v', 'libwebp', '-lossless', '0',
          '-q:v', String(qualidade), '-preset', 'default',
          '-an', '-vsync', '0', tmpOut,
        ]);
        const out = fs.readFileSync(tmpOut);
        if (out.length <= 500 * 1024) return out;
      } catch {}
    }
    // Nenhuma tentativa ficou abaixo de 500 KB: devolve a última
    // mesmo assim (o WhatsApp pode aceitar; melhor que nada).
    try { return fs.readFileSync(tmpOut); } catch { return null; }
  } finally {
    try { fs.unlinkSync(tmpIn); } catch {}
    try { fs.unlinkSync(tmpOut); } catch {}
  }
}

/**
 * Escreve o nome do pack e o autor no EXIF de um webp de figurinha.
 * O Baileys 7 NÃO grava EXIF: os campos packname/author do sendMessage
 * são ignorados (não existem no código do Baileys 7.1.0) — por isso o
 * `take` não trocava o nome. O bot grava o EXIF ele mesmo antes de
 * mandar a figurinha. Se o buffer não for webp, devolve ele intacto.
 * O EXIF antigo (da figurinha original) é substituído, não duplicado.
 */
function escreverExifFigurinha(buffer, packname, author) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return buffer;
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') return buffer;
  const json = JSON.stringify({
    'sticker-pack-id': `sants-bot-${String(packname).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pack'}`,
    'sticker-pack-name': packname,
    'sticker-pack-publisher': author,
    'android-app-store-link': 'https://play.google.com/store/apps/details?id=com.whatsapp',
    'ios-app-store-link': 'https://apps.apple.com/app/whatsapp-messenger/id310633997',
  });
  const jsonBuf = Buffer.from(json, 'utf8');
  // Cabeçalho TIFF do EXIF (22 bytes; bytes 14-17 = tamanho do JSON).
  const cabecalho = Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
  cabecalho.writeUInt32LE(jsonBuf.length, 14);
  const dadosExif = Buffer.concat([cabecalho, jsonBuf]);
  const chunkExif = Buffer.alloc(8 + dadosExif.length + (dadosExif.length % 2));
  chunkExif.write('EXIF', 0, 'ascii');
  chunkExif.writeUInt32LE(dadosExif.length, 4);
  dadosExif.copy(chunkExif, 8);
  // Percorre os chunks: descarta EXIF antigo e insere o novo depois
  // do VP8X (ou depois do primeiro chunk, se não houver VP8X).
  const partes = [buffer.subarray(0, 12)];
  let offset = 12;
  let inserido = false;
  while (offset + 8 <= buffer.length) {
    const tag = buffer.toString('ascii', offset, offset + 4);
    const tamanho = buffer.readUInt32LE(offset + 4);
    const fim = offset + 8 + tamanho + (tamanho % 2);
    if (tag === 'EXIF') { offset = fim; continue; }
    partes.push(buffer.subarray(offset, Math.min(fim, buffer.length)));
    if (!inserido && tag === 'VP8X') { partes.push(chunkExif); inserido = true; }
    offset = fim;
  }
  // WebP simples (só VP8/VP8L, sem VP8X) não aceita chunk EXIF:
  // inserir corrompe o arquivo e a figurinha fica cinza no WhatsApp.
  // Nesse caso devolve o original (sem nome, mas aparecendo).
  if (!inserido) return buffer;
  const saida = Buffer.concat(partes);
  saida.writeUInt32LE(saida.length - 8, 4); // tamanho do RIFF
  return saida;
}

// GIFs de anime para as ações (!beijo, !tapa...): categoria da API
// gratuita nekos.best (sem chave) para cada ação que tem equivalente.
// O !foda usa 'kabedon' (encurralar na parede, clássico romântico de
// anime) — o mais perto sem ser explícito.
const GIF_ACAO = {
  tapa: 'slap', carinho: 'pat', cafune: 'pat', chutar: 'kick',
  acenar: 'wave', dancar: 'dance', morder: 'bite', atirar: 'shoot',
  beliscar: 'poke', abracar: 'hug', beijo: 'kiss', soco: 'punch',
  piscada: 'wink', cutucar: 'poke', comer: 'feed', voadora: 'kick',
  tomate: 'yeet', aplaudir: 'clap', matar: 'shoot', rasteira: 'kick',
  puxarorelha: 'bonk', ovo: 'yeet', foda: 'kabedon', foda2: 'kabedon', foda3: 'kabedon',
  esfregar: 'kabedon',
  // Medidor !puta também vai com GIF (piscadinha, sem ser explícito).
  puta: 'wink',
};

// Cache de GIFs convertidos: 3 por categoria, em disco (gifs-cache/).
// A primeira vez de cada ação baixa e converte (lento); as próximas
// usam o cache e saem na hora. O cache sobrevive a reinícios do bot.
const PASTA_CACHE_GIF = path.join(__dirname, 'gifs-cache');
const PASTA_GIF_CUSTOM = path.join(__dirname, 'gifs-custom');
const CACHE_GIF_POR_CATEGORIA = 3;

/** Lê um GIF do cache (vídeo + miniatura) ou null. */
function lerCacheGif(categoria) {
  const slots = [0, 1, 2]
    .map((n) => ({
      video: path.join(PASTA_CACHE_GIF, `${categoria}-${n}.mp4`),
      thumb: path.join(PASTA_CACHE_GIF, `${categoria}-${n}.jpg`),
    }))
    .filter((s) => {
      try { return fs.statSync(s.video).size > 0; } catch { return false; }
    });
  if (!slots.length) return null;
  const escolhido = slots[Math.floor(Math.random() * slots.length)];
  try {
    const video = fs.readFileSync(escolhido.video);
    let thumb = null;
    try { thumb = fs.readFileSync(escolhido.thumb); } catch {}
    return { video, thumb };
  } catch { return null; }
}

/** Guarda um GIF convertido no cache (gira os 3 slots da categoria). */
function salvarCacheGif(categoria, video, thumb) {
  try {
    fs.mkdirSync(PASTA_CACHE_GIF, { recursive: true });
    const slot = Math.floor(Math.random() * CACHE_GIF_POR_CATEGORIA);
    fs.writeFileSync(path.join(PASTA_CACHE_GIF, `${categoria}-${slot}.mp4`), video);
    if (thumb) fs.writeFileSync(path.join(PASTA_CACHE_GIF, `${categoria}-${slot}.jpg`), thumb);
  } catch {}
}

/**
 * Busca um GIF de anime para uma ação e converte para MP4 (formato que
 * o WhatsApp usa para GIFs) com uma miniatura JPEG, para a prévia
 * aparecer na hora. Devolve { video, thumb } ou null.
 * Se a API ou a conversão falhar (ou a ação não tiver GIF), o handler
 * manda só o texto — a brincadeira nunca quebra por causa do GIF.
 */
async function buscarGifAcao(comando) {
  // GIF personalizado do dono (!setgif) tem prioridade sobre a API.
  try {
    const videoCustom = path.join(PASTA_GIF_CUSTOM, `${comando}.mp4`);
    if (fs.statSync(videoCustom).size > 0) {
      let thumbCustom = null;
      try { thumbCustom = fs.readFileSync(path.join(PASTA_GIF_CUSTOM, `${comando}.jpg`)); } catch {}
      return { video: fs.readFileSync(videoCustom), thumb: thumbCustom };
    }
  } catch {}
  const categoria = GIF_ACAO[comando];
  if (!categoria) return null;
  // Cache: se já tem um GIF convertido dessa categoria, usa direto.
  const emCache = lerCacheGif(categoria);
  if (emCache) return emCache;
  const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const tmpGif = path.join(__dirname, `.gif-acao-${sufixo}.gif`);
  const tmpMp4 = path.join(__dirname, `.gif-acao-${sufixo}.mp4`);
  const tmpThumb = path.join(__dirname, `.gif-acao-${sufixo}.jpg`);
  try {
    const res = await fetch(`https://nekos.best/api/v2/${categoria}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const dados = await res.json();
    const url = dados?.results?.[0]?.url;
    if (!url) return null;
    const gif = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!gif.ok) return null;
    const buf = Buffer.from(await gif.arrayBuffer());
    if (!buf.length || buf.length > 16 * 1024 * 1024) return null;
    fs.writeFileSync(tmpGif, buf);
    // GIF cru não toca no WhatsApp: converte para MP4 (H.264) e tira
    // uma miniatura do primeiro quadro para a prévia não ficar borrada.
    await execFileAsync('ffmpeg', [
      '-y', '-i', tmpGif,
      '-movflags', 'faststart', '-pix_fmt', 'yuv420p',
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-an', tmpMp4,
    ]);
    const video = fs.readFileSync(tmpMp4);
    if (!video.length || video.length > 16 * 1024 * 1024) return null;
    let thumb = null;
    try {
      await execFileAsync('ffmpeg', ['-y', '-i', tmpMp4, '-vframes', '1', '-q:v', '5', tmpThumb]);
      thumb = fs.readFileSync(tmpThumb);
    } catch {}
    salvarCacheGif(categoria, video, thumb);
    return { video, thumb };
  } catch { return null; }
  finally {
    try { fs.unlinkSync(tmpGif); } catch {}
    try { fs.unlinkSync(tmpMp4); } catch {}
    try { fs.unlinkSync(tmpThumb); } catch {}
  }
}

// ---------------------------------------------------------------------------
// Figurinha com som (sound sticker) — formato novo do WhatsApp (nov/2026).
//
// O WhatsApp representa a figurinha sonora como uma StickerMessage que
// carrega uma AudioMessage no campo 26, embrulhada num FutureProofMessage
// no campo 134 de Message:
//
//   Message
//    └─ 134 FutureProofMessage
//         └─ 1 Message
//              └─ 26 StickerMessage (WebP animado)
//                   └─ 26 AudioMessage (Ogg/Opus + streamingSidecar)
//
// Esses campos não existem no protobuf do Baileys 7.1.0, então os bytes
// são montados aqui e anexados por um encoder adaptado (ver
// https://github.com/WhiskeySockets/Baileys/issues/2932 e o bot de
// referência https://github.com/coelhobugado/whatsapp-figurinhas-com-som).
// O formato vem de engenharia reversa e pode mudar em versões futuras
// do WhatsApp. Se o envio com som falhar, o bot manda a figurinha
// animada sem som (fallback).
const SOUND_STICKER_BYTES = Symbol.for('sants-bot.figsom.wrapper');
const CAMPO_STICKER = 26;        // Message.stickerMessage
const CAMPO_STICKER_AUDIO = 26;  // StickerMessage.<áudio>, ausente no proto do Baileys
const CAMPO_SOM_WRAPPER = 134;   // Message.<FutureProof da fig sonora>, ausente no proto
const CAMPO_FUTURE_PROOF = 1;
const SIDECAR_CHUNK = 64 * 1024;

function varintProto(valor) {
  const bytes = [];
  do {
    let byte = valor % 128;
    valor = Math.floor(valor / 128);
    if (valor) byte |= 0x80;
    bytes.push(byte);
  } while (valor);
  return Buffer.from(bytes);
}

/** Campo protobuf do tipo "length-delimited" (wire type 2). */
function campoLengthProto(campo, payload) {
  return Buffer.concat([varintProto(campo * 8 + 2), varintProto(payload.length), payload]);
}

/** Bytes do FutureProofMessage que vai no campo 134. */
function montarWrapperFigSom(sticker, audio) {
  const stickerBytes = Buffer.concat([
    proto.Message.StickerMessage.encode(sticker).finish(),
    campoLengthProto(CAMPO_STICKER_AUDIO, proto.Message.AudioMessage.encode(audio).finish()),
  ]);
  const innerMessage = campoLengthProto(CAMPO_STICKER, stickerBytes);
  return campoLengthProto(CAMPO_FUTURE_PROOF, innerMessage);
}

let encoderFigSomInstalado = false;
/**
 * Troca `proto.Message.encode` por uma versão que, para mensagens
 * marcadas, envia o envelope 134 no lugar do campo 26. As demais
 * mensagens passam direto pelo original. O Baileys chama essa função
 * também ao copiar a mensagem para os outros aparelhos do remetente
 * (deviceSentMessage), então a cópia sai no mesmo formato.
 */
function instalarEncoderFigSom() {
  if (encoderFigSomInstalado) return;
  const original = proto.Message.encode;
  const patched = function encode(message, writer) {
    const wrapper = message?.[SOUND_STICKER_BYTES];
    if (!wrapper) return original.call(proto.Message, message, writer);
    // `stickerMessage` fica no objeto só para o Baileys marcar
    // mediatype="sticker" na stanza.
    const { stickerMessage: _soParaOBaileys, ...rest } = message;
    const out = original.call(proto.Message, rest, writer);
    out.uint32(CAMPO_SOM_WRAPPER * 8 + 2).bytes(wrapper);
    return out;
  };
  proto.Message.encode = patched;
  encoderFigSomInstalado = true;
}

/** Campos "length-delimited" de primeiro nível de um protobuf: [número do campo, bytes]. */
function camposLengthProto(data) {
  const fields = [];
  let pos = 0;
  const varintAt = () => {
    let result = 0, shift = 0, byte;
    do {
      if (pos >= data.length) throw new Error('protobuf truncado');
      byte = data[pos++];
      result += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte & 0x80);
    return result;
  };
  while (pos < data.length) {
    const tag = varintAt(), field = Math.floor(tag / 8), wire = tag % 8;
    if (wire === 0) varintAt();
    else if (wire === 1) pos += 8;
    else if (wire === 5) pos += 4;
    else if (wire === 2) { const size = varintAt(); fields.push([field, data.subarray(pos, pos + size)]); pos += size; }
    else throw new Error(`tipo de campo ${wire} não suportado`);
    if (pos > data.length) throw new Error('protobuf truncado');
  }
  return fields;
}

const campoBytesProto = (data, campo) => camposLengthProto(data).find(([n]) => n === campo)?.[1];

/** Lê o envelope 134 → 1 → 26 (figurinha) → 26 (áudio) de uma Message. Undefined se não for figurinha com som. */
function lerFigSom(message) {
  try {
    const wrapper = campoBytesProto(message, CAMPO_SOM_WRAPPER);
    const inner = wrapper && campoBytesProto(wrapper, CAMPO_FUTURE_PROOF);
    const stickerBytes = inner && campoBytesProto(inner, CAMPO_STICKER);
    if (!stickerBytes) return undefined;
    const audioBytes = campoBytesProto(stickerBytes, CAMPO_STICKER_AUDIO);
    return {
      sticker: proto.Message.StickerMessage.decode(stickerBytes),
      audio: audioBytes ? proto.Message.AudioMessage.decode(audioBytes) : undefined,
    };
  } catch { return undefined; }
}

/** Bytes da tag do campo 134 tipo 2: procura rápida antes de ler os campos. */
const TAG_SOM = Buffer.from([0xb2, 0x08]);
let decoderFigSomInstalado = false;
/**
 * O Baileys joga fora os campos que não conhece, então uma figurinha
 * com som RECEBIDA chegaria vazia. Este decoder adaptado lê o envelope
 * 134 antes que ele se perca e devolve a mensagem como uma figurinha
 * comum (`stickerMessage`), com o áudio guardado nela. As demais
 * mensagens saem exatamente como antes.
 */
function instalarDecoderFigSom() {
  if (decoderFigSomInstalado) return;
  const original = proto.Message.decode;
  const patched = function decode(...args) {
    const [source, length] = args;
    let bytes;
    if (source instanceof Uint8Array) bytes = source;
    else if (source && typeof length === 'number') bytes = source.buf.subarray(source.pos, source.pos + length);
    const message = original.apply(proto.Message, args);
    if (bytes && !message.stickerMessage && Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).indexOf(TAG_SOM) >= 0) {
      const sound = lerFigSom(bytes);
      if (sound) {
        if (sound.audio) sound.sticker.soundStickerAudio = sound.audio;
        message.stickerMessage = sound.sticker;
      }
    }
    return message;
  };
  proto.Message.decode = patched;
  decoderFigSomInstalado = true;
}

/**
 * streamingSidecar do áudio: um HMAC-SHA256 truncado em 10 bytes para
 * cada bloco de 64 KiB do arquivo cifrado, encadeado com os 16 bytes
 * anteriores (o IV, no primeiro bloco). Refaz a cifragem com a mesma
 * mediaKey do upload e confere o hash antes de confiar no resultado.
 */
async function criarSidecarAudio(audio, mediaKey, fileEncSha256) {
  const { iv, cipherKey, macKey } = await getMediaKeys(Buffer.from(mediaKey), 'audio');
  if (!iv || !cipherKey || !macKey) throw new Error('Não consegui derivar as chaves do áudio.');
  const cipher = crypto.createCipheriv('aes-256-cbc', cipherKey, iv);
  const encrypted = Buffer.concat([cipher.update(audio), cipher.final()]);
  const mac = crypto.createHmac('sha256', macKey).update(iv).update(encrypted).digest().subarray(0, 10);
  const hash = crypto.createHash('sha256').update(encrypted).update(mac).digest();
  if (hash.length !== fileEncSha256.length || !crypto.timingSafeEqual(hash, Buffer.from(fileEncSha256)))
    throw new Error('O áudio cifrado não confere com o que foi enviado ao servidor.');
  const parts = [];
  for (let start = 0; start < encrypted.length; start += SIDECAR_CHUNK) {
    const previous = start === 0 ? iv : encrypted.subarray(start - 16, start);
    const chunk = encrypted.subarray(start, start + SIDECAR_CHUNK);
    parts.push(crypto.createHmac('sha256', macKey).update(previous).update(chunk).digest().subarray(0, 10));
  }
  return Buffer.concat(parts);
}

/**
 * Converte o áudio de um vídeo para Ogg/Opus mono 48 kHz (formato que
 * a figurinha com som exige), com no máximo 10 segundos. Tenta
 * bitrates decrescentes para ficar abaixo de 1 MB. Devolve null se o
 * vídeo não tiver áudio ou se o ffmpeg falhar.
 */
async function converterAudioParaOgg(buffer) {
  const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const tmpIn = path.join(__dirname, `.figsom-${sufixo}.mp4`);
  const tmpOut = path.join(__dirname, `.figsom-${sufixo}.ogg`);
  fs.writeFileSync(tmpIn, buffer);
  try {
    for (const bitrate of [64, 48, 32]) {
      try {
        await execFileAsync('ffmpeg', [
          '-y', '-i', tmpIn, '-t', '10',
          '-vn', '-map', '0:a:0',
          '-c:a', 'libopus', '-ac', '1', '-ar', '48000',
          '-b:a', `${bitrate}k`, tmpOut,
        ]);
        const out = fs.readFileSync(tmpOut);
        if (out.length > 0 && out.length <= 1000000) return out;
      } catch {}
    }
    try { return fs.readFileSync(tmpOut); } catch { return null; }
  } finally {
    try { fs.unlinkSync(tmpIn); } catch {}
    try { fs.unlinkSync(tmpOut); } catch {}
  }
}

/** Duração real (ms) de um Ogg/Opus, medida com ffprobe. null se não der para medir. */
async function duracaoOggMs(ogg) {
  const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const tmp = path.join(__dirname, `.figsom-dur-${sufixo}.ogg`);
  fs.writeFileSync(tmp, ogg);
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1', tmp,
    ]);
    const s = parseFloat(stdout.trim());
    return Number.isFinite(s) && s > 0 ? Math.round(s * 1000) : null;
  } catch {
    return null;
  } finally {
    try { fs.unlinkSync(tmp); } catch {}
  }
}

/** Sobe o áudio da figurinha (com o streamingSidecar). */
async function subirAudioFigSom(sock, audio) {
  // A duração que vai no AudioMessage é a do Ogg gerado, medida de verdade —
  // a duração do vídeo pode não bater com a do áudio (ex.: vídeo sem som no
  // começo/fim, ou metadado ausente), e o WhatsApp falha ao tocar quando não bate.
  const duracaoMs = (await duracaoOggMs(audio)) ?? 1000;
  const segundos = Math.max(1, Math.round(duracaoMs / 1000));
  const sound = await prepareWAMessageMedia(
    { audio, mimetype: 'audio/ogg; codecs=opus', seconds: segundos },
    { upload: sock.waUploadToServer, mediaUploadTimeoutMs: 60000 },
  );
  const audioMessage = sound.audioMessage;
  if (!audioMessage?.mediaKey || !audioMessage.fileEncSha256) throw new Error('Falha ao preparar o áudio da figurinha.');
  audioMessage.seconds = segundos;
  audioMessage.streamingSidecar = await criarSidecarAudio(audio, audioMessage.mediaKey, audioMessage.fileEncSha256);
  return audioMessage;
}

/**
 * Faz upload das duas mídias (ao mesmo tempo), monta a mensagem sonora
 * e envia. Devolve o id da mensagem enviada.
 */
async function enviarFigSom(sock, chatId, { sticker, audio, citado }) {
  if (!sock.user?.id) throw new Error('Socket ainda não autenticado.');
  const [visual, audioMessage] = await Promise.all([
    prepareWAMessageMedia(
      { sticker, isAnimated: true, width: 512, height: 512 },
      { upload: sock.waUploadToServer, mediaUploadTimeoutMs: 60000 },
    ),
    subirAudioFigSom(sock, audio),
  ]);
  if (!visual.stickerMessage) throw new Error('Falha ao preparar as mídias da figurinha.');
  // audioMessage.seconds já vem com a duração real do Ogg (medida em subirAudioFigSom).

  const message = generateWAMessageFromContent(chatId, visual, { userJid: sock.user.id, quoted: citado });
  const content = message.message;
  if (!content?.stickerMessage || !message.key.id) throw new Error('Falha ao montar a mensagem.');
  content.stickerMessage.isAnimated = true;
  content[SOUND_STICKER_BYTES] = montarWrapperFigSom(content.stickerMessage, audioMessage);

  instalarEncoderFigSom();
  await sock.relayMessage(chatId, content, { messageId: message.key.id });
  return message.key.id;
}

/** Extrai o alvo de um comando de moderação: @mencionado ou mensagem citada. */
function extrairAlvo(msg, partes) {
  const m = msg.message || {};
  // Ao responder uma imagem ou vídeo, o contextInfo fica dentro da
  // imageMessage/videoMessage — não só na extendedTextMessage.
  const ctx =
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    m.stickerMessage?.contextInfo;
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
  // Figurinha com som: instala os patches do proto (encoder para enviar
  // e decoder para receber) antes de qualquer mensagem passar por aqui.
  instalarEncoderFigSom();
  instalarDecoderFigSom();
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
      console.log(`   Prefixo: ${PREFIXO}   |   Comandos: !menu, !menuadm, !brincadeiras, !menudono, !ping, !figurinha, !roll, !dado, !ppt, !quiz, !todos, !regras, !kick, !promover, !play, !fechargp, !abrirgp   |   Sem prefixo: D, S, take, ban, play, fechar gp, abrir gp`);
      // Reativa as programações de fechar/abrir (!tempo-pg) salvas.
      agendarTempoPg(sock);
      agendarAvisosAluguel(sock);
      agendarLembretes(sock);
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
  // Entrada/saída de membros: boas-vindas (!welcome) e expulsão de
  // quem está na blacklist do grupo ao entrar.
  sock.ev.on('group-participants.update', async ({ id, participants, action, author }) => {
    const cfg = configGrupo(id);
    try {
      // Anti-roubo do grupo (!antiroubo on): só o dono/subdona mexe nos
      // admins. Se outro admin promover/rebaixar alguém, a Sants desfaz;
      // se tentarem remover o dono/subdona/a Sants, ela coloca de volta.
      if (cfg.antiroubo && author) {
        const idsBotAR = [sock.user?.id, sock.user?.lid].filter(Boolean);
        const autorProtegido = ehDono(author) || ehSubdono(author)
          || idsBotAR.some((idBot) => mesmoJid(author, idBot));
        // Se rebaixarem a própria Sants sem autorização, ela não consegue
        // se promover de volta (o WhatsApp exige admin para isso): avisa
        // o mestre no PV na hora para ele devolver o admin dela.
        const botRebaixada = action === 'demote' && participants.some((p) =>
          jidsDoParticipante(p).some((j) => idsBotAR.some((idBot) => mesmoJid(j, idBot))));
        if (!autorProtegido && botRebaixada && CONFIG.dono) {
          let nomeGrupoAR = id;
          try { nomeGrupoAR = (await sock.groupMetadata(id)).subject || id; } catch {}
          await sock.sendMessage(CONFIG.dono, {
            text: `🚨 *Anti-roubo, mestre!* @${String(author).split('@')[0]} me rebaixou no grupo "${nomeGrupoAR}" sem autorização. Me coloca de admin de novo para eu continuar protegendo o grupo.`,
            mentions: [author],
          }).catch(() => {});
          await sock.sendMessage(id, {
            text: `🛡️ *Anti-roubo:* @${String(author).split('@')[0]} me rebaixou sem autorização. Já avisei meu mestre.`,
            mentions: [author],
          }).catch(() => {});
          return;
        }
        if (!autorProtegido && (action === 'promote' || action === 'demote')) {
          const alvos = participants.map((p) => jidDoParticipante(p)).filter(Boolean);
          if (alvos.length) {
            await sock.groupParticipantsUpdate(id, alvos, action === 'promote' ? 'demote' : 'promote').catch(() => {});
            // Quem rebaixa admin sem autorização perde o próprio admin.
            if (action === 'demote') {
              await sock.groupParticipantsUpdate(id, [author], 'demote').catch(() => {});
            }
            await sock.sendMessage(id, {
              text: action === 'demote'
                ? `🛡️ *Anti-roubo:* @${String(author).split('@')[0]} tentou rebaixar um admin sem autorização. Devolvi o admin de quem foi rebaixado e tirei o admin de quem fez isso. Só o dono e a subdona mexem nos admins deste grupo.`
                : `🛡️ *Anti-roubo:* @${String(author).split('@')[0]} tentou promover alguém sem autorização e eu desfiz. Só o dono e a subdona mexem nos admins deste grupo.`,
              mentions: [author, ...alvos],
            }).catch(() => {});
          }
          return;
        }
        if (!autorProtegido && action === 'remove') {
          const paraVoltar = [];
          for (const p of participants) {
            const jid = jidDoParticipante(p);
            if (!jid) continue;
            const ehBotAR = jidsDoParticipante(p).some((j) => idsBotAR.some((idBot) => mesmoJid(j, idBot)));
            if (ehBotAR || (await motivoProtegidoParticipante(sock, p))) paraVoltar.push(jid);
          }
          if (paraVoltar.length) {
            await sock.groupParticipantsUpdate(id, paraVoltar, 'add').catch(() => {});
            await sock.sendMessage(id, {
              text: `🛡️ *Anti-roubo:* @${String(author).split('@')[0]} tentou remover quem protege o grupo e eu coloquei de volta.`,
              mentions: [author],
            }).catch(() => {});
          }
        }
      }
      if (action === 'add') {
        // Se a própria Sants acabou de entrar e o aluguel é obrigatório,
        // avisa que o grupo precisa de aluguel ativo para ela funcionar.
        const idsBot = [sock.user?.id, sock.user?.lid].filter(Boolean);
        const botEntrou = participants.some((p) =>
          jidsDoParticipante(p).some((jid) => idsBot.some((id) => mesmoJid(jid, id))));
        if (botEntrou && CONFIG.aluguelObrigatorio && !aluguelAtivo(cfg.aluguel)) {
          await sock.sendMessage(id, {
            text: `👻 Oi! Eu sou a Sants. Neste grupo eu funciono com aluguel ativo. Para ativar ou renovar, fale com o dono. Veja quem é com ${PREFIXO}dono e o status com ${PREFIXO}aluguel.`,
          }).catch(() => {});
        }
        // O dono/subdona nunca é expulso por blacklist.
        const paraRemover = [];
        for (const p of participants) {
          const jids = jidsDoParticipante(p);
          const naBlacklist = jids.some((j) => cfg.blacklist.includes(j));
          if (naBlacklist && !(await motivoProtegidoParticipante(sock, p))) {
            const jid = jidDoParticipante(p);
            if (jid) paraRemover.push(jid);
          }
        }
        if (paraRemover.length > 0) {
          await sock.groupParticipantsUpdate(id, paraRemover, 'remove');
        }
        // Saudação especial quando o dono ou uma subdona entra no grupo.
        const protegidos = new Set();
        for (const p of participants) {
          const tipo = await motivoProtegidoParticipante(sock, p);
          const jid = jidDoParticipante(p);
          if (!jid) continue;
          if (tipo === 'dono') {
            protegidos.add(jid);
            await sock.sendMessage(id, { text: textoChegadaDona(jid), mentions: [jid] });
          } else if (tipo === 'subdona') {
            protegidos.add(jid);
            await sock.sendMessage(id, { text: textoChegadaSubdona(jid), mentions: [jid] });
          }
        }
        if (cfg.welcome) {
          const novos = [];
          for (const p of participants) {
            const jid = jidDoParticipante(p);
            if (!jid) continue;
            const naBlacklist = jidsDoParticipante(p).some((j) => cfg.blacklist.includes(j));
            const ehBot = jidsDoParticipante(p).some((j) => idsBot.some((id) => mesmoJid(j, id)));
            if (!naBlacklist && !protegidos.has(jid) && !ehBot) novos.push(jid);
          }
          if (novos.length > 0) {
            await sock.sendMessage(id, {
              text: cfg.welcomeTexto
                ? cfg.welcomeTexto.replace(/@user/g, novos.map((j) => `@${j.split('@')[0]}`).join(' '))
                : textoBemVindo(novos, PREFIXO),
              mentions: novos,
            });
          }
        }
      } else if (action === 'remove') {
        // Despedida quando o dono ou uma subdona sai do grupo.
        // Membro comum: despedida genérica (!despedida), só quando a
        // pessoa saiu por conta própria — se foi expulsa, a mensagem
        // do kick já cobre a saída (author = quem removeu).
        for (const p of participants) {
          const tipo = await motivoProtegidoParticipante(sock, p);
          const jid = jidDoParticipante(p);
          if (!jid) continue;
          if (tipo === 'dono') {
            await sock.sendMessage(id, { text: textoSaidaDona(jid), mentions: [jid] });
          } else if (tipo === 'subdona') {
            await sock.sendMessage(id, { text: textoSaidaSubdona(jid), mentions: [jid] });
          } else if (cfg.despedida && (!author || jidsDoParticipante(p).includes(author))) {
            await sock.sendMessage(id, {
              text: cfg.despedidaTexto
                ? cfg.despedidaTexto.replace(/@user/g, `@${jid.split('@')[0]}`)
                : textoDespedida(jid),
              mentions: [jid],
            });
          }
        }
      }
    } catch {}
  });

  // Anti-delete: quando alguém apaga uma mensagem num grupo com
  // !antidelete on, a Sants mostra o que era (texto ou mídia em cache).
  sock.ev.on('messages.update', async (updates) => {
    for (const { key, update } of updates || []) {
      try {
        if (!key?.remoteJid?.endsWith('@g.us')) continue;
        if (update?.messageStubType !== 1 && update?.messageStubType !== 'REVOKE') continue;
        const cfg = configGrupo(key.remoteJid);
        if (!cfg.antidelete) continue;
        const salva = cacheMensagens.get(`${key.remoteJid}:${key.id}`);
        if (!salva) continue;
        cacheMensagens.delete(`${key.remoteJid}:${key.id}`);
        const quem = `@${String(salva.remetente).split('@')[0]}`;
        if (salva.buffer && salva.tipoMidia) {
          await sock.sendMessage(key.remoteJid, {
            [salva.tipoMidia]: salva.buffer,
            caption: `🕵️ ${quem} apagou esta mídia.`,
            mentions: [salva.remetente],
          });
        } else if (salva.texto) {
          await sock.sendMessage(key.remoteJid, {
            text: `🕵️ ${quem} apagou esta mensagem:\n\n${salva.texto}`,
            mentions: [salva.remetente],
          });
        }
      } catch {}
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    // Auto-visualizar (!visualizar on): marca mensagens e status como
    // vistos para não acumular notificação no número da Sants.
    if (CONFIG.autoVisualizar) {
      const chaves = (messages || [])
        .filter((m) => m?.message && !m.key.fromMe && m.key.remoteJid)
        .map((m) => m.key);
      if (chaves.length) sock.readMessages(chaves).catch(() => {});
    }
    for (const m of messages || []) {
      if (m?.key?.remoteJid?.endsWith('@g.us') && m.key.id) {
        const lista = chavesRecentesGrupo.get(m.key.remoteJid) || [];
        lista.push(m.key);
        while (lista.length > 200) lista.shift();
        chavesRecentesGrupo.set(m.key.remoteJid, lista);
      }
    }
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    if (msg.key.remoteJid === 'status@broadcast') return;

    const chatId = msg.key.remoteJid; // conversa (grupo ou privado)
    const remetente = msg.key.participant || chatId; // quem enviou
    // Baileys 7: o remetente pode vir como LID (@lid) e o número de
    // telefone fica no campo alternativo (participantAlt / remoteJidAlt).
    // O dono/subdona pode estar salvo com o número — por isso as
    // verificações de dono consideram as duas formas.
    const remetenteAlt = msg.key.participantAlt || msg.key.remoteJidAlt || null;
    const souDono = ehDono(remetente) || (remetenteAlt ? ehDono(remetenteAlt) : false);
    const souDonoOuSub =
      souDono || ehSubdono(remetente) || (remetenteAlt ? ehSubdono(remetenteAlt) : false);
    // Grupo banido (!bangp): as pessoas do grupo ficam banidas de usar
    // o bot — só o dono continua usando (inclusive !unbangp de dentro
    // do próprio grupo para desbanir).
    if (chatId.endsWith('@g.us') && (CONFIG.gruposBanidos || []).includes(chatId) && !souDono) return;
    // Aprende o LID do dono/subdona: quando ele manda mensagem, o
    // remetente vem como LID e o número no campo alternativo. Guardar
    // o LID permite reconhecer o dono quando ele entra/sai de um grupo
    // (o evento de entrar/sair só traz o LID, sem o número).
    // O LID do número principal vai para donoLid; o LID de outro
    // número do dono (!adddono) vai para donoExtras — nunca misturar.
    if (remetente.endsWith('@lid') && remetenteAlt) {
      if (souDono && remetenteAlt === CONFIG.dono && CONFIG.donoLid !== remetente) {
        CONFIG.donoLid = remetente;
        salvarConfig();
      } else if (souDono && ehDono(remetenteAlt) && !(CONFIG.donoExtras || []).includes(remetente)) {
        CONFIG.donoExtras.push(remetente);
        salvarConfig();
      } else if (!souDono && ehSubdono(remetenteAlt) && !(CONFIG.subdonosLid || []).includes(remetente)) {
        CONFIG.subdonosLid.push(remetente);
        salvarConfig();
      }
    }
    // Poder de admin da bot: o dono/subdono manda na bot mesmo sem ser
    // admin do grupo no WhatsApp — vale para !kick, !todos, !promover,
    // fechar/abrir grupo, ban com figurinha e todos os comandos que
    // pedem admin do grupo. Limite do WhatsApp (não da bot): expulsar,
    // apagar mensagem, promover e fechar/abrir o grupo só funcionam se
    // A BOT for admin do grupo — o cargo do dono no grupo não muda isso.
    const ehAdminOuDono = (participantes) => souDonoOuSub || ehAdmin(participantes, remetente);

    // ------------------------------------------------------------------
    // Proteção do grupo (antes dos comandos): mutes, blacklist, anti-link,
    // anti-pay, anti-fantasma, anti-palavrão e anti view-once.
    // Só vale em grupo; admins e dono/subdona são isentos das exclusões.
    // ------------------------------------------------------------------
    const ehGrupoMsg = ehGrupo(chatId);
    // Modo PV só dono (!modopv on): no privado, ela ignora em silêncio
    // quem não é dono/subdona — comandos e conversa com IA.
    if (!ehGrupoMsg && CONFIG.pvSoDono && !souDonoOuSub) return;
    const texto = extrairTexto(msg);
    // Com prefixo (!) ou sem prefixo (D, S, take, ban...).
    // Texto normal de conversa devolve null e o bot ignora em silêncio.
    const interpretado = interpretarComando(texto);

    // Bot desligado (!botoff): ela ignora tudo em silêncio, menos o
    // dono/subdona mandando !boton (ou !botoff/!statusbot).
    if (CONFIG.botDesligado
      && !(souDonoOuSub && ['ligar', 'desligar', 'boton', 'botoff', 'statusbot'].includes(interpretado?.comando))) {
      return;
    }

    // Aluguel manual: com o modo ligado, grupo sem aluguel ativo não usa
    // comandos, IA nem proteções. Dono/subdona sempre passam, para poder
    // ativar de dentro do grupo. Conversa normal fica em silêncio; o aviso
    // só sai quando tentam usar a Sants, no máximo 1x por minuto.
    if (ehGrupoMsg && !podeUsarGrupo({
      obrigatorio: CONFIG.aluguelObrigatorio,
      aluguel: configGrupo(chatId).aluguel,
      souDonoOuSub,
      comando: interpretado?.comando || null,
    })) {
      const ctxAluguel = contextoDaMensagem(msg);
      const idsBotAluguel = [sock.user?.id, sock.user?.lid].filter(Boolean);
      const chamouIA = !!texto && detectarChamadaIA({
        texto,
        ehGrupo: true,
        mencionadoBot: (ctxAluguel?.mentionedJid || []).some((jid) => idsBotAluguel.some((id) => mesmoJid(jid, id))),
        respondeuBot: !!ctxAluguel?.participant && idsBotAluguel.some((id) => mesmoJid(ctxAluguel.participant, id)),
      }).chamar;
      const tentouUsar = !!interpretado || !!msg.message?.stickerMessage || chamouIA;
      const agoraAluguel = Date.now();
      if (tentouUsar && agoraAluguel - (ultimoAvisoAluguelGrupo.get(chatId) || 0) > 60000) {
        ultimoAvisoAluguelGrupo.set(chatId, agoraAluguel);
        await sock.sendMessage(chatId, {
          text: textoStatusAluguel(configGrupo(chatId).aluguel, {
            obrigatorio: true,
            prefixo: PREFIXO,
          }),
        }, { quoted: msg }).catch(() => {});
      }
      return;
    }

    // XP do RPG: conversar rende XP (1x por minuto por pessoa).
    if (texto && Date.now() - (ultimoXpPorUsuario.get(remetente) || 0) > 60000) {
      ultimoXpPorUsuario.set(remetente, Date.now());
      jogadorRpg(RPG, remetente).xp += 5;
      salvarRpgThrottled();
    }
    // Cache para o anti-delete (só onde ele está ligado).
    if (ehGrupoMsg && configGrupo(chatId).antidelete && msg.key.id) {
      const tipoMidia = msg.message?.imageMessage ? 'image'
        : msg.message?.videoMessage ? 'video'
        : msg.message?.audioMessage ? 'audio'
        : msg.message?.stickerMessage ? 'sticker' : null;
      let bufferCache = null;
      if (tipoMidia) {
        try {
          bufferCache = await downloadMediaMessage(msg, 'buffer', {});
          if (bufferCache && bufferCache.length > 20 * 1024 * 1024) bufferCache = null;
        } catch {}
      }
      cacheMensagens.set(`${chatId}:${msg.key.id}`, {
        remetente, texto, tipoMidia, buffer: bufferCache,
      });
      while (cacheMensagens.size > 500) cacheMensagens.delete(cacheMensagens.keys().next().value);
    }

    const apagarAtual = async () => {
      try {
        await sock.sendMessage(chatId, {
          delete: {
            remoteJid: chatId,
            fromMe: false,
            id: msg.key.id,
            ...(remetente ? { participant: remetente } : {}),
          },
        });
        return true;
      } catch {
        return false;
      }
    };
    const avisar = (textoAviso) =>
      sock.sendMessage(chatId, { text: textoAviso, mentions: [remetente] }).catch(() => {});
    if (ehGrupoMsg) {
      const cfgGrupo = configGrupo(chatId);
      // Atividade (para o !inativos) — conta toda mensagem do grupo.
      cfgGrupo.atividade[remetente] = (cfgGrupo.atividade[remetente] || 0) + 1;
      salvarConfigThrottled();
      if (!souDonoOuSub) {
        // Anti-trava: texto gigante é apagado.
        if (cfgGrupo.antitrava && texto.length > 8000) {
          await apagarAtual();
          await avisar(`🧱 @${remetente.split('@')[0]} texto gigante/trava não é permitido aqui.`);
          return;
        }
        // Anti-spam: mais de 7 mensagens em 10 segundos = flood.
        if (cfgGrupo.antispam) {
          const chaveSpam = `${chatId}:${remetente}`;
          const agoraSpam = Date.now();
          const recentes = (historicoSpam.get(chaveSpam) || []).filter((t) => agoraSpam - t < 10000);
          recentes.push(agoraSpam);
          historicoSpam.set(chaveSpam, recentes);
          if (recentes.length > 7) {
            await apagarAtual();
            if (recentes.length === 8) {
              await avisar(`🚫 @${remetente.split('@')[0]} para de floodar o grupo!`);
            }
            return;
          }
        }
        // Mute / blacklist: a mensagem é apagada (o bot precisa ser admin).
        if (cfgGrupo.mutes.includes(remetente) || cfgGrupo.blacklist.includes(remetente)) {
          await apagarAtual();
          return;
        }
        // Anti view-once: revela foto/vídeo de visualização única.
        const vo = msg.message?.viewOnceMessage || msg.message?.viewOnceMessageV2;
        const midiaVo = vo?.message?.imageMessage || vo?.message?.videoMessage;
        if (cfgGrupo.antiviewonce && midiaVo) {
          try {
            const bufVo = await downloadMediaMessage(msg, 'buffer', {});
            if (bufVo) {
              if (vo.message.imageMessage) {
                await sock.sendMessage(chatId, {
                  image: bufVo,
                  caption: `👁️ Mídia de visualização única de @${remetente.split('@')[0]}`,
                  mentions: [remetente],
                });
              } else {
                await sock.sendMessage(chatId, {
                  video: bufVo,
                  caption: `👁️ Mídia de visualização única de @${remetente.split('@')[0]}`,
                  mentions: [remetente],
                });
              }
            }
          } catch {}
          return;
        }
        // Filtros de texto (só se a mensagem tem texto/legenda).
        const textoFiltro = extrairTexto(msg);
        const precisaChecarAdmin =
          (cfgGrupo.antilink && LINK_REGEX.test(textoFiltro)) ||
          (cfgGrupo.antipay && PAGAMENTO_REGEX.test(textoFiltro)) ||
          (cfgGrupo.antifantasma && ehMensagemFantasma(textoFiltro)) ||
          (cfgGrupo.antipalavrao && temPalavrao(textoFiltro));
        if (precisaChecarAdmin) {
          const participantes = await participantesDoGrupo(sock, chatId);
          if (!ehAdmin(participantes, remetente)) {
            if (cfgGrupo.antilink && LINK_REGEX.test(textoFiltro)) {
              if (await apagarAtual()) await avisar(`🔗 @${remetente.split('@')[0]} links não são permitidos aqui.`);
            } else if (cfgGrupo.antipay && PAGAMENTO_REGEX.test(textoFiltro)) {
              // Anti-pay bane: apaga a mensagem e expulsa quem mandou.
              // Se o bot não for admin e não conseguir expulsar, a
              // mensagem continua apagada e fica só o aviso.
              if (await apagarAtual()) {
                try {
                  await sock.groupParticipantsUpdate(chatId, [remetente], 'remove');
                  await avisar(`💸 @${remetente.split('@')[0]} foi banido por mandar mensagem de pagamento.`);
                } catch {
                  await avisar(`💸 @${remetente.split('@')[0]} mensagens de pagamento não são permitidas aqui.`);
                }
              }
            } else if (cfgGrupo.antifantasma && ehMensagemFantasma(textoFiltro)) {
              // Anti-fantasma bane: apaga a mensagem e expulsa quem mandou.
              if (await apagarAtual()) {
                try {
                  await sock.groupParticipantsUpdate(chatId, [remetente], 'remove');
                  await avisar(`👻 @${remetente.split('@')[0]} foi banido por mandar mensagem invisível.`);
                } catch {
                  await avisar(`👻 @${remetente.split('@')[0]} mensagens invisíveis não são permitidas aqui.`);
                }
              }
            } else if (cfgGrupo.antipalavrao && temPalavrao(textoFiltro)) {
              if (await apagarAtual()) await avisar(`🤬 @${remetente.split('@')[0]} sem palavrão no grupo, mortal!`);
            }
            return;
          }
        }
      }
    }
    // Cooldown do grupo (!cooldown): intervalo mínimo entre comandos
    // da mesma pessoa. O aviso de espera sai no máximo 1x a cada 5s.
    if (interpretado && ehGrupoMsg) {
      const cfgCd = configGrupo(chatId);
      if (cfgCd.cooldownSeg > 0 && !souDonoOuSub) {
        const chaveCd = `${chatId}:${remetente}`;
        const agoraCd = Date.now();
        const ultimoCd = ultimoComandoPorUsuario.get(chaveCd) || 0;
        const faltaCd = Math.ceil((cfgCd.cooldownSeg * 1000 - (agoraCd - ultimoCd)) / 1000);
        if (faltaCd > 0) {
          const ultimoAvisoCd = ultimoAvisoCooldown.get(chaveCd) || 0;
          if (agoraCd - ultimoAvisoCd > 5000) {
            ultimoAvisoCooldown.set(chaveCd, agoraCd);
            await sock.sendMessage(chatId, { text: `⏳ @${remetente.split('@')[0]} aguarde ${faltaCd}s para usar outro comando.`, mentions: [remetente] }).catch(() => {});
          }
          return;
        }
        ultimoComandoPorUsuario.set(chaveCd, agoraCd);
      }
    }
    // Autofigu: imagem sem comando vira figurinha sozinha.
    if (!interpretado && ehGrupoMsg && msg.message?.imageMessage) {
      const cfgAf = configGrupo(chatId);
      if (cfgAf.autofigu && !souDonoOuSub) {
        try {
          const bufAf = await downloadMediaMessage(msg, 'buffer', {});
          const webpAf = bufAf ? await converterParaSticker(bufAf) : null;
          if (webpAf) await sock.sendMessage(chatId, { sticker: escreverExifFigurinha(webpAf, 'Sants Bot', 'Sants') }, { quoted: msg });
        } catch {}
        return;
      }
    }
    // Banir com a figurinha BANIDO! — vem antes do parse de comandos,
    // porque figurinha não tem texto e o interpretador devolveria null.
    // Um admin responde a mensagem de alguém com a fig de banido (ou
    // manda a fig marcando a pessoa) e o bot expulsa ela do grupo.
    // A fig é reconhecida pelo hash do arquivo (fileSha256): só a fig
    // de banido dispara isso, qualquer outra figurinha é ignorada.
    // Modo só dono (!mododono): no grupo, só o dono usa os comandos
    // (e o ban por figurinha). As proteções automáticas (anti-link etc.)
    // continuam valendo para todo mundo.
    const stickerMsg = msg.message?.stickerMessage;
    if (ehGrupoMsg && configGrupo(chatId).soDono && !souDono && (interpretado || stickerMsg)) {
      await sock.sendMessage(chatId, {
        text: `👑 @${remetente.split('@')[0]} o bot está no modo só dono neste grupo.`,
        mentions: [remetente],
      }).catch(() => {});
      return;
    }
    // Modo só adm (!soadm on): no grupo, só admins (e dono/subdona)
    // usam os comandos do bot. Proteções automáticas continuam.
    if (ehGrupoMsg && configGrupo(chatId).soAdm && !souDonoOuSub && (interpretado || stickerMsg)
      && interpretado?.comando !== 'soadm') {
      const participantesSoAdm = await participantesDoGrupo(sock, chatId).catch(() => []);
      if (!ehAdmin(participantesSoAdm, remetente) && !(remetenteAlt && ehAdmin(participantesSoAdm, remetenteAlt))) {
        await sock.sendMessage(chatId, {
          text: `🛡️ @${remetente.split('@')[0]} o bot está no modo só adm neste grupo. Só admins podem usar.`,
          mentions: [remetente],
        }).catch(() => {});
        return;
      }
    }
    if (stickerMsg) {
      const hashFigBan = await obterHashFigBan();
      if (hashFigBan && ehFigBan(stickerMsg, hashFigBan)) {
        // responder ainda não existe aqui, então manda direto.
        const responderFig = (textoResposta, opcoes = {}) =>
          sock.sendMessage(chatId, { text: comPrefixo(textoResposta, PREFIXO), ...opcoes }, { quoted: msg });
        if (!ehGrupo(chatId)) {
          await responderFig('🛡️ O ban com figurinha só funciona em grupo.');
          return;
        }
        const participantes = await participantesDoGrupo(sock, chatId);
        if (!ehAdminOuDono(participantes)) {
          await responderFig('🛡️ Só admins do grupo podem banir com a figurinha.');
          return;
        }
        const alvo = extrairAlvo(msg, []);
        if (!alvo) {
          await responderFig('🛡️ Responda a mensagem da pessoa com a figurinha de banido (ou marque ela) para banir.');
          return;
        }
        if (alvo === remetente) {
          await responderFig('😅 Você não pode se dar kick, mortal!');
          return;
        }
        if (alvo === sock.user?.id) {
          await responderFig('😅 Não posso dar kick em mim mesmo, mortal!');
          return;
        }
        const protegidoFig = await motivoProtegido(sock, alvo);
        if (protegidoFig === 'dono') {
          await responderFig('👑 Não vou banir meu mestre!');
          return;
        }
        if (protegidoFig === 'subdona') {
          await responderFig('🤝 Não vou banir uma subdona do bot!');
          return;
        }
        try {
          await sock.groupParticipantsUpdate(chatId, [alvo], 'remove');
          await responderFig(`👢 @${alvo.split('@')[0]} foi removido do grupo.`, { mentions: [alvo] });
        } catch {
          await responderFig('⚠️ Não consegui remover. O bot também precisa ser admin do grupo.');
        }
        return;
      }
      // Qualquer outra figurinha: não é comando, o bot ignora em silêncio.
      return;
    }

    // Áudio de voz: ela ouve, transcreve e responde como Sants.
    // No privado sempre; no grupo, só respondendo/marcando ela (para
    // não ouvir a conversa inteira do grupo) e com a IA ligada.
    if (!interpretado && msg.message?.audioMessage) {
      const ctxAudio = msg.message.audioMessage.contextInfo || {};
      const idsBotAudio = [sock.user?.id, sock.user?.lid].filter(Boolean);
      const chamouBotAudio = !ehGrupoMsg
        || (ctxAudio.mentionedJid || []).some((jid) => idsBotAudio.some((id) => mesmoJid(jid, id)))
        || (ctxAudio.participant && idsBotAudio.some((id) => mesmoJid(ctxAudio.participant, id)));
      const iaLigadaAudio = !ehGrupoMsg || configGrupo(chatId).ia !== false;
      const respeitaModoDonoAudio = !(ehGrupoMsg && configGrupo(chatId).soDono && !souDono);
      if (chamouBotAudio && iaLigadaAudio && respeitaModoDonoAudio && iaConfigurada()) {
        try {
          const segundosAudio = msg.message.audioMessage.seconds || 0;
          if (segundosAudio > 300) {
            await sock.sendMessage(chatId, { text: '🎧 Esse áudio é longo demais pra mim ouvir (máx. 5 minutos).' }, { quoted: msg });
            return;
          }
          const bufferAudio = await downloadMediaMessage(msg, 'buffer', {});
          const transcricao = await transcreverAudioIA(bufferAudio, msg.message.audioMessage.mimetype || 'audio/ogg');
          await conversarComIA({
            sock, msg, chatId, remetente,
            textoUsuario: `[A pessoa mandou um áudio dizendo: ${transcricao.slice(0, 1200)}]`,
            nome: String(msg.pushName || '').trim().slice(0, 40),
            papel: souDono ? 'dono' : souDonoOuSub ? 'subdona' : 'membro',
            ehGrupoMsg,
          });
        } catch (erro) {
          console.error('Erro ao ouvir áudio:', erro?.message || erro);
          await sock.sendMessage(chatId, { text: '🎧 Não consegui ouvir esse áudio agora. Tenta de novo?' }, { quoted: msg }).catch(() => {});
        }
        return;
      }
      if (ehGrupoMsg) return;
    }

    // Auto-respostas do grupo (!autoresposta): gatilho no texto.
    if (!interpretado && texto && ehGrupoMsg) {
      const respostas = configGrupo(chatId).autorespostas || {};
      const textoBaixo = texto.toLowerCase();
      for (const [gatilho, resposta] of Object.entries(respostas)) {
        if (gatilho && textoBaixo.includes(gatilho)) {
          await sock.sendMessage(chatId, { text: resposta }, { quoted: msg }).catch(() => {});
          return;
        }
      }
    }

    // Conversa com IA: no privado ela responde; no grupo, só quando é
    // marcada, respondida ou chamada pelo nome. Comando sempre tem
    // prioridade, e o modo só dono / !ia off continuam valendo.
    if (!interpretado && texto) {
      const ctx = contextoDaMensagem(msg);
      const idsBot = [sock.user?.id, sock.user?.lid].filter(Boolean);
      const mencionadoBot = (ctx?.mentionedJid || []).some((jid) => idsBot.some((id) => mesmoJid(jid, id)));
      const respondeuBot = !!ctx?.participant && idsBot.some((id) => mesmoJid(ctx.participant, id));
      const chamada = detectarChamadaIA({ texto, ehGrupo: ehGrupoMsg, mencionadoBot, respondeuBot });
      const iaLigada = !ehGrupoMsg || configGrupo(chatId).ia !== false;
      let respeitaModoDono = !(ehGrupoMsg && configGrupo(chatId).soDono && !souDono);
      if (respeitaModoDono && ehGrupoMsg && configGrupo(chatId).soAdm && !souDonoOuSub) {
        const participantesIA = await participantesDoGrupo(sock, chatId).catch(() => []);
        respeitaModoDono = ehAdmin(participantesIA, remetente)
          || !!(remetenteAlt && ehAdmin(participantesIA, remetenteAlt));
      }
      if (chamada.chamar && iaLigada && respeitaModoDono) {
        const citada = textoDaMensagemCitada(msg);
        const textoParaIA = citada && !respondeuBot
          ? `[Mensagem citada: ${citada.slice(0, 500)}]\n${chamada.textoLimpo}`
          : chamada.textoLimpo;
        await conversarComIA({
          sock,
          msg,
          chatId,
          remetente,
          textoUsuario: textoParaIA,
          nome: String(msg.pushName || '').trim().slice(0, 40),
          papel: souDono ? 'dono' : souDonoOuSub ? 'subdona' : 'membro',
          ehGrupoMsg,
        });
        return;
      }
    }
    if (!interpretado) return;

    const { comando, args, partes } = interpretado;

    // Envia a resposta na mesma conversa, citando a mensagem original.
    // comPrefixo troca o "!" dos comandos pelo prefixo atual (ex.: #roll),
    // para as ajudas/erros combinarem com o prefixo que o dono escolheu.
    const responder = (textoResposta, opcoes = {}) =>
      sock.sendMessage(chatId, { text: comPrefixo(textoResposta, PREFIXO), ...opcoes }, { quoted: msg });

    // Atalhos usados pelos comandos de admin (dentro do try, abaixo):
    // exigeAdminGrupo() — só grupo + só admin; toggleGrupo() — liga/desliga
    // uma proteção do grupo (!antilink on/off e afins).
    const exigeAdminGrupo = async () => {
      if (!ehGrupo(chatId)) {
        await responder('🛡️ Este comando só funciona em grupo.');
        return false;
      }
      const participantes = await participantesDoGrupo(sock, chatId);
      if (!ehAdminOuDono(participantes)) {
        await responder('🛡️ Só admins do grupo podem usar este comando.');
        return false;
      }
      return true;
    };
    const toggleGrupo = async (chave, rotulo, nomeCmd) => {
      const cfg = configGrupo(chatId);
      const v = (args[0] || '').toLowerCase();
      if (['on', '1', 'ligar', 'ativar'].includes(v)) {
        cfg[chave] = true;
        salvarConfig();
        await responder(`✅ ${rotulo} ativado neste grupo.`);
        return;
      }
      if (['off', '0', 'desligar', 'desativar'].includes(v)) {
        cfg[chave] = false;
        salvarConfig();
        await responder(`❌ ${rotulo} desativado neste grupo.`);
        return;
      }
      await responder(`${cfg[chave] ? '✅' : '❌'} ${rotulo}: ${cfg[chave] ? 'ativado' : 'desativado'}.\nUse: !${nomeCmd} on/off`);
    };
    // Lista de grupos alugados com nome do grupo e tempo que falta.
    const montarListaAlugueis = async () => {
      const itens = await Promise.all(listarAlugueis(CONFIG.grupos).map(async (item) => {
        let nome = item.gid;
        try {
          nome = (await sock.groupMetadata(item.gid))?.subject || item.gid;
        } catch {}
        return { ...item, nome };
      }));
      return textoListaAlugueis(itens, { obrigatorio: CONFIG.aluguelObrigatorio });
    };

    try {
      // !menu e !ajuda — com a foto do poster Sants
      if (comando === 'menu' || comando === 'ajuda') {
        const fotoMenu = await obterFotoMenu();
        const mencoesMenu = CONFIG.dono ? [CONFIG.dono] : [];
        if (fotoMenu) {
          try {
            await sock.sendMessage(
              chatId,
              { image: fotoMenu, caption: textoMenu(CONFIG.dono, PREFIXO), mentions: mencoesMenu },
              { quoted: msg }
            );
          } catch (erroFoto) {
            // Se a foto falhar, o usuário ainda recebe o menu em texto.
            console.error('Falha ao enviar a foto do menu, enviando só o texto:', erroFoto.message);
            await responder(textoMenu(CONFIG.dono, PREFIXO), { mentions: mencoesMenu });
          }
        } else {
          await responder(textoMenu(CONFIG.dono, PREFIXO), { mentions: mencoesMenu });
        }
        return;
      }

      // !menuadm — menu de administração do grupo.
      if (comando === 'menuadm' || comando === 'adm') {
        const mencoesAdm = CONFIG.dono ? [CONFIG.dono] : [];
        await responder(textoMenuAdm(CONFIG.dono, PREFIXO), { mentions: mencoesAdm });
        return;
      }

      // !brincadeiras / !menubrincadeiras — menu de jogos e diversão.
      // Com on/off, liga/desliga as brincadeiras no grupo (só admins).
      if (comando === 'brincadeiras' || comando === 'menubrincadeiras') {
        const vBrinc = (args[0] || '').toLowerCase();
        if (comando === 'brincadeiras' && ['on', 'off', '1', '0', 'ligar', 'desligar', 'ativar', 'desativar'].includes(vBrinc)) {
          if (!(await exigeAdminGrupo())) return;
          await toggleGrupo('brincadeiras', 'Brincadeiras', 'brincadeiras');
          return;
        }
        const mencoesBrinc = CONFIG.dono ? [CONFIG.dono] : [];
        await responder(textoMenuBrincadeiras(CONFIG.dono, PREFIXO), { mentions: mencoesBrinc });
        return;
      }

      // !menudono — menu do dono do bot.
      if (comando === 'menudono' || comando === 'dono2') {
        const mencoesDono = CONFIG.dono ? [CONFIG.dono] : [];
        await responder(textoMenuDono(CONFIG.dono, PREFIXO), { mentions: mencoesDono });
        return;
      }

      // !menualuguel — menu do aluguel por dias. Para o dono, o menu já
      // mostra a lista de grupos alugados e quanto tempo falta.
      if (comando === 'menualuguel') {
        const mencoesAluguel = CONFIG.dono ? [CONFIG.dono] : [];
        const listaAlugueis = souDono ? await montarListaAlugueis() : null;
        await responder(textoMenuAluguel(CONFIG.dono, PREFIXO, listaAlugueis), { mentions: mencoesAluguel });
        return;
      }

      // !menudownload — menu de baixar TikTok, Instagram e YouTube.
      if (comando === 'menudownload') {
        const mencoesDownload = CONFIG.dono ? [CONFIG.dono] : [];
        await responder(textoMenuDownload(CONFIG.dono, PREFIXO), { mentions: mencoesDownload });
        return;
      }

      // !menurpg / !menuutilidades
      if (comando === 'menurpg') {
        await responder(textoMenuRpg(CONFIG.dono, PREFIXO), { mentions: CONFIG.dono ? [CONFIG.dono] : [] });
        return;
      }
      if (comando === 'menuutilidades' || comando === 'menuutil') {
        await responder(textoMenuUtilidades(CONFIG.dono, PREFIXO), { mentions: CONFIG.dono ? [CONFIG.dono] : [] });
        return;
      }

      // !ping
      if (comando === 'ping') {
        await responder(`🏓 pong!\n⏱️ Online há: ${formatarUptime(Date.now() - INICIO)}\n👻 A Sants Bot está viva... ou quase!`);
        return;
      }

      // !ia / !sants / !perguntar — conversa com a IA no papel da Sants.
      // !ia on/off liga ou desliga a conversa neste grupo (só admins).
      if (comando === 'ia' || comando === 'sants' || comando === 'perguntar') {
        const primeira = (args[0] || '').toLowerCase();
        if (['on', 'off', '1', '0', 'ligar', 'desligar', 'ativar', 'desativar'].includes(primeira)) {
          if (!(await exigeAdminGrupo())) return;
          await toggleGrupo('ia', 'Conversa com IA', 'ia');
          return;
        }
        if (primeira === 'status') {
          const provedor = nomeProvedorIA();
          const estadoGrupo = ehGrupo(chatId)
            ? `\nNeste grupo: ${configGrupo(chatId).ia !== false ? '✅ ativada' : '❌ desativada'}`
            : '';
          await responder(provedor
            ? `👻 Minha IA está ligada (${provedor}). Chama meu nome, me marca ou usa !ia <pergunta>.${estadoGrupo}`
            : `👻 Minha IA ainda não foi ligada pelo mestre. Os comandos continuam funcionando normalmente.${estadoGrupo}`);
          return;
        }
        const pergunta = args.join(' ').trim();
        if (!pergunta) {
          await responder('👻 Fala comigo assim: !ia <pergunta>\nOu só chama meu nome no grupo. No privado, pode conversar direto.');
          return;
        }
        if (ehGrupo(chatId) && configGrupo(chatId).ia === false && !souDono) {
          await responder('👻 Minha conversa com IA está desativada neste grupo. Um admin pode ativar com !ia on.');
          return;
        }
        await conversarComIA({
          sock,
          msg,
          chatId,
          remetente,
          textoUsuario: pergunta,
          nome: String(msg.pushName || '').trim().slice(0, 40),
          papel: souDono ? 'dono' : souDonoOuSub ? 'subdona' : 'membro',
          ehGrupoMsg,
        });
        return;
      }

      // !sticker / !figurinha — responda uma imagem ou um vídeo
      // (até 10 segundos) com o comando. Vídeo vira figurinha animada.
      if (comando === 'sticker' || comando === 'figurinha') {
        const citada = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const imagemCitada = citada?.imageMessage;
        const videoCitada = citada?.videoMessage;
        const imagemDireta = msg.message?.imageMessage;
        const videoDireto = msg.message?.videoMessage;

        if (!imagemCitada && !videoCitada && !imagemDireta && !videoDireto) {
          await responder('🖼️ Para criar uma figurinha, responda uma imagem ou um vídeo (até 10 segundos) com !figurinha.');
          return;
        }

        const ehVideo = !!(videoCitada || videoDireto);
        if (ehVideo) {
          // O WhatsApp só aceita figurinha animada de vídeo curto.
          const segundos = videoCitada?.seconds ?? videoDireto?.seconds;
          if (segundos && segundos > 10) {
            await responder(`⏱️ O vídeo tem ${segundos} segundos — o máximo para figurinha animada é 10 segundos. Manda um vídeo mais curto.`);
            return;
          }
        }

        // Baixa a mídia citada (ou a enviada junto com o comando).
        const mensagemMidia = imagemCitada || videoCitada
          ? { key: msg.key, message: citada }
          : msg;
        const buffer = await downloadMediaMessage(mensagemMidia, 'buffer', {});

        // O Baileys espera figurinha em webp — JPEG direto não vira sticker.
        const webp = ehVideo
          ? await converterVideoParaSticker(buffer)
          : await converterParaSticker(buffer);
        if (!webp) {
          await responder(ehVideo
            ? '⚠️ Não consegui criar a figurinha animada. Confira se o vídeo é válido (mp4, até 10s) e se o ffmpeg está instalado no Termux.'
            : '⚠️ Não consegui criar a figurinha. Confira se a imagem é válida ou rode `npm install sharp` no Termux e tente de novo.');
          return;
        }
        const webpComExif = escreverExifFigurinha(webp, 'Sants Bot', 'Sants');
        await sock.sendMessage(chatId, { sticker: webpComExif }, { quoted: msg });
        await responder(assinaturaSants());
        return;
      }

      // !figsom — figurinha com som: responda um vídeo (até 10s) com
      // o comando. O vídeo vira figurinha animada com o próprio áudio.
      if (comando === 'figsom' || comando === 'figurasom' || comando === 'soundsticker') {
        const citada = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const videoCitada = citada?.videoMessage;
        const videoDireto = msg.message?.videoMessage;
        if (!videoCitada && !videoDireto) {
          await responder('🎵 Para criar uma figurinha com som, responda um vídeo (até 10 segundos) com !figsom.');
          return;
        }
        const segundos = videoCitada?.seconds ?? videoDireto?.seconds;
        if (segundos && segundos > 10) {
          await responder(`⏱️ O vídeo tem ${segundos} segundos — o máximo para figurinha com som é 10 segundos. Manda um vídeo mais curto.`);
          return;
        }
        const mensagemMidia = videoCitada ? { key: msg.key, message: citada } : msg;
        const buffer = await downloadMediaMessage(mensagemMidia, 'buffer', {});
        // Converte o vídeo (imagem animada) e o áudio (ogg/opus) em paralelo.
        const [webp, ogg] = await Promise.all([
          converterVideoParaSticker(buffer),
          converterAudioParaOgg(buffer),
        ]);
        if (!webp) {
          await responder('⚠️ Não consegui criar a figurinha animada. Confira se o vídeo é válido (mp4, até 10s) e se o ffmpeg está instalado no Termux.');
          return;
        }
        if (!ogg) {
          await responder('🔇 Esse vídeo não tem som — manda um vídeo com áudio para criar a figurinha com som (ou usa !figurinha para a versão sem som).');
          return;
        }
        try {
          await enviarFigSom(sock, chatId, {
            sticker: webp,
            audio: ogg,
            citado: msg,
          });
        } catch (e) {
          console.error('Erro ao enviar figurinha com som:', e);
          // Fallback: manda a figurinha animada sem som.
          try {
            await sock.sendMessage(chatId, { sticker: webp }, { quoted: msg });
            await responder('⚠️ O som não foi — mandei a figurinha animada sem som. (A figurinha com som é um recurso novo e pode não funcionar em todo aparelho.)');
          } catch {
            await responder('⚠️ Não consegui enviar a figurinha com som.');
          }
        }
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
        // O nome vai gravado no EXIF do arquivo (o Baileys ignora
        // packname/author no envio — ver escreverExifFigurinha).
        const bufferComExif = escreverExifFigurinha(buffer, pack || 'Sants Bot', autor || 'Sants');
        await sock.sendMessage(chatId, { sticker: bufferComExif }, { quoted: msg });
        await responder(assinaturaSants());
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
          // Capa + informações da música (yt-dlp --dump-json).
          let infoMusica = null;
          try {
            const { stdout } = await execFileAsync(
              'yt-dlp',
              ['--no-playlist', '--no-warnings', '--dump-json', url],
              { timeout: 60000, maxBuffer: 10 * 1024 * 1024 },
            );
            infoMusica = JSON.parse(stdout.trim().split('\n')[0]);
          } catch {}
          const tituloMusica = infoMusica?.title || busca;
          if (infoMusica) {
            const dur = Number(infoMusica.duration) || 0;
            const durTexto = dur
              ? `${Math.floor(dur / 60)}:${String(Math.floor(dur % 60)).padStart(2, '0')}`
              : null;
            const linhasInfo = [
              `🎵 *${tituloMusica}*`,
              infoMusica.uploader || infoMusica.channel ? `🎤 Canal: ${infoMusica.uploader || infoMusica.channel}` : null,
              durTexto ? `⏱️ Duração: ${durTexto}` : null,
              infoMusica.view_count ? `👀 Visualizações: ${Number(infoMusica.view_count).toLocaleString('pt-BR')}` : null,
              '',
              assinaturaSants(),
            ].filter(Boolean).join('\n');
            let capa = null;
            if (infoMusica.thumbnail) {
              try {
                const resCapa = await fetch(infoMusica.thumbnail, { signal: AbortSignal.timeout(15000) });
                if (resCapa.ok) capa = Buffer.from(await resCapa.arrayBuffer());
              } catch {}
            }
            if (capa?.length) {
              await sock.sendMessage(chatId, { image: capa, caption: linhasInfo }, { quoted: msg }).catch(() => {});
            } else {
              await responder(linhasInfo);
            }
          }
          await sock.sendMessage(
            chatId,
            { audio: fs.readFileSync(arquivo), mimetype: 'audio/mpeg', fileName: `${String(tituloMusica).slice(0, 50)}.mp3` },
            { quoted: msg },
          );
          if (!infoMusica) await responder(assinaturaSants());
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

      // !tiktok / !insta / !yt / !download — baixa vídeo com yt-dlp.
      // Só link público de TikTok, Instagram ou YouTube; até 10 min,
      // até 720p e 45 MB para caber no WhatsApp.
      if (['download', 'baixar', 'tiktok', 'insta', 'instagram', 'yt', 'youtube'].includes(comando)) {
        const validacao = validarLinkDownload(comando, args.join(' '));
        if (!validacao.ok) {
          if (validacao.motivo === 'troca') {
            await responder(`⬇️ Esse link é do ${nomePlataforma(validacao.plataforma)}. Use !download <link> ou o comando certo. Veja !menudownload.`);
          } else if (validacao.motivo === 'plataforma') {
            await responder('⬇️ Só baixo link público de TikTok, Instagram ou YouTube. Veja !menudownload.');
          } else {
            await responder('⬇️ Use: !tiktok <link>, !insta <link>, !yt <link> ou !download <link>. Veja !menudownload.');
          }
          return;
        }
        if (downloadsEmAndamento.has(chatId)) {
          await responder('⏳ Já estou baixando um vídeo aqui. Espera terminar para pedir outro.');
          return;
        }
        try {
          await execFileAsync('yt-dlp', ['--version']);
        } catch {
          await responder([
            '⬇️ Para baixar vídeo, instale o yt-dlp no Termux:',
            '',
            'pip install yt-dlp',
            '',
            'Depois tente de novo.',
          ].join('\n'));
          return;
        }
        downloadsEmAndamento.add(chatId);
        const { url, plataforma } = validacao;
        await responder(`${emojiPlataforma(plataforma)} Baixando do ${nomePlataforma(plataforma)}, aguarde...`);
        const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const base = path.join(__dirname, `.download-${sufixo}`);
        try {
          await execFileAsync(
            'yt-dlp',
            [
              '--no-playlist', '--no-warnings',
              '--max-filesize', '45M',
              '--match-filter', 'duration <= 600',
              '-f', 'bv*[ext=mp4][height<=720]+ba[ext=m4a]/b[ext=mp4][height<=720]/b[height<=720]/b',
              '--merge-output-format', 'mp4',
              '-o', `${base}.%(ext)s`, url,
            ],
            { timeout: 240000 },
          );
          const arquivos = fs.readdirSync(__dirname)
            .filter((f) => f.startsWith(`.download-${sufixo}.`))
            .map((f) => path.join(__dirname, f));
          if (arquivos.length === 0) {
            await responder('⚠️ Não consegui baixar. O vídeo pode ser privado, maior que 10 minutos ou maior que 45 MB.');
            return;
          }
          const arquivo = arquivos[0];
          if (fs.statSync(arquivo).size > 50 * 1024 * 1024) {
            await responder('⚠️ O vídeo ficou grande demais para enviar no WhatsApp.');
            return;
          }
          await sock.sendMessage(
            chatId,
            {
              video: fs.readFileSync(arquivo),
              mimetype: 'video/mp4',
              caption: `${emojiPlataforma(plataforma)} Baixado do ${nomePlataforma(plataforma)} pela Sants 👻\n${assinaturaSants()}`,
            },
            { quoted: msg },
          );
        } catch (e) {
          console.error('Erro no download:', e.message);
          const detalhe = String(e.stderr || e.message || '').toLowerCase();
          if (/login|private|sign in|cookies/.test(detalhe)) {
            await responder('🔒 Esse link pede login ou é privado. Só consigo baixar link público.');
          } else {
            await responder('⚠️ Não consegui baixar esse vídeo. Confira se o link é público e tente de novo.');
          }
        } finally {
          downloadsEmAndamento.delete(chatId);
          try {
            for (const f of fs.readdirSync(__dirname)) {
              if (f.startsWith(`.download-${sufixo}.`)) fs.unlinkSync(path.join(__dirname, f));
            }
          } catch {}
        }
        return;
      }

      // ---- Pacote completo: RPG, relacionamento, jogos, utilidades e mídia ----
      const comandosExtras = [
        'carteira','saldo','perfilrpg','daily','diario','trabalhar','depositar','sacar',
        'transferir','roubar','antiroubo','rankricos','loja','comprar','inventario','usar','slots',
        'verdade','desafio','velha','jogada','forca','chute','confess',
        'namorar','aceitarnamoro','recusarnamoro','relacionamento','casar',
        'aceitarcasamento','divorcio','terminar','presentear',
        'tts','ouvir','transcrever','traduzir','clima','qr','ocr','calculadora','calc','letra','futebol',
        'anime','serie','buscar','print','logo','toimg','togif','giffig','mp3','efeitoimagem',
        'efeitoaudio','meme','comprimir',
      ];
      if (comandosExtras.includes(comando)) {
        const eu = jogadorRpg(RPG, remetente);
        const salvarRpgAgora = () => salvarRpg(CAMINHO_RPG, RPG);
        const valorArg = (indice = 0) => {
          const bruto = String(args[indice] || '').toLowerCase();
          if (bruto === 'tudo' || bruto === 'all') return 'tudo';
          const n = Number(bruto.replace(/\./g, ''));
          return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
        };
        const citada = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const baixarMidiaCitada = async (tipos) => {
          const mensagem = citada ? { key: msg.key, message: citada } : msg;
          const conteudo = citada || msg.message;
          const tipo = tipos.find((t) => conteudo?.[`${t}Message`]);
          if (!tipo) return null;
          return { tipo, buffer: await downloadMediaMessage(mensagem, 'buffer', {}) };
        };
        const rodarFfmpegBuffer = async (buffer, extIn, extOut, argsFfmpeg) => {
          const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
          const tmpIn = path.join(__dirname, `.extra-${sufixo}.${extIn}`);
          const tmpOut = path.join(__dirname, `.extra-${sufixo}.${extOut}`);
          fs.writeFileSync(tmpIn, buffer);
          try {
            await execFileAsync('ffmpeg', ['-y', '-i', tmpIn, ...argsFfmpeg, tmpOut], { timeout: 120000 });
            return fs.readFileSync(tmpOut);
          } finally {
            try { fs.unlinkSync(tmpIn); } catch {}
            try { fs.unlinkSync(tmpOut); } catch {}
          }
        };

        // ----- RPG / economia -----
        if (['carteira','saldo','perfilrpg'].includes(comando)) {
          const alvo = extrairAlvo(msg, partes) || remetente;
          await responder(textoCarteira(jogadorRpg(RPG, alvo), alvo), { mentions: [alvo] });
          return;
        }
        if (comando === 'daily' || comando === 'diario') {
          const espera = 24 * 60 * 60 * 1000 - (Date.now() - eu.ultimoDaily);
          if (espera > 0) {
            await responder(`🎁 Daily já resgatado. Volte em ${Math.ceil(espera / 3600000)}h.`);
            return;
          }
          const premio = 300 + Math.floor(Math.random() * 301);
          eu.moedas += premio;
          eu.ultimoDaily = Date.now();
          salvarRpgAgora();
          await responder(`🎁 Daily resgatado: +${formatarMoedas(premio)}! Carteira: ${formatarMoedas(eu.moedas)}.`);
          return;
        }
        if (comando === 'trabalhar') {
          const espera = 60 * 60 * 1000 - (Date.now() - eu.ultimoTrabalho);
          if (espera > 0) {
            await responder(`💼 Você já trabalhou. Descanse ${Math.ceil(espera / 60000)} min.`);
            return;
          }
          const empregos = ['entregador de lanterna','caçador de fantasmas','vendedor de figurinhas','programador','entregador de pizza'];
          const ganho = 80 + Math.floor(Math.random() * 171);
          eu.moedas += ganho;
          eu.xp += 20;
          eu.ultimoTrabalho = Date.now();
          salvarRpgAgora();
          await responder(`💼 Você trabalhou como ${empregos[Math.floor(Math.random() * empregos.length)]} e ganhou ${formatarMoedas(ganho)} + 20 XP.`);
          return;
        }
        if (comando === 'depositar' || comando === 'sacar') {
          let valor = valorArg(0);
          if (valor === 'tudo') valor = comando === 'depositar' ? eu.moedas : eu.banco;
          const origem = comando === 'depositar' ? eu.moedas : eu.banco;
          if (!valor || valor > origem) {
            await responder(`🏦 Use: !${comando} <valor|tudo>. Você tem ${formatarMoedas(origem)} ${comando === 'depositar' ? 'na carteira' : 'no banco'}.`);
            return;
          }
          if (comando === 'depositar') { eu.moedas -= valor; eu.banco += valor; }
          else { eu.banco -= valor; eu.moedas += valor; }
          salvarRpgAgora();
          await responder(`🏦 Pronto! Carteira: ${formatarMoedas(eu.moedas)} | Banco: ${formatarMoedas(eu.banco)}.`);
          return;
        }
        if (comando === 'transferir') {
          const alvo = extrairAlvo(msg, partes);
          const valor = valorArg(args.length - 1);
          if (!alvo || alvo === remetente || !valor || valor > eu.moedas) {
            await responder('🪙 Use: !transferir @pessoa <valor> (da sua carteira).');
            return;
          }
          eu.moedas -= valor;
          jogadorRpg(RPG, alvo).moedas += valor;
          salvarRpgAgora();
          await responder(`🪙 Você enviou ${formatarMoedas(valor)} para @${alvo.split('@')[0]}.`, { mentions: [alvo] });
          return;
        }
        if (comando === 'roubar') {
          const alvo = extrairAlvo(msg, partes);
          const espera = 2 * 60 * 60 * 1000 - (Date.now() - eu.ultimoRoubo);
          if (!alvo || alvo === remetente) {
            await responder('🦹 Use: !roubar @pessoa');
            return;
          }
          if (espera > 0) {
            await responder(`🦹 A polícia está de olho. Tente em ${Math.ceil(espera / 60000)} min.`);
            return;
          }
          const vitima = jogadorRpg(RPG, alvo);
          if ((vitima.antiRouboAte || 0) > Date.now()) {
            await responder(`🛡️ @${alvo.split('@')[0]} está com o anti-roubo ativado. Ninguém rouba essa carteira!`, { mentions: [alvo] });
            return;
          }
          eu.ultimoRoubo = Date.now();
          if (Math.random() < 0.45 && vitima.moedas > 0) {
            const roubado = Math.max(1, Math.floor(vitima.moedas * (0.1 + Math.random() * 0.2)));
            vitima.moedas -= roubado;
            eu.moedas += roubado;
            salvarRpgAgora();
            await responder(`🦹 Você roubou ${formatarMoedas(roubado)} de @${alvo.split('@')[0]}!`, { mentions: [alvo] });
          } else {
            const multa = Math.min(eu.moedas, 50 + Math.floor(Math.random() * 101));
            eu.moedas -= multa;
            salvarRpgAgora();
            await responder(`🚨 Você foi pego tentando roubar @${alvo.split('@')[0]} e pagou ${formatarMoedas(multa)} de multa.`, { mentions: [alvo] });
          }
          return;
        }
        if (comando === 'antiroubo') {
          const modoGrupo = (args[0] || '').toLowerCase();
          if (ehGrupo(chatId) && ['on', 'off', '1', '0'].includes(modoGrupo)) {
            if (!(await exigeAdminGrupo())) return;
            configGrupo(chatId).antiroubo = modoGrupo === 'on' || modoGrupo === '1';
            salvarConfig();
            await responder(configGrupo(chatId).antiroubo
              ? '🛡️ Anti-roubo do grupo ATIVADO: só o dono e a subdona mexem nos admins. Se outro admin promover/rebaixar alguém, eu desfaço na hora.'
              : '🛡️ Anti-roubo do grupo desativado.');
            return;
          }
          if (ehGrupo(chatId) && modoGrupo === 'status') {
            await responder(`🛡️ Anti-roubo do grupo: ${configGrupo(chatId).antiroubo ? 'ativado' : 'desativado'}. Use !antiroubo on/off.`);
            return;
          }
          const restante = (eu.antiRouboAte || 0) - Date.now();
          if ((args[0] || '').toLowerCase() === 'status') {
            await responder(restante > 0
              ? `🛡️ Anti-roubo ativado por mais ${Math.ceil(restante / 3600000)}h. Ninguém rouba sua carteira.`
              : '🛡️ Anti-roubo desligado. Ative com !antiroubo (200 moedas por 24h).');
            return;
          }
          if (restante > 0) {
            await responder(`🛡️ Seu anti-roubo já está ativado por mais ${Math.ceil(restante / 3600000)}h.`);
            return;
          }
          if (eu.moedas < 200) {
            await responder(`🛡️ O anti-roubo custa 200 moedas por 24h. Você tem ${formatarMoedas(eu.moedas)} na carteira.`);
            return;
          }
          eu.moedas -= 200;
          eu.antiRouboAte = Date.now() + 24 * 60 * 60 * 1000;
          salvarRpgAgora();
          await responder('🛡️ Anti-roubo ativado por 24h! Ninguém consegue roubar sua carteira nesse tempo.');
          return;
        }
        if (comando === 'rankricos') {
          const lista = Object.entries(RPG)
            .map(([jid, j]) => ({ jid, total: (j.moedas || 0) + (j.banco || 0) }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 10);
          await responder(
            `🏆 *Top ricos:*\n${lista.map((item, i) => `${i + 1}º @${item.jid.split('@')[0]} — ${formatarMoedas(item.total)}`).join('\n') || 'Ninguém ainda.'}`,
            { mentions: lista.map((i) => i.jid) },
          );
          return;
        }
        if (comando === 'loja') {
          await responder(`🛒 *Loja da Sants:*\n${Object.entries(LOJA_RPG).map(([id, item]) => `• ${item.nome} (!comprar ${id}) — ${formatarMoedas(item.preco)}\n  ${item.descricao}`).join('\n')}`);
          return;
        }
        if (comando === 'comprar') {
          const id = (args[0] || '').toLowerCase();
          const item = LOJA_RPG[id];
          if (!item || eu.moedas < item.preco) {
            await responder(item ? `🛒 Faltam moedas. ${item.nome} custa ${formatarMoedas(item.preco)}.` : '🛒 Veja os itens com !loja');
            return;
          }
          eu.moedas -= item.preco;
          eu.inventario[id] = (eu.inventario[id] || 0) + 1;
          salvarRpgAgora();
          await responder(`🛒 Você comprou ${item.nome}! Veja com !inventario`);
          return;
        }
        if (comando === 'inventario') {
          const itens = Object.entries(eu.inventario || {}).filter(([, q]) => q > 0);
          await responder(itens.length
            ? `🎒 *Seu inventário:*\n${itens.map(([id, q]) => `• ${LOJA_RPG[id]?.nome || id} x${q}`).join('\n')}`
            : '🎒 Inventário vazio. Veja a !loja');
          return;
        }
        if (comando === 'usar') {
          const id = (args[0] || '').toLowerCase();
          if (!LOJA_RPG[id] || !(eu.inventario[id] > 0)) {
            await responder('🎒 Você não tem esse item. Veja !inventario');
            return;
          }
          eu.inventario[id] -= 1;
          if (id === 'pocao') eu.xp += 100;
          salvarRpgAgora();
          await responder(id === 'pocao' ? `🧪 Poção usada: +100 XP! Level ${nivelRpg(eu.xp)}.` : `✨ Você usou ${LOJA_RPG[id].nome}.`);
          return;
        }
        if (comando === 'slots') {
          const aposta = valorArg(0);
          if (!aposta || aposta > eu.moedas) {
            await responder('🎰 Use: !slots <aposta> (moedas da carteira).');
            return;
          }
          eu.moedas -= aposta;
          const { rolos, premio } = girarSlots(aposta);
          eu.moedas += premio;
          salvarRpgAgora();
          await responder(`🎰 ${rolos.join(' | ')}\n${premio ? `🎉 Você ganhou ${formatarMoedas(premio)}!` : '😢 Não foi dessa vez.'} Carteira: ${formatarMoedas(eu.moedas)}.`);
          return;
        }

        // ----- Relacionamento -----
        if (comando === 'namorar') {
          const alvo = extrairAlvo(msg, partes);
          if (!alvo || alvo === remetente) {
            await responder('💘 Use: !namorar @pessoa');
            return;
          }
          if (eu.relacionamento) {
            await responder('💘 Você já está em um relacionamento. Termine antes com !terminar ou !divorcio.');
            return;
          }
          const outro = jogadorRpg(RPG, alvo);
          if (outro.relacionamento) {
            await responder(`💔 @${alvo.split('@')[0]} já está em um relacionamento.`, { mentions: [alvo] });
            return;
          }
          outro.pedidoNamoroDe = remetente;
          salvarRpgAgora();
          await responder(`💘 @${remetente.split('@')[0]} pediu @${alvo.split('@')[0]} em namoro!\n@${alvo.split('@')[0]}, responda com !aceitarnamoro ou !recusarnamoro.`, { mentions: [remetente, alvo] });
          return;
        }
        if (comando === 'aceitarnamoro' || comando === 'recusarnamoro') {
          const quemPediu = eu.pedidoNamoroDe;
          if (!quemPediu) {
            await responder('💘 Nenhum pedido de namoro esperando por você.');
            return;
          }
          eu.pedidoNamoroDe = null;
          if (comando === 'recusarnamoro') {
            salvarRpgAgora();
            await responder(`💔 @${remetente.split('@')[0]} recusou o pedido de @${quemPediu.split('@')[0]}.`, { mentions: [remetente, quemPediu] });
            return;
          }
          const outro = jogadorRpg(RPG, quemPediu);
          if (eu.relacionamento || outro.relacionamento) {
            salvarRpgAgora();
            await responder('💔 Alguém já entrou em outro relacionamento.');
            return;
          }
          const desde = Date.now();
          eu.relacionamento = { parceiro: quemPediu, tipo: 'namoro', desde };
          outro.relacionamento = { parceiro: remetente, tipo: 'namoro', desde };
          salvarRpgAgora();
          await responder(`💘 Agora é oficial: @${quemPediu.split('@')[0]} e @${remetente.split('@')[0]} estão namorando! 👻`, { mentions: [quemPediu, remetente] });
          return;
        }
        if (comando === 'relacionamento') {
          const alvo = extrairAlvo(msg, partes) || remetente;
          const jogador = jogadorRpg(RPG, alvo);
          if (!jogador.relacionamento) {
            await responder(`💍 @${alvo.split('@')[0]} está solteiro(a).`, { mentions: [alvo] });
            return;
          }
          const dias = Math.floor((Date.now() - jogador.relacionamento.desde) / 86400000);
          const tipo = jogador.relacionamento.tipo === 'casamento' ? '💍 Casado(a)' : '💘 Namorando';
          await responder(
            `${tipo} com @${String(jogador.relacionamento.parceiro).split('@')[0]}\n⏳ Juntos há ${dias} dia(s), desde ${new Date(jogador.relacionamento.desde).toLocaleDateString('pt-BR')}.`,
            { mentions: [alvo, jogador.relacionamento.parceiro] },
          );
          return;
        }
        if (comando === 'casar') {
          const alvo = extrairAlvo(msg, partes);
          if (!alvo || eu.relacionamento?.parceiro !== alvo || eu.relacionamento?.tipo !== 'namoro') {
            await responder('💍 Para casar, vocês precisam estar namorando. Use !namorar @pessoa primeiro.');
            return;
          }
          jogadorRpg(RPG, alvo).pedidoCasamentoDe = remetente;
          salvarRpgAgora();
          await responder(`💍 @${remetente.split('@')[0]} pediu @${alvo.split('@')[0]} em casamento!\n@${alvo.split('@')[0]}, responda com !aceitarcasamento.`, { mentions: [remetente, alvo] });
          return;
        }
        if (comando === 'aceitarcasamento') {
          const quemPediu = eu.pedidoCasamentoDe;
          if (!quemPediu || eu.relacionamento?.parceiro !== quemPediu) {
            await responder('💍 Nenhum pedido de casamento esperando por você.');
            return;
          }
          eu.pedidoCasamentoDe = null;
          eu.relacionamento.tipo = 'casamento';
          jogadorRpg(RPG, quemPediu).relacionamento.tipo = 'casamento';
          salvarRpgAgora();
          await responder(`💍 Casados! @${quemPediu.split('@')[0]} e @${remetente.split('@')[0]} agora são marido e mulher no grupo. 👻`, { mentions: [quemPediu, remetente] });
          return;
        }
        if (comando === 'terminar' || comando === 'divorcio') {
          if (!eu.relacionamento) {
            await responder('💔 Você não está em um relacionamento.');
            return;
          }
          const parceiro = eu.relacionamento.parceiro;
          const tipo = eu.relacionamento.tipo;
          if (comando === 'terminar' && tipo === 'casamento') {
            await responder('💍 Vocês são casados. Para separar, use !divorcio.');
            return;
          }
          eu.relacionamento = null;
          const outro = jogadorRpg(RPG, parceiro);
          if (outro.relacionamento?.parceiro === remetente) outro.relacionamento = null;
          salvarRpgAgora();
          await responder(`💔 @${remetente.split('@')[0]} e @${String(parceiro).split('@')[0]} ${tipo === 'casamento' ? 'se divorciaram' : 'terminaram o namoro'}.`, { mentions: [remetente, parceiro] });
          return;
        }
        if (comando === 'presentear') {
          const valor = valorArg(0);
          if (!eu.relacionamento || !valor || valor > eu.moedas) {
            await responder('🎁 Use: !presentear <moedas> (para seu par, da sua carteira).');
            return;
          }
          const parceiro = eu.relacionamento.parceiro;
          eu.moedas -= valor;
          jogadorRpg(RPG, parceiro).moedas += valor;
          salvarRpgAgora();
          await responder(`🎁 @${remetente.split('@')[0]} presenteou @${String(parceiro).split('@')[0]} com ${formatarMoedas(valor)}! 💘`, { mentions: [remetente, parceiro] });
          return;
        }

        // ----- Jogos sociais -----
        if (comando === 'verdade' || comando === 'desafio') {
          const lista = comando === 'verdade' ? VERDADES : DESAFIOS;
          await responder(`${comando === 'verdade' ? '🤔 Verdade' : '😈 Desafio'}: ${lista[Math.floor(Math.random() * lista.length)]}`);
          return;
        }
        if (comando === 'velha') {
          const alvo = extrairAlvo(msg, partes);
          if (!alvo || alvo === remetente) {
            await responder('❌⭕ Use: !velha @pessoa');
            return;
          }
          jogosVelha.set(chatId, { casas: Array(9).fill(null), jogadores: [remetente, alvo], vez: 0 });
          await responder(`❌⭕ Jogo da velha: @${remetente.split('@')[0]} (❌) x @${alvo.split('@')[0]} (⭕)\n${tabuleiroVelha(Array(9).fill(null))}\nVez de @${remetente.split('@')[0]}: !jogada <1-9>`, { mentions: [remetente, alvo] });
          return;
        }
        if (comando === 'jogada') {
          const jogo = jogosVelha.get(chatId);
          const posicao = Number(args[0]) - 1;
          if (!jogo || jogo.jogadores[jogo.vez] !== remetente || !(posicao >= 0 && posicao < 9) || jogo.casas[posicao]) {
            await responder('❌⭕ Não é sua vez, a casa está ocupada ou não há jogo. Comece com !velha @pessoa');
            return;
          }
          jogo.casas[posicao] = jogo.vez === 0 ? '❌' : '⭕';
          const vencedor = vencedorVelha(jogo.casas);
          if (vencedor) {
            jogosVelha.delete(chatId);
            if (vencedor !== 'empate') {
              const ganhador = jogo.jogadores[vencedor === '❌' ? 0 : 1];
              jogadorRpg(RPG, ganhador).moedas += 100;
              jogadorRpg(RPG, ganhador).xp += 30;
              salvarRpgAgora();
              await responder(`${tabuleiroVelha(jogo.casas)}\n🏆 @${ganhador.split('@')[0]} venceu e ganhou 100 moedas + 30 XP!`, { mentions: [ganhador] });
            } else {
              await responder(`${tabuleiroVelha(jogo.casas)}\n🤝 Empate!`);
            }
            return;
          }
          jogo.vez = jogo.vez === 0 ? 1 : 0;
          await responder(`${tabuleiroVelha(jogo.casas)}\nVez de @${jogo.jogadores[jogo.vez].split('@')[0]}: !jogada <1-9>`, { mentions: [jogo.jogadores[jogo.vez]] });
          return;
        }
        if (comando === 'forca') {
          const palavra = PALAVRAS_FORCA[Math.floor(Math.random() * PALAVRAS_FORCA.length)];
          jogosForca.set(chatId, { palavra, acertos: [], erradas: [], erros: 0 });
          await responder(`${textoForca(jogosForca.get(chatId))}\nChute uma letra: !chute <a>`);
          return;
        }
        if (comando === 'chute') {
          const jogo = jogosForca.get(chatId);
          const letra = String(args[0] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (!jogo || !/^[a-z]$/.test(letra)) {
            await responder('🎯 Comece com !forca e chute com !chute <letra>.');
            return;
          }
          if (jogo.palavra.includes(letra)) {
            if (!jogo.acertos.includes(letra)) jogo.acertos.push(letra);
          } else if (!jogo.erradas.includes(letra)) {
            jogo.erradas.push(letra);
            jogo.erros += 1;
          }
          if (jogo.palavra.split('').every((l) => jogo.acertos.includes(l))) {
            jogosForca.delete(chatId);
            eu.moedas += 100;
            eu.xp += 30;
            salvarRpgAgora();
            await responder(`🎉 Você acertou: *${jogo.palavra.toUpperCase()}*! +100 moedas e +30 XP.`);
            return;
          }
          if (jogo.erros >= 6) {
            jogosForca.delete(chatId);
            await responder(`💀 Fim de jogo! A palavra era *${jogo.palavra.toUpperCase()}*.`);
            return;
          }
          await responder(`${textoForca(jogo)}\nChute outra: !chute <letra>`);
          return;
        }
        if (comando === 'confess') {
          if (ehGrupo(chatId)) {
            await responder('🤫 Para ser anônimo, use !confess no privado comigo.');
            return;
          }
          const numero = Number(args[0]);
          const textoConfess = args.slice(1).join(' ').trim();
          const gruposSalvos = confessGrupos.get(remetente);
          if (gruposSalvos && Number.isInteger(numero) && gruposSalvos[numero - 1] && textoConfess) {
            const destino = gruposSalvos[numero - 1];
            await sock.sendMessage(destino.id, { text: `🤫 *Confissão anônima:*\n\n${textoConfess.slice(0, 1000)}` });
            await responder(`🤫 Confissão enviada para ${destino.nome}, sem seu nome.`);
            return;
          }
          try {
            const grupos = await sock.groupFetchAllParticipating();
            const lista = Object.values(grupos).map((g) => ({ id: g.id, nome: g.subject || g.id }));
            confessGrupos.set(remetente, lista);
            await responder(`🤫 *Confissão anônima*\nEscolha o grupo:\n${lista.map((g, i) => `${i + 1}. ${g.nome}`).join('\n')}\n\nDepois: !confess <número> <sua confissão>`);
          } catch {
            await responder('⚠️ Não consegui listar os grupos agora.');
          }
          return;
        }

        // ----- Utilidades -----
        if (comando === 'ouvir' || comando === 'transcrever') {
          const midia = await baixarMidiaCitada(['audio']);
          if (!midia) {
            await responder('🎧 Responda um áudio com !ouvir para eu transcrever.');
            return;
          }
          try {
            const transcricao = await transcreverAudioIA(midia.buffer, 'audio/ogg');
            await responder(`🎧 *Transcrição:*\n\n${transcricao.slice(0, 2500)}`);
          } catch {
            await responder('🎧 Não consegui transcrever esse áudio agora.');
          }
          return;
        }
        if (comando === 'tts') {
          const textoTts = args.join(' ').trim().slice(0, 200);
          if (!textoTts) {
            await responder('🔊 Use: !tts <texto>');
            return;
          }
          try {
            const audio = await baixarImagemUrl(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=pt-BR&q=${encodeURIComponent(textoTts)}`);
            await sock.sendMessage(chatId, { audio, mimetype: 'audio/mpeg', ptt: true }, { quoted: msg });
          } catch {
            await responder('⚠️ Não consegui gerar o áudio agora.');
          }
          return;
        }
        if (comando === 'traduzir') {
          const idioma = (args[0] || 'en').toLowerCase();
          const textoTraduzir = args.slice(1).join(' ').trim();
          if (!textoTraduzir) {
            await responder('🌐 Use: !traduzir <idioma> <texto>\nEx.: !traduzir en bom dia');
            return;
          }
          try {
            const traducao = await traduzirTexto(textoTraduzir, idioma);
            await responder(traducao ? `🌐 ${traducao}` : '⚠️ Não consegui traduzir.');
          } catch {
            await responder('⚠️ Não consegui traduzir agora.');
          }
          return;
        }
        if (comando === 'clima') {
          const cidade = args.join(' ').trim();
          if (!cidade) {
            await responder('🌤️ Use: !clima <cidade>');
            return;
          }
          try {
            await responder(`🌤️ ${await climaCidade(cidade)}`);
          } catch {
            await responder('⚠️ Não achei o clima dessa cidade.');
          }
          return;
        }
        if (comando === 'qr') {
          const conteudo = args.join(' ').trim();
          if (!conteudo) {
            await responder('📱 Use: !qr <texto ou link>');
            return;
          }
          try {
            const imagem = await baixarImagemUrl(`https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent(conteudo)}`);
            await sock.sendMessage(chatId, { image: imagem, caption: '📱 QR Code gerado pela Sants 👻' }, { quoted: msg });
          } catch {
            await responder('⚠️ Não consegui gerar o QR Code.');
          }
          return;
        }
        if (comando === 'ocr') {
          const midia = await baixarMidiaCitada(['image']);
          if (!midia) {
            await responder('🔎 Responda uma imagem com !ocr para eu ler o texto dela.');
            return;
          }
          try {
            const form = new FormData();
            form.append('apikey', 'helloworld');
            form.append('language', 'por');
            form.append('base64Image', `data:image/jpeg;base64,${midia.buffer.toString('base64')}`);
            const res = await fetch('https://api.ocr.space/parse/image', {
              method: 'POST', body: form, signal: AbortSignal.timeout(30000),
            });
            const dados = await res.json();
            const textoOcr = dados?.ParsedResults?.[0]?.ParsedText?.trim();
            await responder(textoOcr ? `🔎 *Texto da imagem:*\n\n${textoOcr.slice(0, 2000)}` : '🔎 Não achei texto nessa imagem.');
          } catch {
            await responder('⚠️ Não consegui ler a imagem agora.');
          }
          return;
        }
        if (comando === 'calculadora' || comando === 'calc') {
          const resultado = calcularExpressao(args.join(' '));
          await responder(resultado === null ? '🧮 Use: !calculadora <conta>\nEx.: !calculadora 12*8+5' : `🧮 Resultado: *${resultado}*`);
          return;
        }
        if (comando === 'letra') {
          const [artista, musica] = args.join(' ').split('-').map((t) => t.trim());
          if (!artista || !musica) {
            await responder('🎵 Use: !letra <artista> - <música>');
            return;
          }
          try {
            const letra = await letraMusica(artista, musica);
            await responder(letra ? `🎵 *${musica} — ${artista}*\n\n${letra.slice(0, 3500)}` : '🎵 Não achei essa letra.');
          } catch {
            await responder('🎵 Não achei essa letra.');
          }
          return;
        }
        if (comando === 'futebol') {
          const time = args.join(' ').trim();
          if (!time) {
            await responder('⚽ Use: !futebol <time>');
            return;
          }
          try {
            const dados = await buscarFutebol(time);
            if (!dados) {
              await responder('⚽ Não achei esse time.');
              return;
            }
            const textoFutebol = `⚽ *${dados.nome}*\n🏆 Liga: ${dados.liga || '-'}\n🏟️ Estádio: ${dados.estadio || '-'}${dados.proximo ? `\n📅 Próximo jogo: ${dados.proximo}` : ''}`;
            if (dados.imagem) {
              const imagem = await baixarImagemUrl(dados.imagem).catch(() => null);
              if (imagem) {
                await sock.sendMessage(chatId, { image: imagem, caption: textoFutebol }, { quoted: msg });
                return;
              }
            }
            await responder(textoFutebol);
          } catch {
            await responder('⚽ Não consegui buscar o time agora.');
          }
          return;
        }
        if (comando === 'anime' || comando === 'serie') {
          const nome = args.join(' ').trim();
          if (!nome) {
            await responder(`🎬 Use: !${comando} <nome>`);
            return;
          }
          try {
            const dados = comando === 'anime' ? await buscarAnime(nome) : await buscarSerie(nome);
            if (!dados) {
              await responder('🎬 Não achei nada com esse nome.');
              return;
            }
            const textoBusca = `🎬 *${dados.titulo}*${dados.nota ? ` — ⭐ ${dados.nota}` : ''}${dados.episodios ? `\n📺 ${dados.episodios} episódios` : ''}${dados.generos ? `\n🎭 ${dados.generos}` : ''}${dados.sinopse ? `\n\n${dados.sinopse}` : ''}`;
            if (dados.imagem) {
              const imagem = await baixarImagemUrl(dados.imagem).catch(() => null);
              if (imagem) {
                await sock.sendMessage(chatId, { image: imagem, caption: textoBusca }, { quoted: msg });
                return;
              }
            }
            await responder(textoBusca);
          } catch {
            await responder('🎬 Não consegui buscar agora.');
          }
          return;
        }
        if (comando === 'buscar') {
          const termo = args.join(' ').trim();
          if (!termo) {
            await responder('🔎 Use: !buscar <termo>');
            return;
          }
          try {
            const resultado = await buscarWeb(termo);
            await responder(resultado ? `🔎 *${termo}*\n\n${resultado}` : '🔎 Não achei um resumo para isso.');
          } catch {
            await responder('🔎 Não consegui buscar agora.');
          }
          return;
        }
        if (comando === 'print') {
          const url = args.find((a) => /^https?:\/\//i.test(a));
          if (!url) {
            await responder('🖥️ Use: !print <link do site>');
            return;
          }
          try {
            const imagem = await baixarImagemUrl(`https://image.thum.io/get/width/1000/${url}`);
            await sock.sendMessage(chatId, { image: imagem, caption: `🖥️ Print de ${url}` }, { quoted: msg });
          } catch {
            await responder('⚠️ Não consegui tirar print desse site.');
          }
          return;
        }

        // ----- Logos e edição de mídia -----
        if (comando === 'logo') {
          const estilo = Number(args[args.length - 1]);
          const textoLogo = (Number.isInteger(estilo) && estilo >= 1 && estilo <= 4 ? args.slice(0, -1) : args).join(' ').trim();
          if (!textoLogo) {
            await responder('🎨 Use: !logo <texto> [estilo 1-4]');
            return;
          }
          try {
            const { default: sharp } = await import('sharp');
            const imagem = await sharp(Buffer.from(svgLogo(textoLogo, estilo || 1))).png().toBuffer();
            await sock.sendMessage(chatId, { image: imagem, caption: `🎨 Logo criada pela Sants 👻\n${assinaturaSants()}` }, { quoted: msg });
          } catch {
            await responder('⚠️ Não consegui criar a logo. Confira se o sharp está instalado (npm install sharp).');
          }
          return;
        }
        if (comando === 'toimg') {
          const midia = await baixarMidiaCitada(['sticker']);
          if (!midia) {
            await responder('🖼️ Responda uma figurinha com !toimg.');
            return;
          }
          try {
            const imagem = await rodarFfmpegBuffer(midia.buffer, 'webp', 'png', ['-vframes', '1']);
            await sock.sendMessage(chatId, { image: imagem, caption: '🖼️ Figurinha virada imagem 👻' }, { quoted: msg });
          } catch {
            await responder('⚠️ Não consegui converter essa figurinha.');
          }
          return;
        }
        if (comando === 'togif' || comando === 'giffig') {
          const midia = await baixarMidiaCitada(['sticker']);
          if (!midia) {
            await responder('🎞️ Responda uma figurinha com !togif para transformar em GIF.');
            return;
          }
          try {
            // ffmpeg não decodifica WebP animado: o sharp extrai os
            // quadros para GIF e o ffmpeg converte o GIF para MP4
            // (formato de GIF do WhatsApp, com gifPlayback).
            let video = null;
            try {
              const { default: sharp } = await import('sharp');
              const gif = await sharp(midia.buffer, { animated: true })
                .resize(512, 512, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
                .gif()
                .toBuffer();
              video = await rodarFfmpegBuffer(gif, 'gif', 'mp4', [
                '-t', '10', '-an',
                '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p',
                '-movflags', 'faststart',
              ]);
            } catch (erroSharp) {
              console.error('togif (sharp):', erroSharp?.message || erroSharp);
            }
            if (!video?.length) {
              // Reserva sem sharp: extrai os quadros do WebP animado
              // (chunks ANMF) na mão, decodifica cada um com ffmpeg e
              // monta o MP4. O ffmpeg sozinho não lê WebP animado.
              try {
                const lerChunks = (inicio, fim) => {
                  const lista = [];
                  let o = inicio;
                  while (o + 8 <= fim) {
                    const id = midia.buffer.toString('ascii', o, o + 4);
                    const tamanho = midia.buffer.readUInt32LE(o + 4);
                    lista.push({ id, inicio: o + 8, fim: o + 8 + tamanho, bruto: midia.buffer.subarray(o, o + 8 + tamanho + (tamanho % 2)) });
                    o += 8 + tamanho + (tamanho % 2);
                  }
                  return lista;
                };
                const quadros = lerChunks(12, midia.buffer.length)
                  .filter((c) => c.id === 'ANMF')
                  .slice(0, 100);
                if (quadros.length > 1) {
                  const pastaQuadros = path.join(__dirname, `.togif-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);
                  fs.mkdirSync(pastaQuadros, { recursive: true });
                  try {
                    const linhasConcat = [];
                    for (let i = 0; i < quadros.length; i++) {
                      const q = quadros[i];
                      const duracaoMs = Math.max(20, midia.buffer.readUIntLE(q.inicio + 12, 3) || 100);
                      const sub = lerChunks(q.inicio + 16, q.fim);
                      const corpo = Buffer.concat([Buffer.from('WEBP'), ...sub.map((c) => c.bruto)]);
                      const cabecalho = Buffer.alloc(8);
                      cabecalho.write('RIFF');
                      cabecalho.writeUInt32LE(corpo.length, 4);
                      const png = await rodarFfmpegBuffer(Buffer.concat([cabecalho, corpo]), 'webp', 'png', ['-vframes', '1']);
                      const nomePng = `q${String(i).padStart(3, '0')}.png`;
                      fs.writeFileSync(path.join(pastaQuadros, nomePng), png);
                      linhasConcat.push(`file '${nomePng}'`, `duration ${(duracaoMs / 1000).toFixed(3)}`);
                    }
                    linhasConcat.push(`file 'q${String(quadros.length - 1).padStart(3, '0')}.png'`);
                    const listaConcat = path.join(pastaQuadros, 'lista.txt');
                    fs.writeFileSync(listaConcat, linhasConcat.join('\n'));
                    const saidaMp4 = path.join(pastaQuadros, 'saida.mp4');
                    await execFileAsync('ffmpeg', [
                      '-y', '-f', 'concat', '-safe', '0', '-i', listaConcat,
                      '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white,format=yuv420p',
                      '-an', '-movflags', 'faststart', saidaMp4,
                    ], { timeout: 120000 });
                    video = fs.readFileSync(saidaMp4);
                  } finally {
                    try { fs.rmSync(pastaQuadros, { recursive: true, force: true }); } catch {}
                  }
                }
              } catch (erroQuadros) {
                console.error('togif (quadros):', erroQuadros?.message || erroQuadros);
              }
            }
            if (!video?.length) {
              // Reserva: ffmpeg direto no WebP (figurinha parada ou
              // sharp indisponível no aparelho).
              video = await rodarFfmpegBuffer(midia.buffer, 'webp', 'mp4', [
                '-vf', 'loop=loop=40:size=1:start=0,fps=20,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white,format=yuv420p',
                '-t', '2', '-an', '-movflags', 'faststart',
              ]);
            }
            if (!video.length) throw new Error('conversão vazia');
            let thumb = null;
            try {
              thumb = await rodarFfmpegBuffer(midia.buffer, 'webp', 'jpg', ['-vframes', '1', '-q:v', '5']);
            } catch {}
            await sock.sendMessage(chatId, {
              video, gifPlayback: true, jpegThumbnail: thumb || undefined,
              caption: `🎞️ Figurinha virada GIF 👻\n${assinaturaSants()}`,
            }, { quoted: msg });
          } catch (erroTogif) {
            console.error('togif:', erroTogif?.message || erroTogif);
            await responder('⚠️ Não consegui transformar essa figurinha em GIF. Se ela for figurinha animada do WhatsApp (Lottie), esse formato não converte — tenta com uma figurinha comum.');
          }
          return;
        }
        if (comando === 'mp3') {
          const midia = await baixarMidiaCitada(['video', 'audio']);
          if (!midia) {
            await responder('🎵 Responda um vídeo ou áudio com !mp3.');
            return;
          }
          try {
            const audio = await rodarFfmpegBuffer(midia.buffer, midia.tipo === 'video' ? 'mp4' : 'ogg', 'mp3', ['-vn', '-codec:a', 'libmp3lame', '-q:a', '4']);
            await sock.sendMessage(chatId, { audio, mimetype: 'audio/mpeg', fileName: 'sants.mp3' }, { quoted: msg });
          } catch {
            await responder('⚠️ Não consegui converter para mp3.');
          }
          return;
        }
        if (comando === 'efeitoimagem') {
          const efeito = (args[0] || '').toLowerCase();
          const filtros = {
            pb: 'format=gray', sepia: 'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131',
            blur: 'boxblur=8:2', inverter: 'negate', espelho: 'hflip',
          };
          const midia = await baixarMidiaCitada(['image']);
          if (!filtros[efeito] || !midia) {
            await responder('🎨 Responda uma imagem com !efeitoimagem <pb|sepia|blur|inverter|espelho>');
            return;
          }
          try {
            const imagem = await rodarFfmpegBuffer(midia.buffer, 'jpg', 'jpg', ['-vf', filtros[efeito], '-vframes', '1']);
            await sock.sendMessage(chatId, { image: imagem, caption: `🎨 Efeito ${efeito} aplicado 👻` }, { quoted: msg });
          } catch {
            await responder('⚠️ Não consegui aplicar o efeito.');
          }
          return;
        }
        if (comando === 'efeitoaudio') {
          const efeito = (args[0] || '').toLowerCase();
          const filtros = {
            grave: 'asetrate=44100*0.7,aresample=44100',
            agudo: 'asetrate=44100*1.4,aresample=44100',
            robo: 'afftfilt=real=\'hypot(re,im)*sin(0)\':imag=\'hypot(re,im)*cos(0)\':win_size=512:overlap=0.75',
            eco: 'aecho=0.8:0.9:1000:0.3',
          };
          const midia = await baixarMidiaCitada(['audio', 'video']);
          if (!filtros[efeito] || !midia) {
            await responder('🎧 Responda um áudio com !efeitoaudio <grave|agudo|robo|eco>');
            return;
          }
          try {
            const audio = await rodarFfmpegBuffer(midia.buffer, midia.tipo === 'video' ? 'mp4' : 'ogg', 'mp3', ['-vn', '-af', filtros[efeito]]);
            await sock.sendMessage(chatId, { audio, mimetype: 'audio/mpeg', ptt: true }, { quoted: msg });
          } catch {
            await responder('⚠️ Não consegui aplicar o efeito no áudio.');
          }
          return;
        }
        if (comando === 'meme') {
          const [cima, baixo] = args.join(' ').split('|').map((t) => t.trim());
          const midia = await baixarMidiaCitada(['image']);
          if (!cima || !midia) {
            await responder('😂 Responda uma imagem com !meme <texto de cima> | <texto de baixo>');
            return;
          }
          try {
            const { default: sharp } = await import('sharp');
            const meta = await sharp(midia.buffer).metadata();
            const largura = meta.width || 800;
            const altura = meta.height || 800;
            const escapar = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').toUpperCase().slice(0, 60);
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}">
              <text x="50%" y="8%" text-anchor="middle" font-family="Arial Black, Arial" font-size="${Math.max(28, largura / 14)}" font-weight="900" fill="white" stroke="black" stroke-width="3">${escapar(cima)}</text>
              <text x="50%" y="96%" text-anchor="middle" font-family="Arial Black, Arial" font-size="${Math.max(28, largura / 14)}" font-weight="900" fill="white" stroke="black" stroke-width="3">${escapar(baixo)}</text>
            </svg>`;
            const imagem = await sharp(midia.buffer).composite([{ input: Buffer.from(svg) }]).jpeg().toBuffer();
            await sock.sendMessage(chatId, { image: imagem, caption: `😂 Meme criado pela Sants 👻\n${assinaturaSants()}` }, { quoted: msg });
          } catch {
            await responder('⚠️ Não consegui criar o meme.');
          }
          return;
        }
        if (comando === 'comprimir') {
          const midia = await baixarMidiaCitada(['image', 'video']);
          if (!midia) {
            await responder('🗜️ Responda uma imagem ou vídeo com !comprimir.');
            return;
          }
          try {
            if (midia.tipo === 'image') {
              const imagem = await rodarFfmpegBuffer(midia.buffer, 'jpg', 'jpg', ['-vf', 'scale=iw/2:ih/2', '-q:v', '8', '-vframes', '1']);
              await sock.sendMessage(chatId, { image: imagem, caption: `🗜️ Comprimida: ${(midia.buffer.length / 1024).toFixed(0)} KB → ${(imagem.length / 1024).toFixed(0)} KB` }, { quoted: msg });
            } else {
              const video = await rodarFfmpegBuffer(midia.buffer, 'mp4', 'mp4', ['-vf', 'scale=640:-2', '-c:v', 'libx264', '-crf', '32', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '64k']);
              await sock.sendMessage(chatId, { video, mimetype: 'video/mp4', caption: `🗜️ Comprimido: ${(midia.buffer.length / 1048576).toFixed(1)} MB → ${(video.length / 1048576).toFixed(1)} MB` }, { quoted: msg });
            }
          } catch {
            await responder('⚠️ Não consegui comprimir essa mídia.');
          }
          return;
        }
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
        salvarWaifus(); // a coleção fica salva e sobrevive a reinícios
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

      // !ranking — quem tem mais waifus (da coleção salva).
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
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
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

      // !ppt / !jokenpo <pedra|papel|tesoura> — pedra, papel e tesoura
      // contra o bot. Vitória em grupo conta ponto para o !rankjkp.
      if (comando === 'ppt' || comando === 'jokenpo') {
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
        let venceu = false;
        if (voce === bot) resultado = '🤝 Empate!';
        else if (
          (voce === 'pedra' && bot === 'tesoura') ||
          (voce === 'papel' && bot === 'pedra') ||
          (voce === 'tesoura' && bot === 'papel')
        ) {
          resultado = '🎉 Você ganhou! A Hu Tao... digo, a Sants Bot deixa você ganhar dessa vez. Hehe~';
          venceu = true;
        } else resultado = '😈 Eu ganhei! Melhor sorte na próxima, mortal!';
        if (venceu && ehGrupo(chatId)) {
          const cfgJkp = configGrupo(chatId);
          cfgJkp.jokenpo[remetente] = (cfgJkp.jokenpo[remetente] || 0) + 1;
          salvarConfigThrottled();
        }
        await responder(`Você: ${emoji[voce]} ${voce}\nEu: ${emoji[bot]} ${bot}\n\n${resultado}`);
        return;
      }

      // !quiz — pergunta de anime. Sem argumento: nova pergunta.
      // Com letra (a/b/c/d): responde a pergunta ativa.
      if (comando === 'quiz') {
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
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

      // !piada — conta uma piada aleatória.
      if (comando === 'piada') {
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
        await responder(`😂 ${PIADAS[Math.floor(Math.random() * PIADAS.length)]}`);
        return;
      }

      // !ship @a @b — calcula a compatibilidade do casal.
      if (comando === 'ship') {
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
        const marcadosShip = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        if (marcadosShip.length < 2) {
          await responder('💘 Use: !ship @pessoa1 @pessoa2');
          return;
        }
        const [shipA, shipB] = marcadosShip;
        const pctShip = Math.floor(Math.random() * 101);
        await responder(
          `💘 *Ship:* @${shipA.split('@')[0]} + @${shipB.split('@')[0]}\n❤️ Compatibilidade: *${pctShip}%*\n${fraseShip(pctShip)}`,
          { mentions: [shipA, shipB] },
        );
        return;
      }

      // !moeda — cara ou coroa.
      if (comando === 'moeda') {
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
        await responder(Math.random() < 0.5 ? '🪙 Deu *cara*!' : '🪙 Deu *coroa*!');
        return;
      }

      // !roleta — sorteia um membro do grupo.
      if (comando === 'roleta') {
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
        if (!ehGrupo(chatId)) {
          await responder('🎡 A roleta só funciona em grupo.');
          return;
        }
        const participantesRoleta = await participantesDoGrupo(sock, chatId);
        const idsRoleta = participantesRoleta.map((p) => p.id).filter((id) => id !== sock.user?.id);
        if (idsRoleta.length === 0) {
          await responder('🎡 Não achei ninguém no grupo para sortear.');
          return;
        }
        const sorteado = idsRoleta[Math.floor(Math.random() * idsRoleta.length)];
        await responder(`🎡 A roleta parou em @${sorteado.split('@')[0]}!`, { mentions: [sorteado] });
        return;
      }

      // !rankjkp — ranking do jokenpô (vitórias no grupo).
      if (comando === 'rankjkp') {
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
        if (!ehGrupo(chatId)) {
          await responder('🏆 O ranking do jokenpô só funciona em grupo.');
          return;
        }
        const placar = Object.entries(configGrupo(chatId).jokenpo || {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5);
        if (placar.length === 0) {
          await responder('🏆 Ninguém venceu no jokenpô ainda. Jogue com !jokenpo <pedra|papel|tesoura>!');
          return;
        }
        const linhas = placar.map(([id, v], i) => `${i + 1}º @${id.split('@')[0]} — ${v} ${v === 1 ? 'vitória' : 'vitórias'}`);
        await responder(`🏆 *Ranking do Jokenpô:*\n${linhas.join('\n')}`, { mentions: placar.map(([id]) => id) });
        return;
      }

      // Medidores (!gay, !feio, !lindo...): porcentagem aleatória.
      // Uso: !<medidor> [@pessoa] — sem marcação, mede quem mandou.
      if (MEDIDORES[comando]) {
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
        const alvoMedidor = extrairAlvo(msg, partes) || remetente;
        const pctMedidor = Math.floor(Math.random() * 101);
        const textoMedidor = `📊 *Medidor ${MEDIDORES[comando]}:* @${alvoMedidor.split('@')[0]} — *${pctMedidor}%*`;
        // O medidor !puta vai com GIF de piscadinha junto.
        if (comando === 'puta') {
          const gif = await buscarGifAcao(comando);
          if (gif) {
            try {
              await sock.sendMessage(chatId, { video: gif.video, gifPlayback: true, jpegThumbnail: gif.thumb || undefined, caption: textoMedidor, mentions: [alvoMedidor] }, { quoted: msg });
              return;
            } catch {}
          }
        }
        await responder(textoMedidor, { mentions: [alvoMedidor] });
        return;
      }

      // Ações com membros (!tapa, !beijo, !abracar...): @a <verbo> @b.
      if (ACOES[comando]) {
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
        const alvoAcao = extrairAlvo(msg, partes);
        if (!alvoAcao) {
          await responder(`💘 Use: !${comando} @pessoa`);
          return;
        }
        if (alvoAcao === remetente) {
          await responder('😅 Você não pode fazer isso em si mesmo, mortal!');
          return;
        }
        const textoAcao = `💘 @${remetente.split('@')[0]} ${ACOES[comando]} @${alvoAcao.split('@')[0]}`;
        // Ação com GIF de anime (quando a API tem um para ela).
        const gif = await buscarGifAcao(comando);
        if (gif) {
          try {
            await sock.sendMessage(chatId, { video: gif.video, gifPlayback: true, jpegThumbnail: gif.thumb || undefined, caption: textoAcao, mentions: [remetente, alvoAcao] }, { quoted: msg });
            return;
          } catch {}
        }
        await responder(textoAcao, { mentions: [remetente, alvoAcao] });
        return;
      }

      // Rankings Top 5 (!rankgay, !rankcorno...): 5 membros aleatórios.
      if (RANKS[comando]) {
        if (!brincadeirasAtivas(chatId)) {
          await responder('🎲 As brincadeiras estão desativadas neste grupo. Um admin pode ativar com !brincadeiras on.');
          return;
        }
        if (!ehGrupo(chatId)) {
          await responder('🏆 Os rankings só funcionam em grupo.');
          return;
        }
        const participantesRank = await participantesDoGrupo(sock, chatId);
        const idsRank = participantesRank.map((p) => p.id).filter((id) => id !== sock.user?.id);
        if (idsRank.length < 2) {
          await responder('🏆 Precisa de pelo menos 2 pessoas no grupo para o ranking.');
          return;
        }
        const top = [...idsRank].sort(() => Math.random() - 0.5).slice(0, 5);
        const linhasRank = top.map((id, i) => `${i + 1}º @${id.split('@')[0]} — ${Math.floor(Math.random() * 101)}%`);
        await responder(`🏆 *Top 5 ${RANKS[comando]}:*\n${linhasRank.join('\n')}`, { mentions: top });
        return;
      }

      // !todos / !tagall / !marcar — marca todo mundo do grupo (só admins).
      if (comando === 'todos' || comando === 'tagall' || comando === 'totag' || comando === 'marcar') {
        if (!ehGrupo(chatId)) {
          await responder('👥 O !todos só funciona em grupo.');
          return;
        }
        const participantes = await participantesDoGrupo(sock, chatId);
        if (!ehAdminOuDono(participantes)) {
          await responder('🛡️ Só admins do grupo podem usar o !todos.');
          return;
        }
        // !marcar @pessoa marca só aquela pessoa; sem marcação, marca todo mundo.
        if (comando === 'marcar') {
          const alvoMarcar = extrairAlvo(msg, partes);
          if (alvoMarcar) {
            await responder(`👉 @${alvoMarcar.split('@')[0]}`, { mentions: [alvoMarcar] });
            return;
          }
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
        if (!ehAdminOuDono(participantes)) {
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
        const protegido = await motivoProtegido(sock, alvo);
        if (protegido === 'dono') {
          await responder('👑 Não vou banir meu mestre!');
          return;
        }
        if (protegido === 'subdona') {
          await responder('🤝 Não vou banir uma subdona do bot!');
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

      // !setfigban — registra outra figurinha como a fig de banir.
      // Responda uma figurinha com !setfigban (só dono/subdona).
      // Útil se o WhatsApp reencodar a fig BANIDO! e o hash mudar:
      // aí é só mandar a fig salva e registrar ela com este comando.
      if (comando === 'setfigban') {
        if (!souDonoOuSub) {
          await responder('🛡️ Só o dono (ou subdona) pode trocar a figurinha de banir.');
          return;
        }
        const citada = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const figCitada = citada?.stickerMessage;
        if (!figCitada || !figCitada.fileSha256) {
          await responder('🖼️ Responda uma figurinha com !setfigban para ela virar a fig de banir.');
          return;
        }
        const hash = figCitada.fileSha256 instanceof Uint8Array
          ? Buffer.from(figCitada.fileSha256).toString('base64')
          : String(figCitada.fileSha256);
        CONFIG.figBanHash = hash;
        hashFigBanCache = null;
        if (salvarConfig()) {
          await responder('✅ Figurinha de banir trocada! Agora é só responder a mensagem de alguém com ela para banir.');
        } else {
          await responder('⚠️ Não consegui salvar. Tenta de novo.');
        }
        return;
      }

      // !delfigban — remove a figurinha de banir personalizada e volta
      // para a fig BANIDO! original (só dono/subdona).
      if (comando === 'delfigban') {
        if (!souDonoOuSub) {
          await responder('🛡️ Só o dono (ou subdona) pode remover a figurinha de banir.');
          return;
        }
        if (!CONFIG.figBanHash) {
          await responder('🖼️ Não tem figurinha personalizada — já está usando a fig BANIDO! original.');
          return;
        }
        CONFIG.figBanHash = null;
        hashFigBanCache = null;
        if (salvarConfig()) {
          await responder('✅ Figurinha de banir removida! Voltou a fig BANIDO! original.');
        } else {
          await responder('⚠️ Não consegui salvar. Tenta de novo.');
        }
        return;
      }

      // !setgif <ação> — troca o GIF de uma ação (responda um GIF/vídeo).
      // Ex.: responda um vídeo com !setgif beijo. Só dono/subdona.
      if (comando === 'setgif' || comando === 'delgif' || comando === 'listagifs') {
        if (!souDonoOuSub) {
          await responder('🎞️ Só o dono ou a subdona podem trocar os GIFs das ações.');
          return;
        }
        if (comando === 'listagifs') {
          let personalizados = [];
          try {
            personalizados = fs.readdirSync(PASTA_GIF_CUSTOM)
              .filter((f) => f.endsWith('.mp4'))
              .map((f) => f.replace(/\.mp4$/, ''));
          } catch {}
          await responder(personalizados.length
            ? `🎞️ *GIFs personalizados:* ${personalizados.join(', ')}\nRemova com !delgif <ação>.`
            : '🎞️ Nenhum GIF personalizado ainda. Responda um GIF/vídeo com !setgif <ação> (ex.: !setgif beijo).');
          return;
        }
        const acaoGif = String(args[0] || '').toLowerCase()
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!GIF_ACAO[acaoGif]) {
          await responder(`🎞️ Ação não encontrada. Ações com GIF: ${Object.keys(GIF_ACAO).join(', ')}.`);
          return;
        }
        if (comando === 'delgif') {
          let removeu = false;
          for (const ext of ['mp4', 'jpg']) {
            try { fs.unlinkSync(path.join(PASTA_GIF_CUSTOM, `${acaoGif}.${ext}`)); removeu = true; } catch {}
          }
          await responder(removeu
            ? `🎞️ GIF personalizado do !${acaoGif} removido. Voltou o GIF padrão.`
            : `🎞️ O !${acaoGif} não tem GIF personalizado.`);
          return;
        }
        const citadaGif = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const conteudoGif = citadaGif || msg.message;
        const tipoGif = ['video', 'image', 'sticker', 'document'].find((t) => conteudoGif?.[`${t}Message`]);
        if (!tipoGif) {
          await responder(`🎞️ Responda um GIF ou vídeo curto com !setgif ${acaoGif} para ele virar o GIF do comando.`);
          return;
        }
        try {
          const mensagemGif = citadaGif ? { key: msg.key, message: citadaGif } : msg;
          const bufferGif = await downloadMediaMessage(mensagemGif, 'buffer', {});
          if (!bufferGif?.length || bufferGif.length > 16 * 1024 * 1024) {
            await responder('🎞️ Esse arquivo é grande demais (máx. 16 MB).');
            return;
          }
          fs.mkdirSync(PASTA_GIF_CUSTOM, { recursive: true });
          const sufixoGif = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
          const tmpInGif = path.join(__dirname, `.setgif-${sufixoGif}.bin`);
          const tmpOutGif = path.join(PASTA_GIF_CUSTOM, `${acaoGif}.mp4`);
          const tmpThumbGif = path.join(PASTA_GIF_CUSTOM, `${acaoGif}.jpg`);
          fs.writeFileSync(tmpInGif, bufferGif);
          try {
            await execFileAsync('ffmpeg', [
              '-y', '-i', tmpInGif, '-t', '10',
              '-movflags', 'faststart', '-pix_fmt', 'yuv420p',
              '-vf', 'fps=20,scale=480:-2:flags=lanczos,scale=trunc(iw/2)*2:trunc(ih/2)*2',
              '-an', tmpOutGif,
            ], { timeout: 60000 });
            await execFileAsync('ffmpeg', ['-y', '-i', tmpOutGif, '-vframes', '1', '-q:v', '5', tmpThumbGif]).catch(() => {});
          } finally {
            try { fs.unlinkSync(tmpInGif); } catch {}
          }
          await responder(`🎞️ Pronto! Agora o !${acaoGif} usa o seu GIF. Para voltar ao padrão: !delgif ${acaoGif}.`);
        } catch {
          await responder('🎞️ Não consegui usar esse arquivo como GIF. Manda um GIF ou vídeo curto válido.');
        }
        return;
      }

      // ---- Proteções do grupo (liga/desliga, só admins) ----
      if (comando === 'antilink') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('antilink', 'Anti-link', 'antilink');
        return;
      }
      if (comando === 'antipay') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('antipay', 'Anti-pay (mensagem de pagamento)', 'antipay');
        return;
      }
      if (comando === 'antifantasma') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('antifantasma', 'Anti-fantasma (mensagem invisível)', 'antifantasma');
        return;
      }
      if (comando === 'xingamentos') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('antipalavrao', 'Anti-palavrão', 'xingamentos');
        return;
      }
      if (comando === 'autofigu') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('autofigu', 'Autofigu', 'autofigu');
        return;
      }
      if (comando === 'welcome') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('welcome', 'Boas-vindas', 'welcome');
        return;
      }
      if (comando === 'despedida' || comando === 'saida' || comando === 'bye') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('despedida', 'Despedida (saiu do grupo)', 'despedida');
        return;
      }
      if (comando === 'views') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('antiviewonce', 'Anti view-once', 'views');
        return;
      }
      if (comando === 'antidelete') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('antidelete', 'Anti-delete', 'antidelete');
        return;
      }
      if (comando === 'antispam') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('antispam', 'Anti-spam', 'antispam');
        return;
      }
      if (comando === 'antitrava') {
        if (!(await exigeAdminGrupo())) return;
        await toggleGrupo('antitrava', 'Anti-trava', 'antitrava');
        return;
      }

      // !autoresposta add gatilho | resposta / lista / del gatilho
      if (comando === 'autoresposta') {
        if (!(await exigeAdminGrupo())) return;
        const cfg = configGrupo(chatId);
        const sub = (args[0] || '').toLowerCase();
        if (sub === 'lista') {
          const itens = Object.entries(cfg.autorespostas || {});
          await responder(itens.length
            ? `🤖 *Auto-respostas (${itens.length}):*\n${itens.map(([g, r]) => `• "${g}" → ${r}`).join('\n')}`
            : '🤖 Nenhuma auto-resposta neste grupo. Crie com !autoresposta add gatilho | resposta');
          return;
        }
        if (sub === 'add') {
          const [gatilho, resposta] = args.slice(1).join(' ').split('|').map((t) => t.trim());
          if (!gatilho || !resposta) {
            await responder('🤖 Use: !autoresposta add gatilho | resposta\nEx.: !autoresposta add bom dia | Bom dia, grupo! 👻');
            return;
          }
          cfg.autorespostas[gatilho.toLowerCase()] = resposta;
          salvarConfig();
          await responder(`✅ Auto-resposta criada: quando falarem "${gatilho}", eu respondo.`);
          return;
        }
        if (sub === 'del' || sub === 'remover') {
          const gatilho = args.slice(1).join(' ').trim().toLowerCase();
          if (!gatilho || !(gatilho in cfg.autorespostas)) {
            await responder('🤖 Não achei essa auto-resposta. Veja com !autoresposta lista');
            return;
          }
          delete cfg.autorespostas[gatilho];
          salvarConfig();
          await responder('✅ Auto-resposta removida.');
          return;
        }
        await responder('🤖 Use: !autoresposta add gatilho | resposta, !autoresposta lista ou !autoresposta del gatilho');
        return;
      }

      // !setwelcome / !setdespedida — texto personalizado (use @user).
      if (comando === 'setwelcome' || comando === 'setdespedida') {
        if (!(await exigeAdminGrupo())) return;
        const textoNovo = args.join(' ').trim();
        const cfg = configGrupo(chatId);
        if (!textoNovo || textoNovo.toLowerCase() === 'off') {
          if (comando === 'setwelcome') cfg.welcomeTexto = null;
          else cfg.despedidaTexto = null;
          salvarConfig();
          await responder('✅ Texto personalizado removido. Voltou o padrão da Sants.');
          return;
        }
        if (comando === 'setwelcome') { cfg.welcomeTexto = textoNovo; cfg.welcome = true; }
        else { cfg.despedidaTexto = textoNovo; cfg.despedida = true; }
        salvarConfig();
        await responder('✅ Texto salvo! Use @user onde quer marcar a pessoa.');
        return;
      }

      // !enquete pergunta | opção 1 | opção 2
      if (comando === 'enquete') {
        const partesEnquete = args.join(' ').split('|').map((t) => t.trim()).filter(Boolean);
        if (partesEnquete.length < 3 || partesEnquete.length > 13) {
          await responder('📊 Use: !enquete pergunta | opção 1 | opção 2');
          return;
        }
        try {
          await sock.sendMessage(chatId, {
            poll: { name: partesEnquete[0], values: partesEnquete.slice(1), selectableCount: 1 },
          }, { quoted: msg });
        } catch {
          await responder('⚠️ Não consegui criar a enquete.');
        }
        return;
      }

      // !lembrete <minutos> <texto>
      if (comando === 'lembrete') {
        const minutos = Number(args[0]);
        const textoLembrete = args.slice(1).join(' ').trim();
        if (!Number.isFinite(minutos) || minutos < 1 || minutos > 10080 || !textoLembrete) {
          await responder('⏰ Use: !lembrete <minutos> <texto>\nEx.: !lembrete 30 beber água');
          return;
        }
        if (!Array.isArray(CONFIG.lembretes)) CONFIG.lembretes = [];
        CONFIG.lembretes.push({
          chatId, remetente, texto: textoLembrete,
          quando: Date.now() + minutos * 60000,
        });
        salvarConfig();
        agendarLembretes(sock);
        await responder(`⏰ Lembrete marcado para daqui a ${minutos} minuto(s).`);
        return;
      }

      // !cooldown <segundos> — intervalo entre comandos por pessoa.
      if (comando === 'cooldown') {
        if (!(await exigeAdminGrupo())) return;
        const seg = parseInt(args[0] || '', 10);
        if (Number.isNaN(seg) || seg < 0 || seg > 300) {
          await responder('⏱️ Use: !cooldown <segundos> (0 a 300). Ex.: !cooldown 5');
          return;
        }
        configGrupo(chatId).cooldownSeg = seg;
        salvarConfig();
        await responder(seg === 0 ? '⏱️ Cooldown desativado neste grupo.' : `⏱️ Cooldown de ${seg}s ativado neste grupo.`);
        return;
      }

      // !d / !deteccao — mostra as proteções ativas neste grupo.
      if (comando === 'd' || comando === 'deteccao') {
        if (!ehGrupo(chatId)) {
          await responder('🛡️ A detecção só existe em grupo.');
          return;
        }
        const g = configGrupo(chatId);
        const sim = (v) => (v ? '✅ ativado' : '❌ desativado');
        await responder(
          `🔍 *Detecção neste grupo:*\n\n` +
            `🔗 Anti-link: ${sim(g.antilink)}\n` +
            `💸 Anti-pay: ${sim(g.antipay)}\n` +
            `👻 Anti-fantasma: ${sim(g.antifantasma)}\n` +
            `🤬 Anti-palavrão: ${sim(g.antipalavrao)}\n` +
            `👁️ Anti view-once: ${sim(g.antiviewonce)}\n` +
            `🕵️ Anti-delete: ${sim(g.antidelete)}\n` +
            `🚫 Anti-spam: ${sim(g.antispam)}\n` +
            `🧱 Anti-trava: ${sim(g.antitrava)}\n` +
            `🛡️ Anti-roubo do grupo: ${sim(g.antiroubo)}\n` +
            `🖼️ Autofigu: ${sim(g.autofigu)}\n` +
            `👋 Boas-vindas: ${sim(g.welcome)}\n` +
            `👋 Despedida: ${sim(g.despedida)}\n` +
            `🎲 Brincadeiras: ${sim(g.brincadeiras)}\n` +
            `👻 Conversa com IA: ${sim(g.ia !== false)}\n` +
            `🏠 Aluguel: ${CONFIG.aluguelObrigatorio ? textoStatusAluguel(g.aluguel, { obrigatorio: true, prefixo: PREFIXO }).split('\n')[0] : 'modo desligado'}\n` +
            `👑 Modo só dono: ${sim(g.soDono)}\n` +
            `🛡️ Modo só adm: ${sim(g.soAdm)}\n` +
            `⏱️ Cooldown: ${g.cooldownSeg}s\n` +
            `🔇 Silenciados: ${g.mutes.length}\n` +
            `🚫 Blacklist: ${g.blacklist.length}`,
        );
        return;
      }

      // !grupo f/a — fechar/abrir grupo (alias do !fechargp/!abrirgp).
      if (comando === 'grupo') {
        if (!(await exigeAdminGrupo())) return;
        const modo = (args[0] || '').toLowerCase();
        try {
          if (modo === 'f' || modo === 'fechar' || modo === 'fechado') {
            await sock.groupSettingUpdate(chatId, 'announcement');
            await responder('🔒 Grupo fechado. Só admins podem falar agora.');
          } else if (modo === 'a' || modo === 'abrir' || modo === 'aberto') {
            await sock.groupSettingUpdate(chatId, 'not_announcement');
            await responder('🔓 Grupo aberto. Todo mundo pode falar agora.');
          } else {
            await responder('🔒 Use: !grupo f (fechar) ou !grupo a (abrir)');
          }
        } catch {
          await responder('⚠️ Não consegui mudar o grupo. O bot precisa ser admin.');
        }
        return;
      }

      // !rebaixar @pessoa — tira a administração de alguém (vira membro comum).
      if (comando === 'rebaixar' || comando === 'demote' || comando === 'sermembro') {
        if (!(await exigeAdminGrupo())) return;
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('🛡️ Use: !rebaixar @pessoa');
          return;
        }
        try {
          await sock.groupParticipantsUpdate(chatId, [alvo], 'demote');
          await responder(`⬇️ @${alvo.split('@')[0]} não é mais admin.`, { mentions: [alvo] });
        } catch {
          await responder('⚠️ Não consegui rebaixar. O bot também precisa ser admin do grupo.');
        }
        return;
      }

      // !linkgp — gera o link de convite do grupo.
      if (comando === 'linkgp') {
        if (!(await exigeAdminGrupo())) return;
        try {
          const codigo = await sock.groupInviteCode(chatId);
          await responder(`🔗 Link do grupo:\nhttps://chat.whatsapp.com/${codigo}`);
        } catch {
          await responder('⚠️ Não consegui gerar o link do grupo.');
        }
        return;
      }

      // !mute / !unmute — silencia (apaga as mensagens) ou dessilencia.
      if (comando === 'mute' || comando === 'unmute') {
        if (!(await exigeAdminGrupo())) return;
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder(`🔇 Use: !${comando} @pessoa`);
          return;
        }
        const g = configGrupo(chatId);
        if (comando === 'mute') {
          const participantes = await participantesDoGrupo(sock, chatId);
          if (ehAdmin(participantes, alvo)) {
            await responder('🛡️ Não dá para silenciar um admin.');
            return;
          }
          if (!g.mutes.includes(alvo)) {
            g.mutes.push(alvo);
            salvarConfig();
          }
          await responder(`🔇 @${alvo.split('@')[0]} foi silenciado. As mensagens dele serão apagadas.`, { mentions: [alvo] });
        } else {
          g.mutes = g.mutes.filter((id) => id !== alvo);
          salvarConfig();
          await responder(`🔊 @${alvo.split('@')[0]} não está mais silenciado.`, { mentions: [alvo] });
        }
        return;
      }

      // !blacklist / !unblacklist — mensagens apagadas; quem entra é expulso.
      if (comando === 'blacklist' || comando === 'unblacklist') {
        if (!(await exigeAdminGrupo())) return;
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder(`🚫 Use: !${comando} @pessoa`);
          return;
        }
        const g = configGrupo(chatId);
        if (comando === 'blacklist') {
          const participantes = await participantesDoGrupo(sock, chatId);
          if (ehAdmin(participantes, alvo)) {
            await responder('🛡️ Não dá para colocar um admin na blacklist.');
            return;
          }
          const protegidoBl = await motivoProtegido(sock, alvo);
          if (protegidoBl === 'dono') {
            await responder('👑 Não vou colocar meu mestre na blacklist!');
            return;
          }
          if (protegidoBl === 'subdona') {
            await responder('🤝 Não vou colocar uma subdona na blacklist!');
            return;
          }
          if (!g.blacklist.includes(alvo)) {
            g.blacklist.push(alvo);
            salvarConfig();
          }
          await responder(`🚫 @${alvo.split('@')[0]} entrou para a blacklist.`, { mentions: [alvo] });
        } else {
          g.blacklist = g.blacklist.filter((id) => id !== alvo);
          salvarConfig();
          await responder(`✅ @${alvo.split('@')[0]} saiu da blacklist.`, { mentions: [alvo] });
        }
        return;
      }

      // !adverter @pessoa — advertência; 3 advertências = ban.
      if (comando === 'adverter') {
        if (!(await exigeAdminGrupo())) return;
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('⚠️ Use: !adverter @pessoa');
          return;
        }
        if (alvo === remetente) {
          await responder('😅 Você não pode se advertir!');
          return;
        }
        const protegidoAdv = await motivoProtegido(sock, alvo);
        if (protegidoAdv === 'dono') {
          await responder('👑 Não vou advertir meu mestre!');
          return;
        }
        if (protegidoAdv === 'subdona') {
          await responder('🤝 Não vou advertir uma subdona do bot!');
          return;
        }
        const g = configGrupo(chatId);
        g.advertencias[alvo] = (g.advertencias[alvo] || 0) + 1;
        const n = g.advertencias[alvo];
        salvarConfig();
        if (n >= 3) {
          delete g.advertencias[alvo];
          salvarConfig();
          try {
            await sock.groupParticipantsUpdate(chatId, [alvo], 'remove');
            await responder(`👢 @${alvo.split('@')[0]} chegou a 3 advertências e foi removido do grupo.`, { mentions: [alvo] });
          } catch {
            await responder('⚠️ Não consegui remover. O bot também precisa ser admin do grupo.');
          }
        } else {
          await responder(`⚠️ @${alvo.split('@')[0]} recebeu uma advertência (${n}/3).`, { mentions: [alvo] });
        }
        return;
      }

      // !inativos [n] — lista quem falou menos de n vezes (sem n: nunca falou).
      if (comando === 'inativos') {
        if (!(await exigeAdminGrupo())) return;
        const limite = args[0] !== undefined ? parseInt(args[0], 10) : 1;
        if (Number.isNaN(limite) || limite < 0) {
          await responder('📉 Use: !inativos [n] — ex.: !inativos 5');
          return;
        }
        const participantes = await participantesDoGrupo(sock, chatId);
        const g = configGrupo(chatId);
        const lista = participantes
          .map((p) => p.id)
          .filter((id) => id !== sock.user?.id && (g.atividade[id] || 0) < limite);
        if (lista.length === 0) {
          await responder('📉 Ninguém com tão pouca atividade por aqui.');
          return;
        }
        const linhas = lista.map((id) => `• @${id.split('@')[0]} — ${g.atividade[id] || 0} mensagens`);
        await responder(`📉 *Inativos (menos de ${limite} ${limite === 1 ? 'mensagem' : 'mensagens'}):*\n${linhas.join('\n')}`, { mentions: lista });
        return;
      }

      // !tempo-pg fechar/abrir HH:MM — programa fechar/abrir o grupo
      // no horário (todos os dias). !tempo-pg off cancela.
      if (comando === 'tempo-pg') {
        if (!(await exigeAdminGrupo())) return;
        const acao = (args[0] || '').toLowerCase();
        const g = configGrupo(chatId);
        if (acao === 'off' || acao === 'cancelar') {
          g.fecharEm = null;
          g.abrirEm = null;
          salvarConfig();
          await responder('🕐 Programação de fechar/abrir cancelada.');
          return;
        }
        const hhmm = args[1] || '';
        if ((acao !== 'fechar' && acao !== 'abrir') || !/^\d{1,2}:\d{2}$/.test(hhmm)) {
          await responder('🕐 Use: !tempo-pg fechar HH:MM | !tempo-pg abrir HH:MM | !tempo-pg off');
          return;
        }
        if (acao === 'fechar') g.fecharEm = hhmm;
        else g.abrirEm = hhmm;
        salvarConfig();
        agendarUmTempoPg(sock, chatId, acao === 'fechar' ? 'fecharEm' : 'abrirEm', hhmm, acao === 'fechar' ? 'announcement' : 'not_announcement');
        await responder(`🕐 O grupo vai ${acao === 'fechar' ? 'fechar' : 'abrir'} às ${hhmm} (todos os dias).`);
        return;
      }

      // !addsticker — salva a figurinha respondida na pasta stickers/.
      if (comando === 'addsticker') {
        const citada = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const stickerCitada = citada?.stickerMessage;
        const stickerDireta = msg.message?.stickerMessage;
        if (!stickerCitada && !stickerDireta) {
          await responder('🏷️ Para salvar, responda uma figurinha com !addsticker.');
          return;
        }
        try {
          const mensagemSticker = stickerCitada ? { key: msg.key, message: citada } : msg;
          const buffer = await downloadMediaMessage(mensagemSticker, 'buffer', {});
          if (!buffer) {
            await responder('⚠️ Não consegui baixar essa figurinha.');
            return;
          }
          const pasta = path.join(__dirname, 'stickers');
          fs.mkdirSync(pasta, { recursive: true });
          const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 12);
          fs.writeFileSync(path.join(pasta, `${hash}.webp`), buffer);
          await responder(`✅ Figurinha salva como ${hash}.webp`);
        } catch {
          await responder('⚠️ Não consegui salvar essa figurinha.');
        }
        return;
      }

      // !backup — resumo + arquivo config.json (só o dono).
      if (comando === 'backup') {
        if (!souDono) {
          await responder('👑 Só o dono pode fazer backup.');
          return;
        }
        try {
          const resumo =
            `📦 *Backup do Sants Bot*\n\n` +
            `👑 Dono: ${CONFIG.dono || 'não definido'}\n` +
            `👥 Subdonas: ${CONFIG.subdonos.length}\n` +
            `❗ Prefixo: ${PREFIXO}\n` +
            `👥 Grupos configurados: ${Object.keys(CONFIG.grupos || {}).length}`;
          await responder(resumo);
          await sock.sendMessage(
            chatId,
            {
              document: fs.readFileSync(CAMINHO_CONFIG),
              fileName: 'sants-bot-config.json',
              mimetype: 'application/json',
            },
            { quoted: msg },
          );
        } catch {
          await responder('⚠️ Não consegui gerar o backup.');
        }
        return;
      }

      // !botoff / !boton — ela para de responder tudo (menos o
      // !boton do dono/subdona) até ser ligada de novo.
      if (['desligar', 'ligar', 'botoff', 'boton', 'statusbot'].includes(comando)) {
        if (!souDonoOuSub) {
          await responder('🔌 Só o dono ou a subdona podem ligar e desligar a Sants.');
          return;
        }
        if (comando === 'statusbot') {
          await responder(CONFIG.botDesligado ? '😴 A Sants está desligada. Use !boton.' : '👻 A Sants está ligada e trabalhando!');
          return;
        }
        CONFIG.botDesligado = comando === 'desligar' || comando === 'botoff';
        salvarConfig();
        await responder(CONFIG.botDesligado
          ? '😴 Sants desligada. Vou ignorar tudo até você mandar !boton.'
          : '👻 Sants ligada de novo! Voltei, mestre.');
        return;
      }

      // !setnomesubdona <nome> — ensina à Sants o nome da subdona,
      // para ela responder quem é a subdona quando perguntarem.
      if (comando === 'setnomesubdona' || comando === 'nomesubdona') {
        if (!souDono) {
          await responder('👑 Só o dono pode definir o nome da subdona.');
          return;
        }
        const nomeNovoSub = args.join(' ').trim().slice(0, 40);
        if (!nomeNovoSub) {
          await responder(CONFIG.nomeSubdona
            ? `👑 Minha subdona se chama ${CONFIG.nomeSubdona}. Para trocar: !setnomesubdona <nome>`
            : '👑 Ainda não sei o nome da subdona. Ensina com: !setnomesubdona <nome>');
          return;
        }
        CONFIG.nomeSubdona = nomeNovoSub;
        salvarConfig();
        await responder(`👑 Aprendi! Minha subdona se chama ${nomeNovoSub}.`);
        return;
      }

      // !visualizar on/off — marca mensagens e status como vistos.
      if (comando === 'visualizar' || comando === 'autovisualizar') {
        if (!souDonoOuSub) {
          await responder('👁️ Só o dono ou a subdona podem ligar o auto-visualizar.');
          return;
        }
        const modoVis = (args[0] || '').toLowerCase();
        if (modoVis === 'on' || modoVis === '1') CONFIG.autoVisualizar = true;
        else if (modoVis === 'off' || modoVis === '0') CONFIG.autoVisualizar = false;
        else {
          await responder(`👁️ Auto-visualizar mensagens e status: ${CONFIG.autoVisualizar ? 'ativado' : 'desativado'}.\nUse: !visualizar on/off`);
          return;
        }
        salvarConfig();
        await responder(CONFIG.autoVisualizar
          ? '👁️ Auto-visualizar ativado: vou marcar mensagens e status como vistos para não acumular notificação.'
          : '👁️ Auto-visualizar desativado.');
        return;
      }

      // !modopv on/off — no privado, só dono/subdona recebem resposta.
      if (comando === 'modopv' || comando === 'pvdonos') {
        if (!souDono) {
          await responder('👑 Só o dono pode ligar o modo PV.');
          return;
        }
        const modoPv = (args[0] || '').toLowerCase();
        if (modoPv === 'on' || modoPv === '1') CONFIG.pvSoDono = true;
        else if (modoPv === 'off' || modoPv === '0') CONFIG.pvSoDono = false;
        else {
          await responder(`🔒 Modo PV só dono/subdona: ${CONFIG.pvSoDono ? 'ativado' : 'desativado'}.\nUse: !modopv on/off`);
          return;
        }
        salvarConfig();
        await responder(CONFIG.pvSoDono
          ? '🔒 Modo PV ativado: no privado, só respondo o dono e a subdona. O resto eu ignoro em silêncio.'
          : '🔓 Modo PV desativado: volto a responder todo mundo no privado.');
        return;
      }

      // !mododono on/off — no grupo, só o dono usa os comandos do bot.
      if (comando === 'mododono' || comando === 'sodono') {
        if (!souDono) {
          await responder('👑 Só o dono pode ligar o modo só dono.');
          return;
        }
        if (!ehGrupo(chatId)) {
          await responder('👑 O modo só dono só faz sentido em grupo.');
          return;
        }
        const v = (args[0] || '').toLowerCase();
        const g = configGrupo(chatId);
        if (['on', '1', 'ligar', 'ativar'].includes(v)) {
          g.soDono = true;
          salvarConfig();
          await responder('👑 Modo só dono ativado neste grupo. Só o dono pode usar os comandos agora.');
        } else if (['off', '0', 'desligar', 'desativar'].includes(v)) {
          g.soDono = false;
          salvarConfig();
          await responder('👑 Modo só dono desativado neste grupo. Todo mundo pode usar o bot de novo.');
        } else {
          await responder(`👑 Modo só dono: ${g.soDono ? 'ativado' : 'desativado'}.\nUse: !mododono on/off`);
        }
        return;
      }

      // !limpar [quantidade] — apaga as últimas mensagens do grupo
      // (padrão 50, máx. 100). Só admins/dono; a bot precisa ser
      // admin do grupo para apagar mensagem dos outros.
      if (comando === 'limpar' || comando === 'limpargp') {
        if (!ehGrupo(chatId)) {
          await responder('🧹 O !limpar só funciona em grupo.');
          return;
        }
        const participantesLimpar = await participantesDoGrupo(sock, chatId).catch(() => []);
        if (!ehAdminOuDono(participantesLimpar)) {
          await responder('🧹 Só admins (ou o dono/subdona) podem limpar o grupo.');
          return;
        }
        const quantidade = Math.min(100, Math.max(1, Number(args[0]) || 50));
        const chaves = (chavesRecentesGrupo.get(chatId) || []).slice(-quantidade);
        if (!chaves.length) {
          await responder('🧹 Ainda não tenho mensagens recentes guardadas deste grupo para apagar.');
          return;
        }
        let apagadas = 0;
        for (const chave of chaves) {
          try {
            await sock.sendMessage(chatId, { delete: chave });
            apagadas++;
          } catch {}
          await new Promise((r) => setTimeout(r, 120));
        }
        chavesRecentesGrupo.set(chatId, []);
        await responder(`🧹 Grupo limpo! Apaguei ${apagadas} mensagem(ns).`);
        return;
      }

      // !soadm on/off — no grupo, só admins usam o bot.
      if (comando === 'soadm' || comando === 'modoadm') {
        if (!ehGrupo(chatId)) {
          await responder('🛡️ O modo só adm só faz sentido em grupo.');
          return;
        }
        const participantesSoadm = await participantesDoGrupo(sock, chatId).catch(() => []);
        if (!ehAdminOuDono(participantesSoadm)) {
          await responder('🛡️ Só admins (ou o dono/subdona) podem ligar o modo só adm.');
          return;
        }
        const v = (args[0] || '').toLowerCase();
        const g = configGrupo(chatId);
        if (['on', '1', 'ligar', 'ativar'].includes(v)) {
          g.soAdm = true;
          salvarConfig();
          await responder('🛡️ Modo só adm ativado neste grupo. Só admins podem usar o bot agora.');
        } else if (['off', '0', 'desligar', 'desativar'].includes(v)) {
          g.soAdm = false;
          salvarConfig();
          await responder('🛡️ Modo só adm desativado neste grupo. Todo mundo pode usar o bot de novo.');
        } else {
          await responder(`🛡️ Modo só adm: ${g.soAdm ? 'ativado' : 'desativado'}.\nUse: !soadm on/off`);
        }
        return;
      }

      // !bangp [id] — bane um grupo de usar o bot (só o dono).
      // Sem id, bane o grupo onde o comando foi enviado.
      if (comando === 'bangp' || comando === 'bangrupo') {
        if (!souDono) {
          await responder('👑 Só o dono pode banir um grupo.');
          return;
        }
        const arg = (args[0] || '').replace(/[^0-9@.]/g, '');
        let gid = '';
        if (arg.includes('@g.us')) gid = arg;
        else if (/^\d+$/.test(arg)) gid = `${arg}@g.us`;
        else if (ehGrupo(chatId)) gid = chatId;
        if (!gid) {
          await responder('🚫 Use: !bangp (neste grupo) ou !bangp <id do grupo>.');
          return;
        }
        if (!CONFIG.gruposBanidos) CONFIG.gruposBanidos = [];
        if (!CONFIG.gruposBanidos.includes(gid)) {
          CONFIG.gruposBanidos.push(gid);
          salvarConfig();
        }
        await responder('🚫 Pronto! As pessoas deste grupo estão banidas de usar o bot. Só o dono continua usando. Para desbanir: !unbangp');
        return;
      }

      // !unbangp [id] — desbane as pessoas do grupo (só o dono).
      // Sem id, desbane o grupo onde o comando foi enviado — funciona
      // de dentro do próprio grupo, porque o dono nunca é bloqueado.
      if (comando === 'desbangp' || comando === 'unbangp') {
        if (!souDono) {
          await responder('👑 Só o dono pode desbanir um grupo.');
          return;
        }
        const arg = (args[0] || '').replace(/[^0-9@.]/g, '');
        let gid = '';
        if (arg.includes('@g.us')) gid = arg;
        else if (/^\d+$/.test(arg)) gid = `${arg}@g.us`;
        else if (ehGrupo(chatId)) gid = chatId;
        if (!gid) {
          await responder('✅ Use: !unbangp (neste grupo) ou !unbangp <id do grupo>.');
          return;
        }
        const antes = (CONFIG.gruposBanidos || []).length;
        CONFIG.gruposBanidos = (CONFIG.gruposBanidos || []).filter((id) => id !== gid);
        if (CONFIG.gruposBanidos.length === antes) {
          await responder(`✅ O grupo ${gid} não estava banido.`);
          return;
        }
        salvarConfig();
        await responder('✅ Grupo desbanido! Todo mundo pode usar o bot de novo.');
        return;
      }

      // !listabangp — lista os grupos banidos (só o dono).
      if (comando === 'listabangp') {
        if (!souDono) {
          await responder('👑 Só o dono pode ver a lista de grupos banidos.');
          return;
        }
        const lista = CONFIG.gruposBanidos || [];
        if (lista.length === 0) {
          await responder('✅ Nenhum grupo banido.');
          return;
        }
        await responder(`🚫 *Grupos banidos (${lista.length}):*\n${lista.map((id) => `• ${id}`).join('\n')}\n\nPara desbanir: !unbangp <id>`);
        return;
      }

      // ---- Aluguel manual por dias ----
      // O pagamento é fora do bot: o dono recebe e ativa os dias aqui.
      const idGrupoDosArgs = (listaArgs) => {
        for (const argBruto of listaArgs) {
          const arg = String(argBruto || '').replace(/[^0-9@.]/g, '');
          if (arg.includes('@g.us')) return arg;
          if (/^\d{10,}$/.test(arg)) return `${arg}@g.us`;
        }
        return ehGrupo(chatId) ? chatId : '';
      };

      // !aluguelmodo on/off — liga/desliga a exigência de aluguel (só dono).
      if (comando === 'aluguelmodo') {
        if (!souDono) {
          await responder('👑 Só o dono pode mudar o modo aluguel.');
          return;
        }
        const v = (args[0] || '').toLowerCase();
        if (['on', '1', 'ligar', 'ativar'].includes(v)) {
          CONFIG.aluguelObrigatorio = true;
          salvarConfig();
          await responder('👻 Modo aluguel ligado. Grupo sem aluguel ativo não usa comandos nem IA. Dono e subdona continuam passando.');
        } else if (['off', '0', 'desligar', 'desativar'].includes(v)) {
          CONFIG.aluguelObrigatorio = false;
          salvarConfig();
          await responder('👻 Modo aluguel desligado. A Sants volta a funcionar em todos os grupos.');
        } else {
          await responder(`👻 Modo aluguel: ${CONFIG.aluguelObrigatorio ? 'ligado' : 'desligado'}.\nUse: !aluguelmodo on/off`);
        }
        return;
      }

      // !alugar <dias> [id do grupo] / !renovar <dias> [id] — só dono.
      // Soma os dias ao tempo que ainda resta; vencido conta de agora.
      if (comando === 'alugar' || comando === 'renovar') {
        if (!souDono) {
          await responder('👑 Só o dono pode ativar ou renovar aluguel.');
          return;
        }
        const dias = Number(args[0]);
        const gid = idGrupoDosArgs(args.slice(1));
        if (!gid) {
          await responder('👻 Use dentro do grupo: !alugar <dias>\nOu no privado: !alugar <dias> <id do grupo>');
          return;
        }
        const cfgAluguel = configGrupo(gid);
        const novoAluguel = adicionarDiasAluguel(cfgAluguel.aluguel, dias);
        if (!novoAluguel) {
          await responder('👻 Use: !alugar <dias de 1 a 365>\nExemplo: !alugar 30');
          return;
        }
        cfgAluguel.aluguel = novoAluguel;
        salvarConfig();
        if (novoAluguel.vitalicio) {
          await responder('👑 Este grupo já é livre/vitalício, não precisa de aluguel.');
        } else {
          await responder(`✅ Aluguel ativado por ${dias} dia(s).\n⏳ Faltam ${formatarRestanteAluguel(statusAluguel(novoAluguel).restanteMs)}.\n📅 Vence em ${formatarDataAluguel(novoAluguel.expiraEm)}.`);
        }
        return;
      }

      // !aluguel — status do aluguel deste grupo (qualquer pessoa).
      if (comando === 'aluguel') {
        const gid = souDono ? idGrupoDosArgs(args) : (ehGrupo(chatId) ? chatId : '');
        if (!gid) {
          await responder('👻 Use !aluguel dentro do grupo para ver o status.');
          return;
        }
        await responder(textoStatusAluguel(configGrupo(gid).aluguel, {
          obrigatorio: CONFIG.aluguelObrigatorio,
          prefixo: PREFIXO,
        }));
        return;
      }

      // !cancelaraluguel [id] — remove o aluguel do grupo (só dono).
      if (comando === 'cancelaraluguel') {
        if (!souDono) {
          await responder('👑 Só o dono pode cancelar aluguel.');
          return;
        }
        const gid = idGrupoDosArgs(args);
        if (!gid) {
          await responder('👻 Use dentro do grupo: !cancelaraluguel\nOu no privado: !cancelaraluguel <id do grupo>');
          return;
        }
        configGrupo(gid).aluguel = null;
        salvarConfig();
        await responder('👻 Aluguel cancelado neste grupo.');
        return;
      }

      // !aluguelvitalicio / !grupolivre [id] — grupo do dono, sem vencimento.
      if (comando === 'aluguelvitalicio' || comando === 'grupolivre') {
        if (!souDono) {
          await responder('👑 Só o dono pode deixar um grupo livre/vitalício.');
          return;
        }
        const gid = idGrupoDosArgs(args);
        if (!gid) {
          await responder('👻 Use dentro do grupo: !grupolivre\nOu no privado: !grupolivre <id do grupo>');
          return;
        }
        configGrupo(gid).aluguel = { vitalicio: true, expiraEm: null, avisado3Dias: false, avisadoVencido: false };
        salvarConfig();
        await responder('👑 Grupo livre/vitalício. A Sants funciona aqui sem vencimento. 👻');
        return;
      }

      // !listaaluguel — grupos com aluguel ou vitalícios (só dono).
      if (comando === 'listaaluguel') {
        if (!souDono) {
          await responder('👑 Só o dono pode ver a lista de aluguéis.');
          return;
        }
        await responder(await montarListaAlugueis());
        return;
      }

      // !promover — vira admin do grupo (só admins, só em grupo).
      if (comando === 'promover' || comando === 'promote' || comando === 'seradm') {
        if (!ehGrupo(chatId)) {
          await responder('🛡️ O !promover só funciona em grupo.');
          return;
        }
        const participantes = await participantesDoGrupo(sock, chatId);
        if (!ehAdminOuDono(participantes)) {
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
        if (!ehAdminOuDono(participantes)) {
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
        if (!ehAdminOuDono(participantes)) {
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

      // !dono — quadro imponente com o dono e as subdonas do bot.
      if (comando === 'dono') {
        await responder(
          textoDono(CONFIG.dono, CONFIG.subdonos, CONFIG.donoExtras, PREFIXO),
          { mentions: [CONFIG.dono, ...(CONFIG.donoExtras || []), ...CONFIG.subdonos].filter(Boolean) },
        );
        return;
      }

      // !adddono — registra outro número seu como dono (só o dono).
      // Serve para quem tem dois números: os dois valem como dono
      // (saudação de mestre, proteção, comandos de dono).
      if (comando === 'adddono') {
        if (!souDono) {
          await responder('👑 Só o dono do bot pode adicionar outro número de dono.');
          return;
        }
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('👑 Use: !adddono @pessoa  (ou !adddono <número com DDD>)');
          return;
        }
        if (alvo === CONFIG.dono || (CONFIG.donoExtras || []).includes(alvo)) {
          await responder('👑 Esse número já é dono do bot!');
          return;
        }
        CONFIG.donoExtras.push(alvo);
        salvarConfig();
        await responder(`👑 @${alvo.split('@')[0]} agora também é dono do bot!`, { mentions: [alvo] });
        return;
      }

      // !deldono — remove um número extra de dono (só o dono).
      // Não remove o dono principal — para trocar ele, use !setdono.
      if (comando === 'deldono') {
        if (!souDono) {
          await responder('👑 Só o dono do bot pode remover um número de dono.');
          return;
        }
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('👑 Use: !deldono @pessoa  (ou !deldono <número com DDD>)');
          return;
        }
        if (alvo === CONFIG.dono) {
          await responder('👑 Esse é o dono principal — para trocar ele, use !setdono @pessoa');
          return;
        }
        CONFIG.donoExtras = (CONFIG.donoExtras || []).filter((d) => d !== alvo);
        salvarConfig();
        await responder(`👑 @${alvo.split('@')[0]} não é mais dono do bot.`, { mentions: [alvo] });
        return;
      }

      // !setdono — muda o dono do bot (só o dono atual).
      // Se ainda não tem dono, a primeira pessoa a usar vira dono —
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

      // !addsubdono — adiciona uma subdona (só o dono).
      if (comando === 'addsubdono') {
        if (!souDono) {
          await responder('👑 Só o dono do bot pode adicionar subdona.');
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
        await responder(`🤝 @${alvo.split('@')[0]} agora é subdona do bot!`, { mentions: [alvo] });
        return;
      }

      // !delsubdono — remove uma subdona (só o dono).
      if (comando === 'delsubdono') {
        if (!souDono) {
          await responder('👑 Só o dono do bot pode remover subdona.');
          return;
        }
        const alvo = extrairAlvo(msg, partes);
        if (!alvo) {
          await responder('👑 Use: !delsubdono @pessoa');
          return;
        }
        CONFIG.subdonos = CONFIG.subdonos.filter((s) => s !== alvo);
        salvarConfig();
        await responder(`🤝 @${alvo.split('@')[0]} não é mais subdona do bot.`, { mentions: [alvo] });
        return;
      }

      // !subdonos — lista as subdonas do bot.
      if (comando === 'subdonos') {
        const lista = CONFIG.subdonos.length
          ? CONFIG.subdonos.map((s, i) => `${i + 1}. @${s.split('@')[0]}`).join('\n')
          : 'Nenhuma subdona ainda. O dono adiciona com !addsubdono @pessoa';
        await responder(`🤝 *Subdonas do Sants Bot:*\n\n${lista}`, { mentions: CONFIG.subdonos });
        return;
      }

      // !setprefix — muda o prefixo do bot (dono e subdonas).
      if (comando === 'setprefix') {
        if (!souDonoOuSub) {
          await responder('👑 Só o dono (ou subdona) pode mudar o prefixo do bot.');
          return;
        }
        const novo = (args[0] || '').trim();
        if (!novo || novo.length > 3) {
          await responder(`👑 Use: ${PREFIXO}setprefix <símbolo>\nExemplo: ${PREFIXO}setprefix .  (depois os comandos viram .menu, .ping...)`);
          return;
        }
        CONFIG.prefixo = novo;
        PREFIXO = novo;
        salvarConfig();
        await responder(`👑 Prefixo mudado para "${novo}"! Agora os comandos são ${novo}menu, ${novo}ping...`);
        return;
      }

      // !bc / !transmitir — transmite uma mensagem para todos os grupos
      // do bot (dono e subdonas).
      if (comando === 'bc' || comando === 'transmitir') {
        if (!souDonoOuSub) {
          await responder('👑 Só o dono (ou subdona) pode transmitir mensagem.');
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

      // !reiniciar / !restart — reinicia o bot (dono e subdonas).
      // O processo sai; no Termux, rode npm start de novo para ligar.
      if (comando === 'reiniciar' || comando === 'restart') {
        if (!souDonoOuSub) {
          await responder('👑 Só o dono (ou subdona) pode reiniciar o bot.');
          return;
        }
        await responder('🔄 Reiniciando o Sants Bot... Rode npm start de novo no Termux para ligar.');
        setTimeout(() => process.exit(0), 1000);
        return;
      }

      // Comando desconhecido com o prefixo — ajuda rápida, sem gastar IA.
      await responder(`❓ Esse comando eu não conheço, mortal! Digite ${PREFIXO}menu para ver os comandos. Se quer conversar comigo, chama meu nome ou usa ${PREFIXO}ia <pergunta>. 👻`);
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
