import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { carregarAvaliacoes, renderizarAvaliacoes } from '../assets/js/avaliacoes-google.mjs';
import { avaliacoesEditoriais } from '../assets/js/avaliacoes-google-editoriais.mjs';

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

test('carrega os seis depoimentos editoriais sem consultar o Worker', async () => {
  const destino = new Elemento('div');
  destino.ownerDocument = { createElement: (tag) => new Elemento(tag) };
  const consultar = () => assert.fail('A fonte editorial não pode consultar a Places API');
  const perfilGoogle = 'https://www.google.com/maps/place/?q=place_id:ChIJcxQHw0vl3JQRnwC8YeftM30';
  await carregarAvaliacoes(destino, perfilGoogle, 'editorial', consultar);

  const cards = elementos(destino, 'article');
  assert.deepEqual(cards.map((card) => elementos(card, 'header')[0].children[1].textContent),
    ['André Casarin', 'Saulo Freitas', 'Roberto de Moraes', 'Allan Prado', 'Jumar Silva', 'Renan Fernandes']);
  assert.equal(elementos(destino, 'img').length, 0);
  for (const card of cards) {
    const [avatar] = elementos(card, 'header')[0].children;
    assert.equal(avatar.attributes['aria-hidden'], 'true');
    assert.ok(elementos(card, 'span').some((span) => span.textContent === '5 estrelas'));
    assert.ok(elementos(card, 'span').some((span) =>
      span.textContent === '★★★★★' && span.attributes['aria-hidden'] === 'true'));
    assert.equal(elementos(card, 'a')[0].attributes.href, perfilGoogle);
  }
  const resumo = elementos(destino, 'p')[0];
  assert.equal(resumo.children[0].textContent, '5,0 de 5');
  assert.equal(resumo.children[1].textContent, '★★★★★');
  assert.equal(resumo.children[2].textContent, '10 avaliações no Google');
  assert.match(elementos(destino, 'p').at(-2).textContent, /10\/12\/2026/);
  assert.equal(elementos(destino, 'a').at(-1).textContent, 'Ver todas as avaliações no Google');
});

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

// --- Leitura sem JavaScript (achado da Lupita/Muse, 17/12/2026) ---
// O HTML servido traz o mesmo bloco que o script desenha; o script só o substitui.

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const PLACE = 'https://www.google.com/maps/place/?q=place_id:ChIJcxQHw0vl3JQRnwC8YeftM30';

function serializar(elemento) {
  const escapar = (texto) => texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const atributos = Object.entries(elemento.attributes)
    .map(([nome, valor]) => ` ${nome}="${escapar(valor).replace(/"/g, '&quot;')}"`).join('');
  const conteudo = elemento.children.length ? elemento.children.map(serializar).join('') : escapar(elemento.textContent);
  return `<${elemento.tagName}${atributos}>${conteudo}</${elemento.tagName}>`;
}

function blocoEstatico() {
  const secao = html.match(/<div id="avaliacoes-google"[\s\S]*?<\/div><\/div><\/section>/)[0];
  const bloco = secao.match(/<div data-avaliacoes>\n([\s\S]*?)\n<\/div>\n<\/div><\/div><\/section>/);
  assert.ok(bloco, 'bloco [data-avaliacoes] presente no HTML servido');
  return { secao, interno: bloco[1] };
}

test('sem JavaScript, o HTML servido já traz nota, total, nomes e textos do módulo editorial', () => {
  const { secao, interno } = blocoEstatico();
  const texto = interno.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(texto, /5,0 de 5/);
  assert.match(texto, /10 avaliações no Google/);
  for (const item of avaliacoesEditoriais.avaliacoes) {
    assert.ok(texto.includes(item.autor), `nome ${item.autor}`);
    assert.ok(texto.includes(item.texto), `texto de ${item.autor}`);
  }
  assert.equal((interno.match(/<article /g) || []).length, avaliacoesEditoriais.avaliacoes.length);
  assert.match(texto, /conferidos em 10\/12\/2026/);
  assert.doesNotMatch(secao, /<noscript/, 'sem <noscript>: a CSS esconderia o bloco sem JavaScript');
  assert.match(secao, /data-avaliacoes-fonte="editorial"/, 'bloco estático só vale com a fonte editorial (trava da Places API)');
});

test('o bloco estático é idêntico ao que o script desenha, e o primeiro link é o perfil (place_id)', () => {
  const { interno } = blocoEstatico();
  const destino = new Elemento('div');
  destino.ownerDocument = { createElement: (tag) => new Elemento(tag) };
  renderizarAvaliacoes(destino, avaliacoesEditoriais, PLACE);
  const esperado = destino.children.map(serializar).join('\n');
  assert.equal(interno.replace(/>\s+</g, '><'), esperado.replace(/\n/g, ''),
    `Bloco estático fora de sincronia com o módulo editorial. Esperado:\n${esperado}`);
  const primeiroLink = interno.match(/<a href="([^"]+)"/)[1];
  assert.equal(primeiroLink, PLACE, 'o script lê o perfil de reserva do primeiro <a> do bloco');
  assert.match(interno, new RegExp(`<a href="${PLACE.replace(/[.?/]/g, '\\$&')}">Ver todas as avaliações no Google</a>$`));
});

test('JSON-LD: um único ProfessionalService com aggregateRating e uma review por depoimento editorial', () => {
  const blocos = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  assert.equal(blocos.length, 1);
  const servicos = blocos[0]['@graph'].filter((no) => no['@type'] === 'ProfessionalService');
  assert.equal(servicos.length, 1);
  const [org] = servicos;
  assert.deepEqual(org.aggregateRating, {
    '@type': 'AggregateRating', ratingValue: avaliacoesEditoriais.nota, reviewCount: avaliacoesEditoriais.total,
    bestRating: 5, worstRating: 1,
  });
  assert.equal(org.review.length, avaliacoesEditoriais.avaliacoes.length);
  org.review.forEach((review, i) => {
    const item = avaliacoesEditoriais.avaliacoes[i];
    assert.deepEqual(review, {
      '@type': 'Review', author: { '@type': 'Person', name: item.autor },
      reviewRating: { '@type': 'Rating', ratingValue: item.nota, bestRating: 5, worstRating: 1 },
      reviewBody: item.texto,
    });
    assert.ok(!('datePublished' in review), 'sem data inventada');
  });
});
