const WORKER = 'https://demello-avaliacoes-google.ma-demello.workers.dev';
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const inteiro = new Intl.NumberFormat('pt-BR');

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
  if (dados?.disponivel !== true || !Array.isArray(dados.avaliacoes) ||
      !Number.isFinite(dados.nota) || !Number.isInteger(dados.total)) {
    destino.replaceChildren(criar('a', 'Ver as avaliações no Google', { href: perfil }));
    return;
  }

  const substantivo = dados.total === 1 ? 'avaliação' : 'avaliações';
  const resumo = criar('p', `${decimal.format(dados.nota)} ★ · ${inteiro.format(dados.total)} ${substantivo} no Google`,
    { class: 'avaliacoes-resumo' });
  const grade = criar('div', null, { class: 'avaliacoes-grade' });
  for (const item of dados.avaliacoes) {
    const card = criar('article', null, { class: 'avaliacao-card' });
    const cabecalho = criar('header', null, { class: 'avaliacao-autor' });
    const foto = urlHttps(item.autorFoto);
    if (foto) cabecalho.append(criar('img', null, {
      src: foto, width: '40', height: '40', alt: item.autor, loading: 'lazy', referrerpolicy: 'no-referrer',
    }));
    const autor = urlHttps(item.autorPerfil);
    cabecalho.append(autor ? criar('a', item.autor, { href: autor }) : criar('span', item.autor));
    const detalhes = criar('div', null, { class: 'avaliacao-detalhes' });
    const nota = Math.max(0, Math.min(5, Math.round(item.nota) || 0));
    detalhes.append(criar('span', '★'.repeat(nota) + '☆'.repeat(5 - nota),
      { class: 'avaliacao-estrelas', role: 'img', 'aria-label': `${nota} de 5 estrelas` }));
    detalhes.append(criar('span', item.quando));
    card.append(cabecalho, detalhes, criar('p', item.texto, { class: 'avaliacao-texto' }));
    const link = urlHttps(item.link);
    if (link) card.append(criar('a', 'Ver no Google', { href: link }));
    grade.append(card);
  }
  destino.replaceChildren(resumo, grade,
    criar('p', dados.ordem, { class: 'avaliacoes-ordem' }),
    criar('p', 'Google Maps', { class: 'avaliacoes-atribuicao', translate: 'no' }),
    criar('a', 'Ver todas as avaliações no Google', { href: perfil }));
}

const bloco = globalThis.document?.querySelector('#avaliacoes-google');
if (bloco && 'IntersectionObserver' in globalThis) {
  const destino = bloco.querySelector('[data-avaliacoes]');
  const perfilReserva = destino.querySelector('a').href;
  const observador = new IntersectionObserver(async (entradas) => {
    if (!entradas.some((entrada) => entrada.isIntersecting)) return;
    observador.disconnect();
    try {
      const resposta = await fetch(WORKER, { cache: 'no-store', credentials: 'omit' });
      if (resposta.ok) renderizarAvaliacoes(destino, await resposta.json(), perfilReserva);
    } catch {
      // O link estático já oferece acesso ao perfil se a consulta falhar.
    }
  }, { rootMargin: '300px' });
  observador.observe(bloco);
}
