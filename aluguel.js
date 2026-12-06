/**
 * Aluguel manual da Sants por grupo.
 *
 * O pagamento é feito fora do bot (Pix manual, por exemplo). O dono ativa
 * os dias com um comando e o grupo funciona até a data de vencimento.
 * Grupos do próprio dono podem ficar vitalícios/livres.
 */

export const DIA_MS = 24 * 60 * 60 * 1000;

export function normalizarAluguel(valor) {
  if (!valor || typeof valor !== 'object') return null;
  if (valor.vitalicio === true) {
    return { vitalicio: true, expiraEm: null, avisado3Dias: false, avisadoVencido: false };
  }
  const expiraEm = Number(valor.expiraEm);
  if (!Number.isFinite(expiraEm) || expiraEm <= 0) return null;
  return {
    vitalicio: false,
    expiraEm,
    avisado3Dias: valor.avisado3Dias === true,
    avisadoVencido: valor.avisadoVencido === true,
  };
}

export function statusAluguel(valor, agora = Date.now()) {
  const aluguel = normalizarAluguel(valor);
  if (!aluguel) return { estado: 'sem', aluguel: null, expiraEm: null, restanteMs: 0 };
  if (aluguel.vitalicio) {
    return { estado: 'vitalicio', aluguel, expiraEm: null, restanteMs: Infinity };
  }
  const restanteMs = aluguel.expiraEm - agora;
  return {
    estado: restanteMs > 0 ? 'ativo' : 'vencido',
    aluguel,
    expiraEm: aluguel.expiraEm,
    restanteMs: Math.max(0, restanteMs),
  };
}

export function aluguelAtivo(valor, agora = Date.now()) {
  const { estado } = statusAluguel(valor, agora);
  return estado === 'ativo' || estado === 'vitalicio';
}

/** Soma dias ao tempo que ainda resta; se já venceu, conta a partir de agora. */
export function adicionarDiasAluguel(valor, dias, agora = Date.now()) {
  const quantidade = Number(dias);
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 365) return null;
  const atual = statusAluguel(valor, agora);
  if (atual.estado === 'vitalicio') return atual.aluguel;
  const base = atual.estado === 'ativo' ? atual.expiraEm : agora;
  return {
    vitalicio: false,
    expiraEm: base + quantidade * DIA_MS,
    avisado3Dias: false,
    avisadoVencido: false,
  };
}

export function formatarRestanteAluguel(restanteMs) {
  if (!Number.isFinite(restanteMs)) return 'sem vencimento';
  if (restanteMs <= 0) return 'vencido';
  const minutos = Math.ceil(restanteMs / 60000);
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const min = minutos % 60;
  if (horas < 24) return min ? `${horas}h ${min}min` : `${horas}h`;
  const dias = Math.floor(horas / 24);
  const horasRestantes = horas % 24;
  const textoDias = dias === 1 ? '1 dia' : `${dias} dias`;
  return horasRestantes ? `${textoDias} e ${horasRestantes}h` : textoDias;
}

export function formatarDataAluguel(timestamp) {
  if (!timestamp) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function textoStatusAluguel(valor, { obrigatorio = false, prefixo = '!', agora = Date.now() } = {}) {
  const status = statusAluguel(valor, agora);
  if (!obrigatorio && status.estado === 'sem') {
    return '👻 O modo aluguel está desligado. Neste grupo eu funciono normalmente.';
  }
  if (status.estado === 'vitalicio') {
    return '👑 Este grupo é livre/vitalício. A Sants funciona aqui sem vencimento. 👻';
  }
  if (status.estado === 'ativo') {
    return `✅ Aluguel ativo neste grupo.\n⏳ Faltam ${formatarRestanteAluguel(status.restanteMs)}.\n📅 Vence em ${formatarDataAluguel(status.expiraEm)}.`;
  }
  if (status.estado === 'vencido') {
    return `⏰ O aluguel deste grupo venceu em ${formatarDataAluguel(status.expiraEm)}.\nPara renovar, fale com o dono. Veja quem é com ${prefixo}dono.`;
  }
  return `👻 Este grupo ainda não tem aluguel ativo.\nPara usar a Sants aqui, fale com o dono. Veja quem é com ${prefixo}dono.`;
}

/** Lista os grupos com aluguel, vencidos primeiro e vitalícios por último. */
export function listarAlugueis(grupos, agora = Date.now()) {
  const ordem = { vencido: 0, ativo: 1, vitalicio: 2 };
  return Object.entries(grupos || {})
    .map(([gid, cfg]) => ({ gid, ...statusAluguel(cfg?.aluguel, agora) }))
    .filter((item) => item.estado !== 'sem')
    .sort((a, b) =>
      ordem[a.estado] - ordem[b.estado] ||
      (a.expiraEm || Infinity) - (b.expiraEm || Infinity) ||
      a.gid.localeCompare(b.gid));
}

/** Texto da lista de grupos alugados, com nome e tempo que falta. */
export function textoListaAlugueis(itens, { obrigatorio = false } = {}) {
  const modo = `Modo aluguel: ${obrigatorio ? 'ligado' : 'desligado'}`;
  if (!itens?.length) return `👻 Nenhum grupo alugado ainda.\n${modo}`;
  const linhas = itens.map((item, indice) => {
    const nome = item.nome || item.gid;
    if (item.estado === 'vitalicio') {
      return `${indice + 1}. 👑 *${nome}*\n   ♾️ Vitalício, sem vencimento\n   🆔 ${item.gid}`;
    }
    if (item.estado === 'vencido') {
      return `${indice + 1}. ⏰ *${nome}*\n   ❌ Vencido em ${formatarDataAluguel(item.expiraEm)}\n   🆔 ${item.gid}`;
    }
    return `${indice + 1}. ✅ *${nome}*\n   ⏳ Faltam ${formatarRestanteAluguel(item.restanteMs)} — vence ${formatarDataAluguel(item.expiraEm)}\n   🆔 ${item.gid}`;
  });
  return `👻 *Grupos alugados (${itens.length}):*\n\n${linhas.join('\n\n')}\n\n${modo}`;
}

/**
 * Quem pode usar o bot no grupo. Dono/subdona sempre podem, para conseguir
 * ativar o aluguel de dentro de um grupo vencido. Sem aluguel, só ficam
 * liberados o status do aluguel e o contato do dono.
 */
export function podeUsarGrupo({ obrigatorio = false, aluguel = null, souDonoOuSub = false, comando = null, agora = Date.now() } = {}) {
  if (!obrigatorio || souDonoOuSub) return true;
  if (aluguelAtivo(aluguel, agora)) return true;
  return comando === 'aluguel' || comando === 'menualuguel' || comando === 'dono';
}
