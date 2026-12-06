/**
 * Downloads de vídeo (TikTok, Instagram e YouTube) via yt-dlp.
 * Só links públicos dessas plataformas são aceitos.
 */

const PLATAFORMAS = {
  tiktok: { nome: 'TikTok', emoji: '🎵', dominios: ['tiktok.com'] },
  instagram: { nome: 'Instagram', emoji: '📸', dominios: ['instagram.com'] },
  youtube: { nome: 'YouTube', emoji: '▶️', dominios: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'] },
};

export function extrairUrl(texto) {
  const achou = String(texto || '').match(/https?:\/\/[^\s<>"']+/i);
  return achou ? achou[0].replace(/[),.!?]+$/, '') : null;
}

export function detectarPlataforma(url) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
  for (const [chave, plataforma] of Object.entries(PLATAFORMAS)) {
    if (plataforma.dominios.some((d) => host === d || host.endsWith(`.${d}`))) return chave;
  }
  return null;
}

export function nomePlataforma(chave) {
  return PLATAFORMAS[chave]?.nome || 'vídeo';
}

export function emojiPlataforma(chave) {
  return PLATAFORMAS[chave]?.emoji || '⬇️';
}

/**
 * Valida o link para o comando usado.
 * !tiktok exige link do TikTok, !insta do Instagram, !yt do YouTube;
 * !download/!baixar aceita qualquer uma das três.
 */
export function validarLinkDownload(comando, texto) {
  const url = extrairUrl(texto);
  if (!url) return { ok: false, motivo: 'sem-link' };
  const plataforma = detectarPlataforma(url);
  if (!plataforma) return { ok: false, motivo: 'plataforma', url };
  const esperada = {
    tiktok: 'tiktok',
    insta: 'instagram',
    instagram: 'instagram',
    yt: 'youtube',
    youtube: 'youtube',
  }[comando];
  if (esperada && esperada !== plataforma) {
    return { ok: false, motivo: 'troca', url, plataforma, esperada };
  }
  return { ok: true, url, plataforma };
}
