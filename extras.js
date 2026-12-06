/**
 * Pacote completo: RPG/economia, jogos sociais e utilidades.
 * Sem dependência nova e sem chave paga: APIs públicas gratuitas e
 * geração local (logo, calculadora, jogos).
 */
import fs from 'node:fs';

// ---------------------------------------------------------------------------
// RPG / economia
// ---------------------------------------------------------------------------
export const LOJA_RPG = {
  pocao: { nome: 'Poção de XP', preco: 150, descricao: '+100 XP ao usar' },
  amuleto: { nome: 'Amuleto da Sorte', preco: 400, descricao: 'sorte nos slots' },
  lanterna: { nome: 'Lanterna Fantasma', preco: 800, descricao: 'item raro da Sants' },
  coroa: { nome: 'Coroa do Grupo', preco: 2500, descricao: 'status de realeza' },
};

export function novoJogadorRpg() {
  return {
    moedas: 100, banco: 0, xp: 0, inventario: {},
    ultimoDaily: 0, ultimoTrabalho: 0, ultimoRoubo: 0,
    casadoCom: null, pedidoCasamentoDe: null,
    relacionamento: null, pedidoNamoroDe: null, antiRouboAte: 0,
  };
}

export function carregarRpg(caminho) {
  try {
    const dados = JSON.parse(fs.readFileSync(caminho, 'utf8'));
    return dados && typeof dados === 'object' ? dados : {};
  } catch {
    return {};
  }
}

export function salvarRpg(caminho, dados) {
  try {
    const temporario = `${caminho}.tmp`;
    fs.writeFileSync(temporario, JSON.stringify(dados, null, 2));
    fs.renameSync(temporario, caminho);
    return true;
  } catch {
    return false;
  }
}

export function jogadorRpg(dados, jid) {
  if (!dados[jid] || typeof dados[jid] !== 'object') dados[jid] = novoJogadorRpg();
  const j = dados[jid];
  for (const [chave, valor] of Object.entries(novoJogadorRpg())) {
    if (j[chave] === undefined) j[chave] = valor;
  }
  if (!j.inventario || typeof j.inventario !== 'object') j.inventario = {};
  return j;
}

export function nivelRpg(xp) {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
}

export function xpParaProximoNivel(xp) {
  const nivel = nivelRpg(xp);
  return nivel * nivel * 100 - xp;
}

export function formatarMoedas(valor) {
  return `${Math.floor(valor).toLocaleString('pt-BR')} moedas`;
}

export function textoCarteira(jogador, jid) {
  const nivel = nivelRpg(jogador.xp);
  return [
    `👻 *Perfil RPG* @${String(jid).split('@')[0]}`,
    `⭐ Level ${nivel} — ${jogador.xp} XP (faltam ${xpParaProximoNivel(jogador.xp)} para o próximo)`,
    `🪙 Carteira: ${formatarMoedas(jogador.moedas)}`,
    `🏦 Banco: ${formatarMoedas(jogador.banco)}`,
    jogador.relacionamento
      ? `${jogador.relacionamento.tipo === 'casamento' ? '💍 Casado(a)' : '💘 Namorando'} com @${String(jogador.relacionamento.parceiro).split('@')[0]}`
      : '💍 Solteiro(a)',
  ].join('\n');
}

export function girarSlots(aposta, aleatorio = Math.random) {
  const simbolos = ['👻', '🏮', '⭐', '🍒', '💎', '7️⃣'];
  const rolos = [0, 1, 2].map(() => simbolos[Math.floor(aleatorio() * simbolos.length)]);
  let premio = 0;
  if (rolos[0] === rolos[1] && rolos[1] === rolos[2]) premio = aposta * (rolos[0] === '7️⃣' ? 10 : 5);
  else if (rolos[0] === rolos[1] || rolos[1] === rolos[2] || rolos[0] === rolos[2]) premio = aposta * 2;
  return { rolos, premio };
}

// ---------------------------------------------------------------------------
// Jogos sociais
// ---------------------------------------------------------------------------
export const VERDADES = [
  'Qual foi a maior vergonha que você já passou no grupo?',
  'Quem você stalkearia se ninguém descobrisse?',
  'Qual mentira você conta com mais frequência?',
  'Qual foi seu pior date?',
  'Que música vergonhosa você ouve escondido?',
  'Quem do grupo você bloquearia primeiro?',
  'Qual segredo seu ninguém aqui sabe?',
  'Você já fingiu estar ocupado para fugir de alguém?',
];
export const DESAFIOS = [
  'Manda um áudio cantando o refrão da sua música favorita.',
  'Troca sua foto de perfil por uma engraçada por 10 minutos.',
  'Manda a última foto da sua galeria (se puder).',
  'Fala com sotaque diferente nos próximos 3 áudios.',
  'Marca alguém e faz um elogio sincero.',
  'Manda uma figurinha que te represente hoje.',
  'Escreve seu nome de trás para frente sem errar.',
  'Conta uma piada ruim no grupo.',
];

export function tabuleiroVelha(casas) {
  const s = casas.map((c, i) => c || String(i + 1));
  return `${s[0]} | ${s[1]} | ${s[2]}\n--+---+--\n${s[3]} | ${s[4]} | ${s[5]}\n--+---+--\n${s[6]} | ${s[7]} | ${s[8]}`;
}

export function vencedorVelha(casas) {
  const linhas = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a,b,c] of linhas) {
    if (casas[a] && casas[a] === casas[b] && casas[b] === casas[c]) return casas[a];
  }
  return casas.every(Boolean) ? 'empate' : null;
}

export const PALAVRAS_FORCA = ['fantasma','lanterna','whatsapp','figurinha','aluguel','misterio','aventura','chocolate','biblioteca','universo'];
export function textoForca(jogo) {
  const letras = jogo.palavra.split('').map((l) => (jogo.acertos.includes(l) ? l.toUpperCase() : '_')).join(' ');
  return `🎯 *Forca*\n${letras}\n❌ Erros: ${jogo.erros}/6 ${jogo.erradas.length ? `(${jogo.erradas.join(', ')})` : ''}`;
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
export function calcularExpressao(texto) {
  const expr = String(texto || '').replace(/,/g, '.').replace(/x/gi, '*');
  if (!/^[0-9+\-*/().\s%]+$/.test(expr) || !/[0-9]/.test(expr)) return null;
  try {
    // Expressão validada: só números e operadores básicos.
    const valor = Function(`"use strict"; return (${expr})`)();
    return Number.isFinite(valor) ? Math.round(valor * 1e10) / 1e10 : null;
  } catch {
    return null;
  }
}

async function buscarJson(url, opcoes = {}) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000), ...opcoes });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function traduzirTexto(texto, idioma = 'en') {
  const dados = await buscarJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=pt|${encodeURIComponent(idioma)}`);
  return dados?.responseData?.translatedText || null;
}

export async function climaCidade(cidade) {
  const res = await fetch(`https://wttr.in/${encodeURIComponent(cidade)}?format=%l:+%C+%t+(sensação+%f)+umidade+%h+vento+%w&lang=pt`, {
    signal: AbortSignal.timeout(15000),
    headers: { 'User-Agent': 'curl' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.text()).trim();
}

export async function letraMusica(artista, musica) {
  const dados = await buscarJson(`https://api.lyrics.ovh/v1/${encodeURIComponent(artista)}/${encodeURIComponent(musica)}`);
  return dados?.lyrics?.trim() || null;
}

export async function buscarAnime(nome) {
  const dados = await buscarJson(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(nome)}&limit=1`);
  const a = dados?.data?.[0];
  if (!a) return null;
  return {
    titulo: a.title,
    nota: a.score,
    episodios: a.episodes,
    sinopse: a.synopsis?.slice(0, 500),
    imagem: a.images?.jpg?.large_image_url || a.images?.jpg?.image_url,
    url: a.url,
  };
}

export async function buscarSerie(nome) {
  const dados = await buscarJson(`https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(nome)}`);
  if (!dados?.name) return null;
  return {
    titulo: dados.name,
    nota: dados.rating?.average,
    generos: (dados.genres || []).join(', '),
    sinopse: String(dados.summary || '').replace(/<[^>]+>/g, '').slice(0, 500),
    imagem: dados.image?.original || dados.image?.medium,
    url: dados.url,
  };
}

export async function buscarFutebol(time) {
  const dados = await buscarJson(`https://www.thesportsdb.com/api/v1/json/3/searchteams.php?t=${encodeURIComponent(time)}`);
  const t = dados?.teams?.[0];
  if (!t) return null;
  let proximo = null;
  try {
    const eventos = await buscarJson(`https://www.thesportsdb.com/api/v1/json/3/eventsnext.php?id=${t.idTeam}`);
    const e = eventos?.events?.[0];
    if (e) proximo = `${e.strEvent} — ${e.dateEvent} ${e.strTime || ''}`.trim();
  } catch {}
  return { nome: t.strTeam, liga: t.strLeague, estadio: t.strStadium, proximo, imagem: t.strBadge };
}

export async function buscarWeb(termo) {
  const dados = await buscarJson(`https://api.duckduckgo.com/?q=${encodeURIComponent(termo)}&format=json&no_html=1&skip_disambig=1`);
  const texto = dados?.AbstractText || dados?.Answer || dados?.RelatedTopics?.find((t) => t.Text)?.Text;
  return texto ? String(texto).slice(0, 800) : null;
}

export async function baixarImagemUrl(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export function escaparXml(texto) {
  return String(texto).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function svgLogo(texto, estilo = 1) {
  const nome = escaparXml(String(texto || 'SANTS').slice(0, 24).toUpperCase());
  const temas = [
    ['#12001f', '#ff2e88', '#00e5ff'],
    ['#001a12', '#00ff9d', '#ffe600'],
    ['#1a0000', '#ff6b00', '#ffd166'],
    ['#000814', '#4361ee', '#4cc9f0'],
  ];
  const [fundo, cor1, cor2] = temas[(estilo - 1) % temas.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${cor1}"/><stop offset="1" stop-color="${cor2}"/>
  </linearGradient></defs>
  <rect width="1280" height="720" fill="${fundo}"/>
  <circle cx="640" cy="330" r="230" fill="none" stroke="url(#g)" stroke-width="10" opacity="0.7"/>
  <text x="640" y="365" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-size="96" font-weight="900" fill="url(#g)" stroke="#ffffff" stroke-width="2">${nome}</text>
  <text x="640" y="445" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" letter-spacing="8" fill="#ffffff">SANTS BOT</text>
</svg>`;
}
