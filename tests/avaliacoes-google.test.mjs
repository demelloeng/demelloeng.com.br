import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderizarAvaliacoes } from '../assets/js/avaliacoes-google.mjs';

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
