import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { carregarAvaliacoes, renderizarAvaliacoes } from '../../assets/js/avaliacoes-google.mjs';
import { avaliacoesPerfil } from '../../assets/js/avaliacoes-google-perfil.mjs';
import { PLACE, blocoEsperado, gerar, jsonLdEsperado } from '../../scripts/gerar-avaliacoes-estaticas.mjs';

class Elemento {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.attributes = {};
    this.textContent = '';
  }

  setAttribute(nome, valor) { this.attributes[nome] = valor; }
  append(...filhos) { this.children.push(...filhos); }
  replaceChildren(...filhos) { this.children = filhos; }
  set innerHTML(_) { assert.fail('O HTML remoto não pode ser interpretado'); }
}

function renderizar(dados) {
  const destino = new Elemento('div');
  destino.ownerDocument = { createElement: (tag) => new Elemento(tag) };
  renderizarAvaliacoes(destino, dados, 'https://example.com/reserva');
  return destino;
}

function elementos(elemento, tag) {
  return [...(elemento.tagName === tag ? [elemento] : []),
    ...elemento.children.flatMap((filho) => elementos(filho, tag))];
}

const perfil = 'https://example.com/empresa';
const avaliacao = {
  autor: 'Pessoa', autorFoto: 'https://example.com/foto', autorPerfil: 'https://example.com/autor',
  nota: 4, quando: 'na última semana', texto: 'Primeira linha\nSegunda linha.', link: 'https://example.com/avaliacao',
};
const dados = { disponivel: true, nota: 4.8, total: 7, perfil, ordem: 'Ordem original.', avaliacoes: [avaliacao, avaliacao, avaliacao] };

test('renderiza três avaliações completas e vinculadas, resumo e atribuição', () => {
  const resultado = renderizar(dados);
  assert.equal(elementos(resultado, 'article').length, 3);
  assert.deepEqual(elementos(resultado, 'p').map((p) => p.textContent),
    ['4,8 ★ · 7 avaliações no Google', ...Array(3).fill(avaliacao.texto), dados.ordem, 'Google Maps']);
  assert.deepEqual(elementos(resultado, 'img')[0].attributes, {
    src: avaliacao.autorFoto, width: '40', height: '40', alt: avaliacao.autor,
    loading: 'lazy', referrerpolicy: 'no-referrer',
  });
  assert.equal(elementos(resultado, 'a')[0].attributes.href, avaliacao.autorPerfil);
  assert.equal(elementos(resultado, 'a')[1].attributes.href, avaliacao.link);
  assert.equal(elementos(resultado, 'a').at(-1).attributes.href, perfil);
  assert.equal(elementos(resultado, 'p').at(-1).attributes.translate, 'no');
});

test('usa somente o link de reserva quando as avaliações não estão disponíveis', () => {
  const resultado = renderizar({ disponivel: false, perfil });
  assert.equal(resultado.children.length, 1);
  assert.equal(resultado.children[0].textContent, 'Ver as avaliações no Google');
  assert.equal(resultado.children[0].attributes.href, perfil);
});

test('preserva script como texto literal e descarta URLs sem HTTPS', () => {
  const texto = '<script>globalThis.avaliacaoExecutada = true</script>';
  const resultado = renderizar({ ...dados, perfil: 'javascript:alert(1)', avaliacoes: [{
    ...avaliacao, texto, autorPerfil: 'http://example.com', autorFoto: 'data:image/png,abc', link: '//example.com',
  }] });
  assert.equal(elementos(resultado, 'script').length, 0);
  assert.equal(elementos(resultado, 'img').length, 0);
  assert.equal(elementos(resultado, 'a').length, 1);
  assert.equal(elementos(resultado, 'a')[0].attributes.href, 'https://example.com/reserva');
  assert.ok(elementos(resultado, 'p').some((p) => p.textContent === texto));
});


// --- Fonte "perfil": API Business Profile ao vivo pelo Worker, com a foto estática de reserva ---

const WORKER_PERFIL = 'https://demello-avaliacoes-perfil.ma-demello.workers.dev';
const nomes = (destino) => elementos(destino, 'article').map((card) => elementos(card, 'header')[0].children[1].textContent);

function destinoVazio() {
  const destino = new Elemento('div');
  destino.ownerDocument = { createElement: (tag) => new Elemento(tag) };
  return destino;
}

test('fonte perfil: desenha o que o Worker devolve ao vivo', async () => {
  const destino = destinoVazio();
  const vivo = { ...avaliacoesPerfil, total: 12, avaliacoes: [{ autor: 'Pessoa Nova', nota: 5, texto: 'Ótimo.', data: '2026-12-19' }] };
  let chamada;
  await carregarAvaliacoes(destino, PLACE, 'perfil', async (url, opcoes) => {
    chamada = { url, opcoes };
    return { ok: true, json: async () => vivo };
  });
  assert.equal(chamada.url, WORKER_PERFIL);
  assert.equal(chamada.opcoes.credentials, 'omit');
  assert.ok(chamada.opcoes.signal, 'a consulta tem prazo (AbortSignal.timeout)');
  assert.deepEqual(nomes(destino), ['Pessoa Nova']);
  assert.equal(elementos(destino, 'p')[0].children[2].textContent, '12 avaliações no Google');
});

for (const [caso, consultar] of [
  ['Worker fora do ar', async () => { throw new Error('rede'); }],
  ['Worker com erro HTTP', async () => ({ ok: false })],
  ['Worker sem avaliações', async () => ({ ok: true, json: async () => ({ disponivel: false }) })],
]) {
  test(`fonte perfil: ${caso} mantém a foto estática`, async () => {
    const destino = destinoVazio();
    await carregarAvaliacoes(destino, PLACE, 'perfil', consultar);
    assert.deepEqual(nomes(destino), avaliacoesPerfil.avaliacoes.map((a) => a.autor));
    assert.equal(elementos(destino, 'a').at(-1).attributes.href, PLACE);
  });
}

test('a fonte Places continua disponível quando selecionada explicitamente', async () => {
  const destino = new Elemento('div');
  destino.ownerDocument = { createElement: (tag) => new Elemento(tag) };
  let pedidos = 0;
  await carregarAvaliacoes(destino, perfil, 'places', async (url, opcoes) => {
    pedidos += 1;
    assert.equal(url, 'https://demello-avaliacoes-google.ma-demello.workers.dev');
    assert.deepEqual(opcoes, { cache: 'no-store', credentials: 'omit' });
    return { ok: true, json: async () => dados };
  });
  assert.equal(pedidos, 1);
  assert.equal(elementos(destino, 'article').length, 3);
});

test('fonte perfil: iniciais sempre; a foto do Worker cobre o círculo com alt vazio', () => {
  const foto = `${WORKER_PERFIL}/foto/pessoa-nova`;
  const resultado = renderizar({
    ...avaliacoesPerfil,
    avaliacoes: [{ autor: 'Pessoa Nova', autorFoto: foto, nota: 5, texto: 'Ótimo.', data: '2026-12-19' },
      { autor: 'Ana', nota: 5, texto: 'Bom.', data: '2026-12-19' },
      { autor: 'Rui', autorFoto: 'http://inseguro.example/foto', nota: 5, texto: 'Bom.', data: '2026-12-19' }],
  });
  const avatares = elementos(resultado, 'span').filter((e) => e.attributes.class === 'avaliacao-avatar');
  assert.deepEqual(avatares.map((a) => a.children[0].textContent), ['PN', 'A', 'R']);
  assert.deepEqual(avatares.map((a) => a.attributes['aria-hidden']), ['true', 'true', 'true']);
  assert.deepEqual(elementos(avatares[0], 'img')[0].attributes, {
    src: foto, width: '40', height: '40', alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer',
  });
  assert.equal(elementos(avatares[1], 'img').length, 0, 'sem foto: só as iniciais');
  assert.equal(elementos(avatares[2], 'img').length, 0, 'foto sem HTTPS é descartada');
});

test('fonte perfil: controles e "Ler tudo" já no HTML, com o texto inteiro', () => {
  const longo = 'Linha longa. '.repeat(30).trim();
  const resultado = renderizar({
    ...avaliacoesPerfil,
    avaliacoes: [{ autor: 'A B', nota: 5, texto: longo, data: '2026-12-19' }, { autor: 'C D', nota: 5, texto: 'Curto.', data: '2026-12-19' }],
  });
  const [, controles, grade] = resultado.children;
  assert.equal(controles.attributes.class, 'avaliacoes-controles');
  assert.equal(controles.attributes['aria-label'], 'Navegação dos depoimentos');
  assert.deepEqual(controles.children.map((b) => b.textContent), ['', 'Anterior', 'Próximo']);
  assert.equal(grade.attributes.id, 'avaliacoes-google-cartoes');
  const botoes = elementos(resultado, 'button').filter((b) => b.attributes.class === 'avaliacao-mais');
  assert.equal(botoes.length, 1, 'só o depoimento longo ganha "Ler tudo"');
  assert.deepEqual(botoes[0].attributes, { type: 'button', class: 'avaliacao-mais', 'aria-controls': 'avaliacao-texto-1', 'aria-expanded': 'false' });
  const texto = elementos(resultado, 'p').find((e) => e.attributes.id === 'avaliacao-texto-1');
  assert.equal(texto.textContent, longo, 'o texto segue inteiro no HTML');
  // um depoimento só: nada para navegar
  const um = renderizar({ ...avaliacoesPerfil, avaliacoes: [{ autor: 'A B', nota: 5, texto: 'x', data: '2026-12-19' }] });
  assert.equal(elementos(um, 'div').filter((e) => e.attributes.class === 'avaliacoes-controles').length, 0);
});

// --- Leitura sem JavaScript (achado da Lupita/Muse, 17/12/2026; fonte API Business Profile desde 18/12) ---

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

function blocoEstatico() {
  const secao = html.match(/<div id="avaliacoes-google"[\s\S]*?<\/div><\/div><\/section>/)[0];
  const bloco = secao.match(/<div data-avaliacoes>\n([\s\S]*?)\n<\/div>\n<\/div><\/div><\/section>/);
  assert.ok(bloco, 'bloco [data-avaliacoes] presente no HTML servido');
  return { secao, interno: bloco[1] };
}

test('a foto estática é do Perfil, completa e só com campos públicos', () => {
  assert.equal(avaliacoesPerfil.origem, 'perfil');
  assert.ok(Number.isInteger(avaliacoesPerfil.total) && avaliacoesPerfil.total >= avaliacoesPerfil.avaliacoes.length);
  assert.ok(avaliacoesPerfil.nota >= 1 && avaliacoesPerfil.nota <= 5);
  assert.ok(avaliacoesPerfil.avaliacoes.length > 0);
  for (const item of avaliacoesPerfil.avaliacoes) {
    assert.deepEqual(Object.keys(item).sort(), ['autor', 'data', 'nota', 'texto']);
    assert.match(item.data, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(item.autor.trim() && item.texto.trim());
    assert.doesNotMatch(item.texto, /\((Translated by Google|Original)\)/, 'só o texto original, sem a tradução automática');
  }
});

test('sem JavaScript, o HTML servido já traz nota, total, nomes e textos da foto', () => {
  const { secao, interno } = blocoEstatico();
  const texto = interno.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const nota = avaliacoesPerfil.nota.toFixed(1).replace('.', ',');
  assert.ok(texto.includes(`${nota} de 5`), `nota ${nota}`);
  assert.ok(texto.includes(`${avaliacoesPerfil.total} avaliações no Google`), 'total');
  for (const item of avaliacoesPerfil.avaliacoes) {
    assert.ok(texto.includes(item.autor), `nome ${item.autor}`);
    assert.ok(texto.includes(item.texto.replace(/\s+/g, ' ')), `texto de ${item.autor}`);
  }
  assert.equal((interno.match(/<article /g) || []).length, avaliacoesPerfil.avaliacoes.length);
  assert.ok(texto.includes(avaliacoesPerfil.ordem));
  assert.doesNotMatch(secao, /<noscript/, 'sem <noscript>: a CSS esconderia o bloco sem JavaScript');
  assert.match(secao, /data-avaliacoes-fonte="perfil"/, 'fonte perfil (API Business Profile); nunca a Places, que não pode ser guardada');
});

test('o bloco estático e o JSON-LD são os que o gerador produz da foto, e o primeiro link é o perfil (place_id)', () => {
  assert.equal(gerar(html), html, 'index.html fora de sincronia: rode node scripts/gerar-avaliacoes-estaticas.mjs');
  const { interno } = blocoEstatico();
  assert.equal(interno, blocoEsperado());
  assert.equal(interno.match(/<a href="([^"]+)"/)[1], PLACE, 'o script lê o perfil de reserva do primeiro <a> do bloco');
  assert.ok(interno.endsWith(`<a href="${PLACE}">Ver todas as avaliações no Google</a>`));
});

test('JSON-LD: um único ProfessionalService com aggregateRating e uma review por avaliação com texto', () => {
  const blocos = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  assert.equal(blocos.length, 1);
  const servicos = blocos[0]['@graph'].filter((no) => no['@type'] === 'ProfessionalService');
  assert.equal(servicos.length, 1);
  const [org] = servicos;
  const esperado = jsonLdEsperado();
  assert.deepEqual(org.aggregateRating, esperado.aggregateRating);
  assert.equal(org.aggregateRating.reviewCount, avaliacoesPerfil.total);
  assert.equal(org.review.length, avaliacoesPerfil.avaliacoes.length);
  assert.deepEqual(org.review, esperado.review);
  org.review.forEach((review, i) => assert.equal(review.datePublished, avaliacoesPerfil.avaliacoes[i].data));
});
