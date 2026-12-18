// Gera, a partir da foto assets/js/avaliacoes-google-perfil.mjs, o bloco estático de
// avaliações da Home (legível sem JavaScript) e o aggregateRating/review do JSON-LD.
// O bloco é o mesmo DOM que renderizarAvaliacoes desenha; com JS, o carrossel ao vivo o substitui.
//   node scripts/gerar-avaliacoes-estaticas.mjs           grava index.html
//   node scripts/gerar-avaliacoes-estaticas.mjs --check   só confere (sai 1 se divergir)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderizarAvaliacoes } from '../assets/js/avaliacoes-google.mjs';
import { avaliacoesPerfil } from '../assets/js/avaliacoes-google-perfil.mjs';

export const PLACE = 'https://www.google.com/maps/place/?q=place_id:ChIJcxQHw0vl3JQRnwC8YeftM30';
const INDEX = fileURLToPath(new URL('../index.html', import.meta.url));

class Elemento {
  constructor(tagName) { this.tagName = tagName; this.children = []; this.attributes = {}; this.textContent = ''; }
  setAttribute(nome, valor) { this.attributes[nome] = valor; }
  append(...filhos) { this.children.push(...filhos); }
  replaceChildren(...filhos) { this.children = filhos; }
}

const escapar = (texto) => texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function serializar(elemento, separador = '\n') {
  const atributos = Object.entries(elemento.attributes)
    .map(([nome, valor]) => ` ${nome}="${escapar(valor).replace(/"/g, '&quot;')}"`).join('');
  const conteudo = elemento.children.length
    ? separador + elemento.children.map((filho) => serializar(filho, separador)).join(separador) + separador
    : escapar(elemento.textContent);
  return `<${elemento.tagName}${atributos}>${conteudo}</${elemento.tagName}>`;
}

export function blocoEsperado(dados = avaliacoesPerfil) {
  const destino = new Elemento('div');
  destino.ownerDocument = { createElement: (tag) => new Elemento(tag) };
  renderizarAvaliacoes(destino, dados, PLACE);
  return destino.children.map((filho) => serializar(filho)).join('\n');
}

export function jsonLdEsperado(dados = avaliacoesPerfil) {
  return {
    aggregateRating: {
      '@type': 'AggregateRating', ratingValue: dados.nota, reviewCount: dados.total, bestRating: 5, worstRating: 1,
    },
    review: dados.avaliacoes.map((item) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: item.autor },
      ...(item.data ? { datePublished: item.data } : {}),
      reviewRating: { '@type': 'Rating', ratingValue: item.nota, bestRating: 5, worstRating: 1 },
      reviewBody: item.texto,
    })),
  };
}

export function gerar(html, dados = avaliacoesPerfil) {
  const blocoRe = /(<div data-avaliacoes>\n)[\s\S]*?(\n<\/div>\n<\/div><\/div><\/section>)/;
  if (!blocoRe.test(html)) throw new Error('bloco [data-avaliacoes] não encontrado no index.html');
  let novo = html.replace(blocoRe, (_, a, b) => a + blocoEsperado(dados) + b)
    .replace(/data-avaliacoes-fonte="[a-z]+"/, 'data-avaliacoes-fonte="perfil"');
  const ldRe = /<script type="application\/ld\+json">(.*?)<\/script>/s;
  const bruto = novo.match(ldRe)[1];
  const ld = JSON.parse(bruto);
  const org = ld['@graph'].find((no) => no['@type'] === 'ProfessionalService');
  Object.assign(org, jsonLdEsperado(dados));
  novo = novo.replace(bruto, () => JSON.stringify(ld));
  return novo;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const atual = readFileSync(INDEX, 'utf8');
  const novo = gerar(atual);
  if (process.argv.includes('--check')) {
    if (novo !== atual) {
      console.error('index.html fora de sincronia com avaliacoes-google-perfil.mjs. Rode: node scripts/gerar-avaliacoes-estaticas.mjs');
      process.exit(1);
    }
    console.log('OK: bloco estático e JSON-LD iguais à foto.');
  } else {
    writeFileSync(INDEX, novo);
    console.log(novo === atual ? 'Sem mudança.' : 'index.html atualizado.');
  }
}
