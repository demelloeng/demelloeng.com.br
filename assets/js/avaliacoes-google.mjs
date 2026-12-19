import { avaliacoesPerfil } from './avaliacoes-google-perfil.mjs';

const WORKER = 'https://demello-avaliacoes-google.ma-demello.workers.dev';
// API Business Profile ao vivo; a foto estática do mesmo formato fica no HTML e no módulo acima.
const WORKER_PERFIL = 'https://demello-avaliacoes-perfil.ma-demello.workers.dev';
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const inteiro = new Intl.NumberFormat('pt-BR');

// Depoimento longo o bastante para passar do corte de 6 linhas da CSS: o botão "Ler tudo"
// já vem no HTML (bloco estático e carrossel), para o card não crescer depois de carregar.
export function textoLongo(texto) {
  return texto.length > 280 || texto.split('\n').length > 5;
}

function urlHttps(valor) {
  if (typeof valor !== 'string' || !valor.startsWith('https://')) return null;
  try {
    return new URL(valor).protocol === 'https:' ? valor : null;
  } catch {
    return null;
  }
}

export function renderizarAvaliacoes(destino, dados, perfilReserva) {
  const criar = (tag, texto, atributos = {}) => {
    const elemento = destino.ownerDocument.createElement(tag);
    if (typeof texto === 'string') elemento.textContent = texto;
    for (const [nome, valor] of Object.entries(atributos)) elemento.setAttribute(nome, valor);
    return elemento;
  };
  const perfil = urlHttps(dados?.perfil) ?? perfilReserva;
  const editorial = dados?.origem === 'editorial' || dados?.origem === 'perfil';
  if (dados?.disponivel !== true || !Array.isArray(dados.avaliacoes) ||
      !Number.isFinite(dados.nota) || !Number.isInteger(dados.total)) {
    destino.replaceChildren(criar('a', 'Ver as avaliações no Google', { href: perfil }));
    return;
  }

  const substantivo = dados.total === 1 ? 'avaliação' : 'avaliações';
  const total = `${inteiro.format(dados.total)} ${substantivo} no Google`;
  const resumo = criar('p', null, { class: 'avaliacoes-resumo' });
  if (editorial) {
    resumo.append(
      criar('span', `${decimal.format(dados.nota)} de 5`),
      criar('span', '★★★★★', { class: 'avaliacao-estrelas', 'aria-hidden': 'true' }),
      criar('span', total, { class: 'avaliacoes-total' }),
    );
  } else {
    resumo.textContent = `${decimal.format(dados.nota)} ★ · ${total}`;
  }
  const grade = criar('div', null, { class: 'avaliacoes-grade', id: 'avaliacoes-google-cartoes' });
  // Anterior/Próximo já no HTML: o espaço fica reservado e a faixa não desce quando o script liga.
  // Sem JavaScript a CSS os esconde; com JavaScript aparecem quando iniciarCarrossel marca data-pronto.
  const controles = editorial && dados.avaliacoes.length > 1
    ? criar('div', null, { class: 'avaliacoes-controles', role: 'group', 'aria-label': 'Navegação dos depoimentos' })
    : null;
  controles?.append(
    criar('button', null, {
      type: 'button', 'data-avaliacoes-rotacao': '', 'data-enabled': 'true',
      'aria-label': 'Pausar rotação', 'aria-controls': 'avaliacoes-google-cartoes',
    }),
    criar('button', 'Anterior', { type: 'button', 'data-avaliacoes-anterior': '', 'aria-controls': 'avaliacoes-google-cartoes' }),
    criar('button', 'Próximo', { type: 'button', 'data-avaliacoes-proximo': '', 'aria-controls': 'avaliacoes-google-cartoes' }),
  );
  for (const [indice, item] of dados.avaliacoes.entries()) {
    const card = criar('article', null, { class: 'avaliacao-card' });
    const cabecalho = criar('header', null, { class: 'avaliacao-autor' });
    const foto = urlHttps(item.autorFoto);
    if (editorial) {
      // Iniciais sempre; a foto do perfil do Google (quando o Worker a traz) cobre o círculo.
      // alt vazio: o nome está ao lado, e foto que não carrega some sem ícone quebrado, deixando as iniciais.
      const nomes = item.autor.trim().split(/\s+/u);
      const iniciais = (nomes.length === 1 ? nomes : [nomes[0], nomes.at(-1)])
        .map((nome) => Array.from(nome)[0]).join('').toLocaleUpperCase('pt-BR');
      const avatar = criar('span', null, { class: 'avaliacao-avatar', 'aria-hidden': 'true' });
      avatar.append(criar('span', iniciais));
      if (foto) avatar.append(criar('img', null, {
        src: foto, width: '40', height: '40', alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer',
      }));
      cabecalho.append(avatar);
    } else if (foto) {
      cabecalho.append(criar('img', null, {
        src: foto, width: '40', height: '40', alt: item.autor, loading: 'lazy', referrerpolicy: 'no-referrer',
      }));
    }
    const autor = urlHttps(item.autorPerfil);
    cabecalho.append(autor ? criar('a', item.autor, { href: autor }) : criar('span', item.autor));
    const detalhes = criar('div', null, { class: 'avaliacao-detalhes' });
    const nota = Math.max(0, Math.min(5, Math.round(item.nota) || 0));
    detalhes.append(criar('span', '★'.repeat(nota) + '☆'.repeat(5 - nota), {
      class: 'avaliacao-estrelas',
      ...(editorial ? { 'aria-hidden': 'true' } : { role: 'img', 'aria-label': `${nota} de 5 estrelas` }),
    }));
    if (editorial) detalhes.append(criar('span', `${nota} ${nota === 1 ? 'estrela' : 'estrelas'}`));
    if (item.quando) detalhes.append(criar('span', item.quando));
    const idTexto = `avaliacao-texto-${indice + 1}`;
    card.append(cabecalho, detalhes, criar('p', item.texto, { class: 'avaliacao-texto', ...(editorial ? { id: idTexto } : {}) }));
    if (editorial && textoLongo(item.texto)) {
      card.append(criar('button', 'Ler tudo', {
        type: 'button', class: 'avaliacao-mais', 'aria-controls': idTexto, 'aria-expanded': 'false',
      }));
    }
    const link = urlHttps(item.link) ?? (editorial ? perfil : null);
    if (link) card.append(criar('a', 'Ver no Google', { href: link }));
    grade.append(card);
  }
  destino.replaceChildren(resumo, ...(controles ? [controles] : []), grade,
    criar('p', dados.ordem, { class: 'avaliacoes-ordem' }),
    criar('p', 'Google Maps', { class: 'avaliacoes-atribuicao', translate: 'no' }),
    criar('a', 'Ver todas as avaliações no Google', { href: perfil }));
}

export async function carregarAvaliacoes(destino, perfilReserva, fonte, consultar = globalThis.fetch) {
  if (fonte === 'perfil') {
    let dados = avaliacoesPerfil;
    try {
      const resposta = await consultar(WORKER_PERFIL, { credentials: 'omit', signal: AbortSignal.timeout(4000) });
      const vivo = resposta.ok ? await resposta.json() : null;
      if (vivo?.disponivel === true && vivo.avaliacoes?.length) dados = vivo;
    } catch {
      // Sem resposta ao vivo: fica a foto estática, a mesma do HTML.
    }
    renderizarAvaliacoes(destino, dados, perfilReserva);
  }
  if (fonte === 'places') {
    try {
      const resposta = await consultar(WORKER, { cache: 'no-store', credentials: 'omit' });
      if (resposta.ok) renderizarAvaliacoes(destino, await resposta.json(), perfilReserva);
    } catch {
      // O link estático continua disponível quando a consulta falha.
    }
  }
}

// Depoimento longo: a CSS corta em 6 linhas e o botão "Ler tudo" já vem no HTML (textoLongo).
// Aqui ele ganha o clique. Se o texto coube inteiro na largura atual, o botão sai e o texto fica aberto;
// se um texto curto ainda assim passou do corte, o botão é criado.
export function ligarLeiaMais(faixa) {
  faixa.querySelectorAll('.avaliacao-texto').forEach((texto, i) => {
    let botao = texto.nextElementSibling?.classList.contains('avaliacao-mais') ? texto.nextElementSibling : null;
    if (texto.scrollHeight - texto.clientHeight <= 1) {
      texto.dataset.aberto = '';
      botao?.remove();
      return;
    }
    texto.id ||= `avaliacao-texto-${i + 1}`;
    if (!botao) {
      botao = faixa.ownerDocument.createElement('button');
      botao.type = 'button';
      botao.className = 'avaliacao-mais';
      texto.after(botao);
    }
    botao.setAttribute('aria-controls', texto.id);
    const marcar = (aberto) => {
      botao.textContent = aberto ? 'Recolher' : 'Ler tudo';
      botao.setAttribute('aria-expanded', String(aberto));
      if (aberto) texto.dataset.aberto = '';
      else delete texto.dataset.aberto;
    };
    botao.addEventListener('click', () => marcar(!('aberto' in texto.dataset)));
    marcar(false);
  });
}

function iniciarCarrossel(bloco, faixa) {
  const controles = bloco.querySelector('.avaliacoes-controles');
  if (!controles) return;
  const anterior = controles.querySelector('[data-avaliacoes-anterior]');
  const proximo = controles.querySelector('[data-avaliacoes-proximo]');
  const rotacao = controles.querySelector('[data-avaliacoes-rotacao]');
  const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
  let emVista = false;
  let ponteiroSobre = false;
  let rotacaoAtiva = !reduzido.matches;
  let temporizador;

  function navegar(direcao) {
    const limite = faixa.scrollWidth - faixa.clientWidth;
    const atual = faixa.scrollLeft;
    const posicoes = [...faixa.children].map((card) => Math.min(limite, card.offsetLeft));
    const alvo = direcao > 0
      ? posicoes.find((posicao) => posicao > atual + 2) ?? 0
      : posicoes.findLast((posicao) => posicao < atual - 2) ?? limite;
    faixa.scrollTo({ left: alvo });
  }

  function atualizarRotacao() {
    clearTimeout(temporizador);
    rotacao.hidden = reduzido.matches;
    const rotulo = rotacaoAtiva ? 'Pausar rotação' : 'Retomar rotação';
    rotacao.dataset.enabled = String(rotacaoAtiva);
    rotacao.setAttribute('aria-label', rotulo);
    rotacao.title = rotulo;
    if (!rotacaoAtiva || reduzido.matches || ponteiroSobre || !emVista || document.hidden) return;
    temporizador = setTimeout(() => {
      navegar(1);
      atualizarRotacao();
    }, 10000);
  }

  function pausar() {
    rotacaoAtiva = false;
    atualizarRotacao();
  }

  anterior.addEventListener('click', () => { pausar(); navegar(-1); });
  proximo.addEventListener('click', () => { pausar(); navegar(1); });
  rotacao.addEventListener('click', () => {
    rotacaoAtiva = !rotacaoAtiva;
    atualizarRotacao();
  });
  bloco.addEventListener('focusin', (evento) => {
    if (evento.target !== rotacao) pausar();
  });
  faixa.addEventListener('pointerdown', pausar);
  bloco.addEventListener('pointerenter', (evento) => {
    ponteiroSobre = evento.pointerType !== 'touch';
    atualizarRotacao();
  });
  bloco.addEventListener('pointerleave', () => {
    ponteiroSobre = false;
    atualizarRotacao();
  });
  reduzido.addEventListener('change', pausar);
  document.addEventListener('visibilitychange', atualizarRotacao);
  if ('IntersectionObserver' in globalThis) {
    new IntersectionObserver(([entrada]) => {
      emVista = entrada.isIntersecting;
      atualizarRotacao();
    }, { threshold: 0.2 }).observe(faixa);
  }
  controles.dataset.pronto = '';
  atualizarRotacao();
}

const bloco = globalThis.document?.querySelector('#avaliacoes-google');
if (bloco) {
  const destino = bloco.querySelector('[data-avaliacoes]');
  const perfilReserva = destino.querySelector('a').href;
  const fonte = bloco.dataset.avaliacoesFonte;
  const carregar = async () => {
    await carregarAvaliacoes(destino, perfilReserva, fonte);
    const faixa = destino.querySelector('.avaliacoes-grade');
    if (faixa) ligarLeiaMais(faixa);
    if (faixa?.children.length > 1) iniciarCarrossel(bloco, faixa);
  };
  if (fonte === 'perfil') {
    carregar();
  } else if (fonte === 'places' && 'IntersectionObserver' in globalThis) {
    const observador = new IntersectionObserver((entradas) => {
      if (!entradas.some((entrada) => entrada.isIntersecting)) return;
      observador.disconnect();
      carregar();
    }, { rootMargin: '300px' });
    observador.observe(bloco);
  }
}
