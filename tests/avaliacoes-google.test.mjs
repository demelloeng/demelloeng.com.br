import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carregarAvaliacoes, renderizarAvaliacoes } from '../assets/js/avaliacoes-google.mjs';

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
