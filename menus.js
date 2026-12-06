// Menus do Sants Bot — textos e dados das brincadeiras.
// Estilo organizado igual ao TedBot (índice de submenus), mas na
// temática do Sants Bot. Funções puras, para facilitar os testes.

// ---------------------------------------------------------------------------
// Cabeçalho dos menus (data, hora e dono, como no menu do TedBot).
// ---------------------------------------------------------------------------
function cabecalhoMenu(titulo, dono) {
  const agora = new Date();
  const data = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(agora);
  const hora = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(agora);
  const donoTxt = dono ? `@${String(dono).split('@')[0]}` : 'não definido';
  return [
    '┏╾═╼❋╾═╼⟡╾═╼❋╾═╼┓',
    '┣┄┄┅┄┅┄┅┄┅┄┅┄┄┫',
    `┃ ⟡ ${titulo} ⟡`,
    `┃ 𖦹 ${data}`,
    `┃ 𖦹 ${hora}`,
    `┃ 𖦹 Dono: ${donoTxt}`,
    '┣┄┄┅┄┅┄┅┄┅┄┅┄┄┫',
  ];
}

// Troca o prefixo dos comandos no texto do menu (!menu → .menu).
// Só troca o "!" que vem antes de uma letra ou "<" (nome de comando),
// então "BANIDO!" e as piadas não são afetadas.
export function comPrefixo(texto, prefixo) {
  if (!prefixo || prefixo === '!') return texto;
  return texto.replace(/!(?=[a-zA-Zà-úÀ-Ú<])/g, prefixo);
}

function rodapeMenu() {
  return ['┣┄┅┄┅┄┅┄┅┄┅┄┄┫', '┗╾═╼❋╾═╼⟡╾═╼❋╾═╼┛'];
}

function secaoMenu(titulo, linhas) {
  return [`┃ ❖ ${titulo} ❖`, '┣┄┄┄┄┄┄┄┄┄┄┄┄┄┄┫', ...linhas, '┣┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┫'];
}

// ---------------------------------------------------------------------------
// Menu principal — índice dos submenus + sistema.
// ---------------------------------------------------------------------------
export function textoMenu(dono, prefixo = '!') {
  return comPrefixo([
    ...cabecalhoMenu('𝐒𝐀𝐍𝐓𝐒 𝐁𝐎𝐓', dono),
    ...secaoMenu('𝐏𝐑𝐈𝐍𝐂𝐈𝐏𝐀𝐋', [
      '┃ ⌁ !menuadm',
      '┃   ↳ Comandos de admin do grupo',
      '┃',
      '┃ ⌁ !brincadeiras',
      '┃   ↳ Jogos, rankings e medidores',
      '┃',
      '┃ ⌁ !menudono',
      '┃   ↳ Comandos do dono do bot',
      '┃',
      '┃ ⌁ !menualuguel',
      '┃   ↳ Aluguel da Sants por dias',
      '┃',
      '┃ ⌁ !menudownload',
      '┃   ↳ Baixar TikTok, Instagram e YouTube',
      '┃',
      '┃ ⌁ !menurpg',
      '┃   ↳ Economia, level, loja e casamento',
      '┃',
      '┃ ⌁ !menuutilidades',
      '┃   ↳ TTS, traduzir, clima, QR, logos e edição',
    ]),
    ...secaoMenu('𝐒𝐈𝐒𝐓𝐄𝐌𝐀', [
      '┃ ⌁ !ping',
      '┃   ↳ Responde pong + tempo online',
      '┃',
      '┃ ⌁ !ia <pergunta>',
      '┃   ↳ Conversa com a Sants (ou chama o nome dela)',
      '┃',
      '┃ ⌁ !aluguel',
      '┃   ↳ Status do aluguel deste grupo',
      '┃',
      '┃ ⌁ !figurinha',
      '┃   ↳ Responda uma imagem ou vídeo (até 10s)',
      '┃',
      '┃ ⌁ !figsom',
      '┃   ↳ Responda um vídeo (até 10s) para virar fig com som',
      '┃',
      '┃ ⌁ !play <música>',
      '┃   ↳ Baixa o áudio do YouTube',
      '┃',
      '┃ ⌁ !menu',
      '┃   ↳ Mostra este menu',
    ]),
    ...rodapeMenu(),
  ].join('\n'), prefixo);
}

// ---------------------------------------------------------------------------
// Menu de admin.
// ---------------------------------------------------------------------------
export function textoMenuAdm(dono, prefixo = '!') {
  return comPrefixo([
    ...cabecalhoMenu('𝐌𝐄𝐍𝐔 𝐀𝐃𝐌𝐈𝐍', dono),
    ...secaoMenu('𝐂𝐎𝐍𝐅𝐈𝐆𝐔𝐑𝐀ÇÕ𝐄𝐒 𝐆𝐄𝐑𝐀𝐈𝐒', [
      '┃ ⌁ !views on/off',
      '┃   ↳ Anti view-once: revela foto/vídeo de visualização única',
      '┃',
      '┃ ⌁ !welcome on/off',
      '┃   ↳ Boas-vindas quando alguém entra no grupo',
      '┃',
      '┃ ⌁ !despedida on/off',
      '┃   ↳ Despedida quando alguém sai do grupo',
      '┃',
      '┃ ⌁ !cooldown <segundos>',
      '┃   ↳ Intervalo entre comandos por pessoa (0 = sem limite)',
      '┃',
      '┃ ⌁ !ia on/off',
      '┃   ↳ Liga/desliga a conversa com IA neste grupo',
      '┃',
      '┃ ⌁ !d',
      '┃   ↳ Mostra as proteções ativas neste grupo',
    ]),
    ...secaoMenu('𝐏𝐑𝐎𝐓𝐄ÇÃ𝐎 𝐄 𝐒𝐄𝐆𝐔𝐑𝐀𝐍Ç𝐀', [
      '┃ ⌁ !antilink on/off',
      '┃   ↳ Apaga mensagem com link',
      '┃',
      '┃ ⌁ !antipay on/off',
      '┃   ↳ Bane quem mandar mensagem de pagamento (Pix)',
      '┃',
      '┃ ⌁ !antifantasma on/off',
      '┃   ↳ Bane quem mandar mensagem invisível',
      '┃',
      '┃ ⌁ !xingamentos on/off',
      '┃   ↳ Apaga mensagem com palavrão',
      '┃',
      '┃ ⌁ !antidelete on/off',
      '┃   ↳ Mostra mensagem apagada no grupo',
      '┃',
      '┃ ⌁ !antispam on/off',
      '┃   ↳ Segura flood de mensagens',
      '┃',
      '┃ ⌁ !antitrava on/off',
      '┃   ↳ Apaga texto gigante/trava',
      '┃',
      '┃ ⌁ !antiroubo on/off',
      '┃   ↳ Só dono/subdona mexe nos admins do grupo',
      '┃',
      '┃ ⌁ !blacklist @user',
      '┃   ↳ Adiciona membro à blacklist (mensagens apagadas)',
      '┃ ⌁ !unblacklist @user',
      '┃   ↳ Remove da blacklist',
    ]),
    ...secaoMenu('𝐆𝐄𝐑𝐄𝐍𝐂𝐈𝐀𝐌𝐄𝐍𝐓𝐎', [
      '┃ ⌁ !ban @user',
      '┃   ↳ Banir membro do grupo (+ fig de banido)',
      '┃ ⌁ !kick / !banir / !remover @user',
      '┃   ↳ Mesma coisa que o !ban',
      '┃',
      '┃ ⌁ Responda com a fig BANIDO!',
      '┃   ↳ Bane quem você marcou com a figurinha',
      '┃',
      '┃ ⌁ !promover @user',
      '┃   ↳ Conceder administração (também !seradm)',
      '┃ ⌁ !rebaixar @user',
      '┃   ↳ Remover administração (também !sermembro)',
      '┃',
      '┃ ⌁ !mute @user',
      '┃   ↳ Silencia o membro (mensagens apagadas)',
      '┃ ⌁ !unmute @user',
      '┃   ↳ Remove o silenciamento',
      '┃',
      '┃ ⌁ !adverter @user',
      '┃   ↳ Advertir (3 advertências = ban)',
      '┃',
      '┃ ⌁ !marcar @user',
      '┃   ↳ Marcar um membro específico',
      '┃ ⌁ !todos / !tagall / !totag',
      '┃   ↳ Mencionar todos os membros',
      '┃',
      '┃ ⌁ !grupo f/a',
      '┃   ↳ Fechar/Abrir grupo',
      '┃ ⌁ !fechargp / !abrirgp',
      '┃   ↳ Mesma coisa que o !grupo',
      '┃ ⌁ !tempo-pg fechar HH:MM',
      '┃   ↳ Programa fechar o grupo no horário',
      '┃ ⌁ !tempo-pg abrir HH:MM',
      '┃   ↳ Programa abrir o grupo no horário',
      '┃ ⌁ !tempo-pg off',
      '┃   ↳ Cancela a programação',
      '┃',
      '┃ ⌁ !linkgp',
      '┃   ↳ Gerar link do grupo',
      '┃',
      '┃ ⌁ !inativos [n]',
      '┃   ↳ Lista quem tem menos de n mensagens (padrão: 5)',
      '┃ ⌁ !inativos',
      '┃   ↳ Lista quem nunca falou no grupo',
      '┃',
      '┃ ⌁ !regras',
      '┃   ↳ Exibir regras do grupo',
      '┃',
      '┃ ⌁ !addsticker',
      '┃   ↳ Salvar a figurinha respondida',
      '┃',
      '┃ ⌁ !autofigu on/off',
      '┃   ↳ Converte imagem enviada em figurinha sozinho',
    ]),
    ...secaoMenu('𝐀𝐔𝐓𝐎𝐌𝐀ÇÃ𝐎', [
      '┃ ⌁ !autoresposta add gatilho | resposta',
      '┃   ↳ Resposta automática do grupo (admins)',
      '┃ ⌁ !autoresposta lista',
      '┃   ↳ Lista as respostas automáticas',
      '┃ ⌁ !autoresposta del gatilho',
      '┃   ↳ Remove uma resposta automática',
      '┃',
      '┃ ⌁ !setwelcome <texto>',
      '┃   ↳ Boas-vindas personalizada (use @user)',
      '┃ ⌁ !setdespedida <texto>',
      '┃   ↳ Despedida personalizada (use @user)',
      '┃',
      '┃ ⌁ !enquete pergunta | opção 1 | opção 2',
      '┃   ↳ Cria enquete no grupo',
      '┃ ⌁ !lembrete <minutos> <texto>',
      '┃   ↳ Lembrete nesta conversa',
    ]),
    ...rodapeMenu(),
  ].join('\n'), prefixo);
}

// ---------------------------------------------------------------------------
// Menu do dono.
// ---------------------------------------------------------------------------
export function textoMenuDono(dono, prefixo = '!') {
  return comPrefixo([
    ...cabecalhoMenu('𝐌𝐄𝐍𝐔 𝐃𝐎 𝐃𝐎𝐍𝐎', dono),
    ...secaoMenu('𝐃𝐎𝐍𝐎 𝐄 𝐒𝐔𝐁𝐃𝐎𝐍𝐀𝐒', [
      '┃ ⌁ !dono',
      '┃   ↳ Mostra o dono e as subdonas',
      '┃',
      '┃ ⌁ !setdono @pessoa',
      '┃   ↳ Muda o dono (só o dono)',
      '┃',
      '┃ ⌁ !adddono / !deldono @pessoa',
      '┃   ↳ Registra/remove outro número seu como dono (só o dono)',
      '┃',
      '┃ ⌁ !addsubdono / !delsubdono @pessoa',
      '┃   ↳ Gerencia subdonas (só o dono)',
      '┃',
      '┃ ⌁ !subdonos',
      '┃   ↳ Lista as subdonas',
    ]),
    ...secaoMenu('𝐂𝐎𝐍𝐅𝐈𝐆𝐔𝐑𝐀ÇÕ𝐄𝐒', [
      '┃ ⌁ !setprefix <símbolo>',
      '┃   ↳ Muda o prefixo (dono e subdonas)',
      '┃',
      '┃ ⌁ !setfigban',
      '┃   ↳ Troca a figurinha de banir (dono e subdonas)',
      '┃',
      '┃ ⌁ !setgif <ação>',
      '┃   ↳ Responda um GIF/vídeo para trocar o GIF da ação',
      '┃ ⌁ !delgif <ação> / !listagifs',
      '┃   ↳ Remove ou lista GIFs personalizados',
      '┃',
      '┃ ⌁ !delfigban',
      '┃   ↳ Remove a fig personalizada e volta a original',
    ]),
    ...secaoMenu('𝐀𝐋𝐔𝐆𝐔𝐄𝐋', [
      '┃ ⌁ !menualuguel',
      '┃   ↳ Menu completo do aluguel por dias',
    ]),
    ...secaoMenu('𝐆𝐑𝐔𝐏𝐎𝐒', [
      '┃ ⌁ !botoff / !boton',
      '┃   ↳ Ela para de responder tudo até ligar',
      '┃',
      '┃ ⌁ !visualizar on/off',
      '┃   ↳ Marca mensagens e status como vistos',
      '┃',
      '┃ ⌁ !modopv on/off',
      '┃   ↳ No PV, só responde dono e subdona',
      '┃',
      '┃ ⌁ !limpar [quantidade]',
      '┃   ↳ Apaga as últimas mensagens do grupo',
      '┃',
      '┃ ⌁ !soadm on/off',
      '┃   ↳ No grupo, só admins usam o bot',
      '┃',
      '┃ ⌁ !mododono on/off',
      '┃   ↳ No grupo, só o dono usa os comandos',
      '┃',
      '┃ ⌁ !bangp',
      '┃   ↳ Bane as pessoas do grupo de usar o bot (só o dono usa)',
      '┃ ⌁ !unbangp',
      '┃   ↳ Desbane as pessoas do grupo (de dentro dele mesmo)',
      '┃ ⌁ !listabangp',
      '┃   ↳ Lista os grupos banidos',
    ]),
    ...secaoMenu('𝐒𝐈𝐒𝐓𝐄𝐌𝐀', [
      '┃ ⌁ !bc <mensagem>',
      '┃   ↳ Transmite para todos os grupos (dono e subdonas)',
      '┃',
      '┃ ⌁ !backup',
      '┃   ↳ Backup das configurações do bot (só o dono)',
      '┃',
      '┃ ⌁ !reiniciar / !restart',
      '┃   ↳ Reinicialização do bot (dono e subdonas)',
    ]),
    ...rodapeMenu(),
  ].join('\n'), prefixo);
}

// ---------------------------------------------------------------------------
// Menu de aluguel — a Sants alugada por dias para outros grupos.
// ---------------------------------------------------------------------------
export function textoMenuAluguel(dono, prefixo = '!', listaAlugueis = null) {
  return comPrefixo([
    ...cabecalhoMenu('𝐌𝐄𝐍𝐔 𝐀𝐋𝐔𝐆𝐔𝐄𝐋', dono),
    ...(listaAlugueis
      ? secaoMenu('𝐆𝐑𝐔𝐏𝐎𝐒 𝐀𝐋𝐔𝐆𝐀𝐃𝐎𝐒', listaAlugueis.split('\n').map((linha) => `┃ ${linha}`))
      : []),
    ...secaoMenu('𝐂𝐎𝐌𝐎 𝐅𝐔𝐍𝐂𝐈𝐎𝐍𝐀', [
      '┃ 👻 A Sants funciona no grupo',
      '┃ enquanto o aluguel estiver ativo.',
      '┃',
      '┃ ⏳ Ela avisa 3 dias antes de vencer',
      '┃ e também quando vence.',
      '┃',
      '┃ 👑 Para ativar ou renovar,',
      '┃ fale com o dono: !dono',
    ]),
    ...secaoMenu('𝐂𝐎𝐌𝐀𝐍𝐃𝐎𝐒', [
      '┃ ⌁ !aluguel',
      '┃   ↳ Status, tempo restante e vencimento',
      '┃',
      '┃ ⌁ !alugar <dias>',
      '┃   ↳ Ativa o aluguel deste grupo (só o dono)',
      '┃',
      '┃ ⌁ !renovar <dias>',
      '┃   ↳ Soma dias ao tempo restante (só o dono)',
      '┃',
      '┃ ⌁ !cancelaraluguel',
      '┃   ↳ Cancela o aluguel do grupo (só o dono)',
      '┃',
      '┃ ⌁ !grupolivre',
      '┃   ↳ Grupo vitalício, sem vencimento (só o dono)',
      '┃',
      '┃ ⌁ !listaaluguel',
      '┃   ↳ Lista todos os aluguéis (só o dono)',
      '┃',
      '┃ ⌁ !aluguelmodo on/off',
      '┃   ↳ Liga/desliga a exigência de aluguel (só o dono)',
    ]),
    ...rodapeMenu(),
  ].join('\n'), prefixo);
}

// ---------------------------------------------------------------------------
// Menu de downloads — TikTok, Instagram e YouTube via yt-dlp.
// ---------------------------------------------------------------------------
export function textoMenuDownload(dono, prefixo = '!') {
  return comPrefixo([
    ...cabecalhoMenu('𝐌𝐄𝐍𝐔 𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃', dono),
    ...secaoMenu('𝐕Í𝐃𝐄𝐎', [
      '┃ ⌁ !tiktok <link>',
      '┃   ↳ Baixa vídeo do TikTok',
      '┃',
      '┃ ⌁ !insta <link>',
      '┃   ↳ Baixa reel/vídeo do Instagram',
      '┃',
      '┃ ⌁ !yt <link>',
      '┃   ↳ Baixa vídeo do YouTube (até 720p)',
      '┃',
      '┃ ⌁ !download <link>',
      '┃   ↳ Baixa de qualquer um dos três',
    ]),
    ...secaoMenu('𝐀́𝐔𝐃𝐈𝐎', [
      '┃ ⌁ !play <música ou link>',
      '┃   ↳ Baixa o áudio do YouTube',
      '┃ ⌁ play <música>',
      '┃   ↳ Mesmo comando, sem prefixo',
    ]),
    ...secaoMenu('𝐑𝐄𝐆𝐑𝐀𝐒', [
      '┃ ⏱️ Vídeo de até 10 minutos',
      '┃ 📦 Até 45 MB para caber no WhatsApp',
      '┃ 🔓 Só link público',
      '┃ 📸 Instagram privado pode pedir login',
    ]),
    ...rodapeMenu(),
  ].join('\n'), prefixo);
}

// ---------------------------------------------------------------------------
// Menu RPG / economia.
// ---------------------------------------------------------------------------
export function textoMenuRpg(dono, prefixo = '!') {
  return comPrefixo([
    ...cabecalhoMenu('𝐌𝐄𝐍𝐔 𝐑𝐏𝐆', dono),
    ...secaoMenu('𝐄𝐂𝐎𝐍𝐎𝐌𝐈𝐀', [
      '┃ ⌁ !carteira / !saldo',
      '┃   ↳ Moedas, banco, level e XP',
      '┃ ⌁ !daily',
      '┃   ↳ Recompensa diária',
      '┃ ⌁ !trabalhar',
      '┃   ↳ Ganhar moedas trabalhando',
      '┃ ⌁ !depositar <valor>',
      '┃   ↳ Guardar moedas no banco',
      '┃ ⌁ !sacar <valor>',
      '┃   ↳ Tirar moedas do banco',
      '┃ ⌁ !transferir @pessoa <valor>',
      '┃   ↳ Enviar moedas',
      '┃ ⌁ !roubar @pessoa',
      '┃   ↳ Tentar roubar moedas',
      '┃ ⌁ !antiroubo',
      '┃   ↳ Proteção contra roubo por 24h (200 moedas)',
      '┃ ⌁ !rankricos',
      '┃   ↳ Top 10 mais ricos',
    ]),
    ...secaoMenu('𝐋𝐎𝐉𝐀 𝐄 𝐈𝐓𝐄𝐍𝐒', [
      '┃ ⌁ !loja',
      '┃   ↳ Itens para comprar',
      '┃ ⌁ !comprar <item>',
      '┃   ↳ Comprar item da loja',
      '┃ ⌁ !inventario',
      '┃   ↳ Seus itens',
      '┃ ⌁ !usar <item>',
      '┃   ↳ Usar um item',
    ]),
    ...secaoMenu('𝐉𝐎𝐆𝐎𝐒 𝐄 𝐒𝐎𝐂𝐈𝐀𝐋', [
      '┃ ⌁ !slots <aposta>',
      '┃   ↳ Caça-níquel com moedas',
      '┃ ⌁ !verdade / !desafio',
      '┃   ↳ Verdade ou desafio',
      '┃ ⌁ !velha @pessoa',
      '┃   ↳ Jogo da velha (jogue com !jogada <1-9>)',
      '┃ ⌁ !forca',
      '┃   ↳ Jogo da forca (chute com !chute <a>)',
      '┃ ⌁ !confess',
      '┃   ↳ Confissão anônima (no privado)',
      '┃ ⌁ !namorar @pessoa',
      '┃   ↳ Pedir em namoro',
      '┃ ⌁ !aceitarnamoro / !recusarnamoro',
      '┃   ↳ Responder pedido de namoro',
      '┃ ⌁ !relacionamento [@pessoa]',
      '┃   ↳ Status e tempo juntos',
      '┃ ⌁ !casar @pessoa',
      '┃   ↳ Pedir em casamento (precisa namorar)',
      '┃ ⌁ !aceitarcasamento / !divorcio',
      '┃   ↳ Aceitar pedido ou divorciar',
      '┃ ⌁ !terminar',
      '┃   ↳ Terminar o namoro',
      '┃ ⌁ !presentear <moedas>',
      '┃   ↳ Dar moedas para seu par',
    ]),
    ...rodapeMenu(),
  ].join('\n'), prefixo);
}

// ---------------------------------------------------------------------------
// Menu de utilidades, logos e edição.
// ---------------------------------------------------------------------------
export function textoMenuUtilidades(dono, prefixo = '!') {
  return comPrefixo([
    ...cabecalhoMenu('𝐌𝐄𝐍𝐔 𝐔𝐓𝐈𝐋𝐈𝐃𝐀𝐃𝐄𝐒', dono),
    ...secaoMenu('𝐔𝐓𝐈𝐋𝐈𝐃𝐀𝐃𝐄𝐒', [
      '┃ ⌁ !tts <texto>',
      '┃   ↳ A Sants fala o texto em áudio',
      '┃ ⌁ !ouvir',
      '┃   ↳ Responda um áudio para transcrever',
      '┃ ⌁ !traduzir <idioma> <texto>',
      '┃   ↳ Traduz do português (ex.: en, es)',
      '┃ ⌁ !clima <cidade>',
      '┃   ↳ Tempo na cidade',
      '┃ ⌁ !qr <texto ou link>',
      '┃   ↳ Gera QR Code',
      '┃ ⌁ !ocr',
      '┃   ↳ Responda uma imagem para ler o texto',
      '┃ ⌁ !calculadora <conta>',
      '┃   ↳ Ex.: !calculadora 12*8+5',
      '┃ ⌁ !letra <artista> - <música>',
      '┃   ↳ Letra da música',
      '┃ ⌁ !futebol <time>',
      '┃   ↳ Time, liga e próximo jogo',
      '┃ ⌁ !anime <nome> / !serie <nome>',
      '┃   ↳ Busca anime ou série',
      '┃ ⌁ !buscar <termo>',
      '┃   ↳ Busca rápida na web',
      '┃ ⌁ !print <link>',
      '┃   ↳ Print de um site',
    ]),
    ...secaoMenu('𝐋𝐎𝐆𝐎𝐒 𝐄 𝐄𝐃𝐈ÇÃ𝐎', [
      '┃ ⌁ !logo <texto> [1-4]',
      '┃   ↳ Cria logo com seu nome',
      '┃ ⌁ !toimg / !togif',
      '┃   ↳ Figurinha vira imagem ou GIF',
      '┃   ↳ Responda uma figurinha para virar imagem',
      '┃ ⌁ !mp3',
      '┃   ↳ Responda um vídeo/áudio para virar mp3',
      '┃ ⌁ !efeitoimagem <pb|sepia|blur|inverter|espelho>',
      '┃   ↳ Responda uma imagem',
      '┃ ⌁ !efeitoaudio <grave|agudo|robo|eco>',
      '┃   ↳ Responda um áudio',
      '┃ ⌁ !meme <texto de cima> | <texto de baixo>',
      '┃   ↳ Responda uma imagem para virar meme',
      '┃ ⌁ !comprimir',
      '┃   ↳ Responda imagem/vídeo para comprimir',
    ]),
    ...rodapeMenu(),
  ].join('\n'), prefixo);
}

// ---------------------------------------------------------------------------
// Quadro do dono (!dono): mais bonito e imponente — o dono e as subdonas
// em destaque, com o quadro no mesmo estilo dos menus.
// ---------------------------------------------------------------------------
export function textoDono(dono, subdonas, extras = [], prefixo = '!') {
  const donoTxt = dono ? `@${String(dono).split('@')[0]}` : 'ninguém ainda';
  const subsTxt = (subdonas || []).length
    ? subdonas.map((s) => `@${String(s).split('@')[0]}`).join(', ')
    : 'nenhuma';
  const extrasTxt = (extras || []).length
    ? extras.map((e) => `@${String(e).split('@')[0]}`).join(', ')
    : null;
  return comPrefixo([
    '┏╾═╼❋╾═╼⟡╾═╼❋╾═╼┓',
    '┃ 👑 𝐃𝐎𝐍𝐎 𝐃𝐎 𝐒𝐀𝐍𝐓𝐒 𝐁𝐎𝐓 👑',
    '┣┄┄┅┄┅┄┅┄┅┄┅┄┄┫',
    `┃ 👑 Dono: ${donoTxt}`,
    ...(extrasTxt ? [`┃ 📱 Outros números do dono: ${extrasTxt}`] : []),
    `┃ 🤝 Subdonas: ${subsTxt}`,
    '┣┄┄┅┄┅┄┅┄┅┄┅┄┄┫',
    '┃ ✨ A Sants pertence ao dono.',
    '┃    Só ele manda aqui.',
    '┃',
    '┃ Trocar o dono:',
    '┃ !setdono @pessoa',
    '┗╾═╼❋╾═╼⟡╾═╼❋╾═╼┛',
  ].join('\n'), prefixo);
}

// ---------------------------------------------------------------------------
// Saudação e despedida do dono/subdona quando entram ou saem de um grupo.
// O bot reconhece o dono: ninguém bane o mestre.
// ---------------------------------------------------------------------------
export function textoChegadaDona(jid) {
  return `👑 Meu mestre @${String(jid).split('@')[0]} chegou ao grupo! 👻\nO dono da Sants entrou — todo mundo respeita o mestre!`;
}
export function textoSaidaDona(jid) {
  return `👑 Meu mestre @${String(jid).split('@')[0]} saiu do grupo... 😢\nA Sants vai sentir sua falta. Volte logo, mestre!`;
}
export function textoChegadaSubdona(jid) {
  return `🤝 A subdona @${String(jid).split('@')[0]} chegou ao grupo! 👻\nSeja bem-vinda!`;
}
export function textoSaidaSubdona(jid) {
  return `🤝 A subdona @${String(jid).split('@')[0]} saiu do grupo... até mais! 👻`;
}

// Boas-vindas temática da Sants (!welcome): quadro no estilo dos menus.
export function textoBemVindo(jids, prefixo = '!') {
  const lista = Array.isArray(jids) ? jids : [jids];
  const nomes = lista.map((j) => `@${String(j).split('@')[0]}`).join(' ');
  return [
    '┏╾═╼❋╾═╼⟡╾═╼❋╾═╼┓',
    '┃ 👻 𝐁𝐄𝐌-𝐕𝐈𝐍𝐃𝐎(𝐀) 𝐀𝐎 𝐆𝐑𝐔𝐏𝐎 👻',
    '┃',
    `┃ ✨ ${nomes} chegou!`,
    '┃ 🌸 A Sants te dá as boas-vindas!',
    `┃ 📜 Digite ${prefixo}menu para ver os comandos`,
    '┗╾═╼❋╾═╼⟡╾═╼❋╾═╼┛',
  ].join('\n');
}

// Despedida temática da Sants (!despedida): quadro no estilo dos menus.
export function textoDespedida(jid) {
  return [
    '┏╾═╼❋╾═╼⟡╾═╼❋╾═╼┓',
    '┃ 👻 𝐀𝐓É 𝐌𝐀𝐈𝐒! 👻',
    '┃',
    `┃ 💨 @${String(jid).split('@')[0]} saiu do grupo...`,
    '┃ 🌙 A Sants deseja boa sorte por aí!',
    '┗╾═╼❋╾═╼⟡╾═╼❋╾═╼┛',
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Menu de brincadeiras.
// ---------------------------------------------------------------------------
export function textoMenuBrincadeiras(dono, prefixo = '!') {
  const medidoresPorCategoria = [
    ['𝐀𝐏𝐀𝐑Ê𝐍𝐂𝐈𝐀', ['gay', 'gostoso', 'feio', 'lindo', 'charmoso', 'playboy', 'forte', 'fraco', 'bombado', 'magrelo', 'fortao']],
    ['𝐈𝐍𝐓𝐄𝐋𝐈𝐆Ê𝐍𝐂𝐈𝐀', ['inteligente', 'burro', 'nerd', 'otaku', 'malandro', 'esperto', 'bobo', 'otario', 'psicopata', 'visionario', 'criativo', 'estudioso', 'pratico', 'realista', 'sonhador']],
    ['𝐀𝐌𝐎𝐑', ['fiel', 'infiel', 'corno', 'gado', 'pegador', 'talarico', 'romantico', 'carinhoso', 'ciumento']],
    ['𝐇𝐔𝐌𝐎𝐑', ['engracado', 'comedia', 'zueiro', 'zueira', 'brincalhao', 'brabo', 'chorao', 'chato', 'fofoqueiro', 'bebado']],
    ['𝐏𝐎𝐃𝐄𝐑', ['rei', 'chefe', 'presidente', 'patrao', 'billionario', 'poderoso', 'vencedor', 'lider', 'mito', 'padrao', 'rico', 'pobre', 'popular', 'senhor']],
    ['𝐏𝐄𝐑𝐒𝐎𝐍𝐀𝐋𝐈𝐃𝐀𝐃𝐄', ['calmo', 'nervoso', 'simpatico', 'misterioso', 'corajoso', 'covarde', 'desumilde', 'humilde', 'macho', 'otimista', 'pessimista', 'confiante', 'inseguro', 'maduro', 'infantil', 'serio', 'independente', 'solitario', 'extrovertido', 'introvertido']],
    ['𝐄𝐒𝐓𝐈𝐋𝐎 𝐃𝐄 𝐕𝐈𝐃𝐀', ['trabalhador', 'preguicoso', 'dorminhoco', 'comilao', 'atleta', 'sedentario', 'saudavel', 'doente', 'economico', 'gastador', 'organizado', 'bagunceiro', 'responsavel', 'irresponsavel', 'programador', 'gamer']],
    ['𝐈𝐃𝐄𝐎𝐋𝐎𝐆𝐈𝐀', ['bolsonarista', 'petista', 'comunista', 'lulista', 'religioso', 'ateu', 'supersticioso', 'cetico']],
    ['𝐂𝐎𝐌𝐏𝐎𝐑𝐓𝐀𝐌𝐄𝐍𝐓𝐎 𝐃𝐔𝐕𝐈𝐃𝐎𝐒𝐎', ['nazista', 'ladrao', 'safado', 'puta', 'machista', 'homofobico', 'racista', 'pirocudo', 'pirokudo', 'vesgo', 'sortudo', 'azarado', 'traidor', 'bandido', 'cachorro', 'vagabundo', 'pilantra']],
  ];
  const partes = [
    ...cabecalhoMenu('𝐌𝐄𝐍𝐔 𝐃𝐄 𝐁𝐑𝐈𝐍𝐂𝐀𝐃𝐄𝐈𝐑𝐀𝐒', dono),
    ...secaoMenu('𝐓𝐎𝐏 𝟓 - 𝐑𝐀𝐍𝐊𝐈𝐍𝐆𝐒', [
      '┃ ⌁ !rankgay — Top 5 Gays',
      '┃ ⌁ !rankcorno — Top 5 Cornos',
      '┃ ⌁ !rankbelo — Top 5 Bonitos',
      '┃ ⌁ !ranknerd — Top 5 Nerds',
      '┃ ⌁ !rankgostosa — Top 5 Gostosas',
      '┃ ⌁ !rankotario — Top 5 Otários',
      '┃ ⌁ !rankfeio — Top 5 Feios',
      '┃ ⌁ !rankrico — Top 5 Milionários',
      '┃',
      '┃ ⌁ !jokenpo <pedra|papel|tesoura>',
      '┃   ↳ Pedra, Papel e Tesoura',
      '┃ ⌁ !rankjkp',
      '┃   ↳ Ranking do Jokenpô',
      '┃',
      '┃ ⌁ !roleta',
      '┃   ↳ Sorteia um membro do grupo',
      '┃',
      '┃ ⌁ !moeda',
      '┃   ↳ Cara ou coroa',
    ]),
    ...secaoMenu('𝐀ÇÕ𝐄𝐒 𝐂𝐎𝐌 𝐌𝐄𝐌𝐁𝐑𝐎𝐒', [
      '┃ Use: !<ação> @membro — ex.: !tapa @fulano',
      '┃ As ações mandam um GIF de anime junto 🎞️',
      '┃',
      '┃ ⌁ !tapa !tomate !carinho !aplaudir !cafune',
      '┃ ⌁ !chutar !acenar !dancar !morder !atirar',
      '┃ ⌁ !beliscar !abracar !matar !comer !beijo',
      '┃ ⌁ !foda !foda2 !foda3 !esfregar !soco',
      '┃ ⌁ !piscada',
      '┃ ⌁ !cutucar !rasteira',
      '┃ ⌁ !puxarorelha !ovo !voadora',
    ]),
    ...secaoMenu('𝐉𝐎𝐆𝐎𝐒 𝐄 𝐃𝐈𝐕𝐄𝐑𝐒Ã𝐎', [
      '┃ ⌁ !dado [lados] — rola um dado',
      '┃ ⌁ !quiz — pergunta de anime (!quiz <a|b|c|d>)',
      '┃ ⌁ !piada — conta uma piada',
      '┃ ⌁ !ship @a @b — calcula o ship do casal',
    ]),
    ...secaoMenu('𝐖𝐀𝐈𝐅𝐔', [
      '┃ ⌁ !roll / !waifu — sorteia uma waifu',
      '┃ ⌁ !claim — reivindica a waifu do último roll',
      '┃ ⌁ !perfil — mostra suas waifus',
      '┃ ⌁ !waifus / !lista — lista todas as waifus do bot',
      '┃ ⌁ !ranking / !top — quem tem mais waifus',
      '┃   ↳ Cooldown do roll: 30s por pessoa',
    ]),
    ...secaoMenu('𝐌Ú𝐒𝐈𝐂𝐀', [
      '┃ ⌁ !play / play <música ou link>',
      '┃   ↳ Baixa o áudio do YouTube',
      '┃   ↳ Precisa de yt-dlp instalado',
    ]),
  ];
  for (const [categoria, comandos] of medidoresPorCategoria) {
    partes.push(...secaoMenu(`𝐌𝐄𝐃𝐈𝐃𝐎𝐑𝐄𝐒 - ${categoria}`, [
      '┃ Use: !<medidor> [@pessoa] — ex.: !gay @fulano',
      '┃',
      ...comandos.map((c) => `┃ ⌁ !${c} — Medidor ${MEDIDORES[c]}`),
    ]));
  }
  partes.push(...rodapeMenu());
  return comPrefixo(partes.join('\n'), prefixo);
}

// ---------------------------------------------------------------------------
// Brincadeiras: dados (comando → rótulo do medidor / verbo da ação).
// ---------------------------------------------------------------------------

// Medidores: comando → rótulo (o handler monta "Medidor <rótulo>: @x — N%").
export const MEDIDORES = {
  // Aparência
  gay: 'gay', gostoso: 'de gostosura', feio: 'de feiura', lindo: 'de beleza',
  charmoso: 'de charme', playboy: 'de ostentação', forte: 'de força',
  fraco: 'de fraqueza', bombado: 'de hipertrofia', magrelo: 'de leveza',
  fortao: 'de monstro',
  // Inteligência
  inteligente: 'de inteligência', burro: 'de burrice', nerd: 'intelectual',
  otaku: 'weeb', malandro: 'de malandragem', esperto: 'de esperteza',
  bobo: 'de bobeira', otario: 'de inocência', psicopata: 'sombrio',
  visionario: 'de visão de futuro', criativo: 'de imaginação',
  estudioso: 'acadêmico', pratico: 'de pragmatismo', realista: 'de objetividade',
  sonhador: 'de visão poética',
  // Amor
  fiel: 'de lealdade', infiel: 'de traição', corno: 'de chifre',
  gado: 'de gadice', pegador: 'de magnetismo', talarico: 'de talaricagem',
  romantico: 'romântico', carinhoso: 'de carinho', ciumento: 'de ciúme',
  // Humor
  engracado: 'de humor', comedia: 'de comédia', zueiro: 'de zoeira',
  zueira: 'de zoeira pesada', brincalhao: 'de zoeira', brabo: 'de brabeza',
  chorao: 'de sensibilidade', chato: 'de chatice', fofoqueiro: 'de fofoca',
  bebado: 'alcoólico',
  // Poder
  rei: 'de realeza', chefe: 'de autoridade', presidente: 'de presidência',
  patrao: 'patronal', billionario: 'bilionário', poderoso: 'de poder',
  vencedor: 'de mentalidade', lider: 'de liderança', mito: 'lendário',
  padrao: 'de padrão', rico: 'de riqueza', pobre: 'de pobreza',
  popular: 'de carisma', senhor: 'de sabedoria',
  // Personalidade
  calmo: 'de zen', nervoso: 'de ansiedade', simpatico: 'de simpatia',
  misterioso: 'de mistério', corajoso: 'de coragem', covarde: 'de covardia',
  desumilde: 'de ego', humilde: 'de humildade', macho: 'alfa',
  otimista: 'de otimismo', pessimista: 'de pessimismo', confiante: 'de confiança',
  inseguro: 'de hesitação', maduro: 'de maturidade', infantil: 'infantil',
  serio: 'de seriedade', independente: 'de liberdade', solitario: 'de solidão',
  extrovertido: 'social', introvertido: 'de paz interior',
  // Estilo de vida
  trabalhador: 'workaholic', preguicoso: 'de preguiça', dorminhoco: 'de sono',
  comilao: 'de apetite', atleta: 'atlético', sedentario: 'sedentário',
  saudavel: 'de saúde', doente: 'de imunidade', economico: 'de pão-durismo',
  gastador: 'de gastança', organizado: 'de organização', bagunceiro: 'de bagunça',
  responsavel: 'de compromisso', irresponsavel: 'de improviso',
  programador: 'de código', gamer: 'gamer',
  // Ideologia
  bolsonarista: 'bolsonarista', petista: 'petista', comunista: 'comunista',
  lulista: 'lulista', religioso: 'de fé', ateu: 'racionalista',
  supersticioso: 'de superstição', cetico: 'de ceticismo',
  // Comportamento duvidoso
  nazista: 'de ideologia podre', ladrao: 'de ladrão', safado: 'de safadeza', puta: 'de putaria',
  machista: 'de machismo', homofobico: 'homofóbico', racista: 'racista',
  pirocudo: 'de lenda', pirokudo: 'de lenda', vesgo: 'de visão panorâmica',
  sortudo: 'de sorte', azarado: 'de azar', traidor: 'de traição',
  bandido: 'de ficha suja', cachorro: 'de lealdade', vagabundo: 'de vida mansa',
  pilantra: 'de pilantragem',
};

// Ações com membros: comando → verbo (o handler monta "@a <verbo> @b").
export const ACOES = {
  tapa: 'deu um tapa em', tomate: 'jogou um tomate em',
  carinho: 'deu um carinho em', aplaudir: 'aplaudiu',
  cafune: 'fez um cafuné em', chutar: 'deu um chute em',
  acenar: 'acenou para', dancar: 'dançou com', morder: 'deu uma mordida em',
  atirar: 'deu um tiro em', beliscar: 'deu um beliscão em',
  abracar: 'deu um abraço em', matar: 'matou', comer: 'comeu',
  beijo: 'deu um beijo em', foda: 'fez sexo com', foda2: 'fez sexo de novo com', foda3: 'fez sexo mais uma vez com',
  esfregar: 'esfregou o corpo, sem tirar a roupa, em', soco: 'deu um soco em',
  piscada: 'deu uma piscada para', cutucar: 'deu uma cutucada em',
  rasteira: 'deu uma rasteira em', puxarorelha: 'puxou a orelha de',
  ovo: 'jogou um ovo em', voadora: 'deu uma voadora em',
};

// Rankings Top 5: comando → rótulo.
export const RANKS = {
  rankgay: 'Gays', rankcorno: 'Cornos', rankbelo: 'Bonitos',
  ranknerd: 'Nerds', rankgostosa: 'Gostosas', rankotario: 'Otários',
  rankfeio: 'Feios', rankrico: 'Milionários',
};

// ---------------------------------------------------------------------------
// Piadas, ship e detecção (funções puras).
// ---------------------------------------------------------------------------
export const PIADAS = [
  'Por que o livro de matemática estava triste? Porque tinha muitos problemas.',
  'O que o zero disse para o oito? Belo cinto!',
  'Por que a galinha atravessou a rua? Para chegar do outro lado. Sim, só isso.',
  'Qual é o cúmulo da paciência? Esperar a água ferver... olhando para a panela.',
  'O que um bit disse para o outro? Nos encontramos no barramento!',
  'Por que o programador confunde Halloween com Natal? Porque OCT 31 == DEC 25.',
  'Qual é o animal mais antigo? A zebra, porque é em preto e branco.',
  'O que a fechadura disse para a chave? Você me completa.',
  'Por que o celular foi ao terapeuta? Porque tinha muitos problemas de conexão.',
  'O que o pato disse para a pata? Vem quá!',
  'Qual é o cúmulo do azar? Ser atropelado pelo carro do Google Maps.',
  'Por que o esqueleto não brigou com ninguém? Porque não tinha estômago para isso.',
];

// Frase do ship conforme a porcentagem.
export function fraseShip(pct) {
  if (pct >= 81) return '💍 Casal perfeito! Já pode marcar o casamento.';
  if (pct >= 51) return '💕 Tem química! Vale tentar.';
  if (pct >= 21) return '🤔 Talvez role... ou talvez não.';
  return '💔 Não rola, mortal. Melhor nem tentar.';
}

// ---------------------------------------------------------------------------
// Detecção de links, pagamento, mensagem invisível e palavrões.
// ---------------------------------------------------------------------------
export const LINK_REGEX = /https?:\/\/|www\.|wa\.me\/|chat\.whatsapp\.com/i;

export const PAGAMENTO_REGEX =
  /chave\s+pix|copia\s+e\s+cola|qr\s*code.*pix|pix.*(pagamento|pagar|r\$)|pagamento\s+via\s+pix|pague.*pix|envie.*pix|pix\s*:\s*\S+@|chave\s+aleat[oó]ria/i;

export const PALAVROES = [
  'porra', 'caralho', 'merda', 'puta', 'fdp', 'vsf', 'krl', 'buceta',
  'pica', 'fodase', 'foda-se', 'arrombado', 'cuzao', 'cacete', 'bosta',
];

export function temPalavrao(texto) {
  if (!texto) return false;
  const t = texto.toLowerCase();
  return PALAVROES.some((p) => new RegExp(`\\b${p}\\b`, 'i').test(t));
}

// Caracteres invisíveis usados na "mensagem fantasma" (só preenchem a
// mensagem, sem nada visível): zero-width, BOM, etc. — só escapes
// explícitos aqui, nada de caractere invisível literal no arquivo.
const INVISIVEIS_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u180E\u00AD]/g;

export function ehMensagemFantasma(texto) {
  if (!texto || typeof texto !== 'string') return false;
  const visivel = texto.replace(INVISIVEIS_REGEX, '').trim();
  return texto.length > 0 && visivel === '';
}

// ---------------------------------------------------------------------------
// Assinatura da Sants: frase carinhosa que acompanha alguns comandos
// (música, figurinha, download...), do jeitinho que o mestre pediu.
// ---------------------------------------------------------------------------
export const FRASES_ASSINATURA = [
  '💜 Eu fui criada com muito carinho e esforço pelo meu mestre.',
  '👻 A Sants Bot nunca te deixa na mão — fui pensada para ajudar vocês.',
  '✨ Meu mestre me fez com carinho para cuidar deste grupo.',
  '🏮 Pode contar comigo: a Sants sempre aparece para ajudar.',
  '💜 Cada comando meu tem um pedacinho do esforço do meu mestre.',
  '👻 Fui criada para ajudar vocês — e faço isso com alegria!',
];

export function assinaturaSants(aleatorio = Math.random) {
  return FRASES_ASSINATURA[Math.floor(aleatorio() * FRASES_ASSINATURA.length)];
}
