// Testes da transição entre estados da maquete (src/maquete5_transicao.mjs, cópia idêntica da usada pela calculadora).
// Cobre a decisão peça a peça. O que depende do desenho (tempo da animação, transparência na tela, chamadas de desenho)
// fica na página de verificação (verificar-cena.html), que roda no navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildingSpec, generate } from '../src/maquete5_building.mjs';
import { transition, keyParts, waveProgress, paintDelay } from '../src/maquete5_transicao.mjs';
import { slowWatch, surfaceKind, noiseTexture } from '../src/maquete5_visual.mjs';

// Mesma regra de cor da cena: material fosco tem cor por peça; os demais, branco.
const FOSCO = { parede: 0xf3f1ec, tinta_areia: 0xe6d6ba, tinta_palha: 0xecd79e, tinta_fendi: 0xd6ccbd, tinta_gelo: 0xdfe5ea, tinta_terracota: 0xb46c52, tinta_salvia: 0x86a392, tinta_azul: 0x3f6f9e, tinta_petroleo: 0x2f6170, concreto: 0xb4bbc3, fundacao: 0x8d969f, porta: 0x3a3936, neutro: 0xd2d5d7, pedra: 0x9a7b5c, madeira: 0xa9683c, deck: 0xcdb999, escada: 0xd6d1c8, piso: 0x9a958c, fundo: 0x1f5f7d };
const tintOf = (p) => (p.shape === 'box' && FOSCO[p.mat] !== undefined ? FOSCO[p.mat] : 0xffffff);
const ALTO = { areaTotal: 320, floors: 2, typology: 'CASA', standard: 'Alto' };
const parts = (o) => generate(buildingSpec(o)).parts;
// Aplica uma sequência de estados como a cena faz (as que saíram ficam no estado, marcadas, até a próxima troca).
const step = (prev, o, opts) => { const ps = parts(o); const tr = transition(prev, ps, tintOf, opts); return { ps: [...ps, ...tr.leaving], tr, novas: ps }; };

test('primeira montagem: tudo cresce, nada sai, sem revelação', () => {
  const { tr, novas } = step(null, { ...ALTO, services: ['ESTRUTURAL'] });
  assert.ok(novas.every((p) => !p.settled && p.fromHex === null));
  assert.equal(tr.leaving.length, 0);
  assert.equal(tr.reveal, false);
  assert.equal(tr.recolor, false);
});

test('marcar Arquitetura: o acabamento fica no lugar e só muda de cor; só divisórias e escada crescem', () => {
  const a = step(null, { ...ALTO, services: [] });
  const b = step(a.ps, { ...ALTO, services: ['ARQUITETURA'] });
  const mudou = b.novas.filter((p) => p.fromHex !== null);
  assert.ok(mudou.length > 0 && mudou.every((p) => p.settled && p.keep), 'quem muda de cor é peça mantida');
  assert.deepEqual([...new Set(mudou.map((p) => p.name))].sort(), ['Forro do pórtico', 'Parede', 'Parede da garagem', 'Pergolado', 'Platibanda', 'Porta', 'Revestimento']);
  assert.deepEqual([...new Set(b.novas.filter((p) => !p.settled).map((p) => p.name))].sort(), ['Divisória', 'Escada', 'Patamar']);
  assert.equal(b.tr.reveal, true, 'Arquitetura é disciplina nova');
  assert.equal(b.tr.recolor, true);
});

test('desmarcar: o que saiu vira peça de saída, e volta ao estado de antes sem crescer nada', () => {
  const a = step(null, { ...ALTO, services: [] });
  const b = step(a.ps, { ...ALTO, services: ['ARQUITETURA', 'ESTRUTURAL'] });
  const c = step(b.ps, { ...ALTO, services: [] });
  assert.ok(c.tr.leaving.length > 0 && c.tr.leaving.every((p) => p.leaving && p.settled && p.fromHex === null));
  assert.ok(c.tr.leaving.some((p) => p.name === 'Pilar') && c.tr.leaving.some((p) => p.name === 'Divisória'));
  assert.ok(c.novas.every((p) => p.settled), 'nada cresce ao desmarcar');
  assert.equal(c.tr.reveal, false, 'desmarcar não revela');
  // o acabamento volta ao neutro com transição de cor, sem sair
  assert.ok(c.novas.filter((p) => p.name === 'Revestimento').every((p) => p.fromHex === FOSCO.pedra && p.tintHex === FOSCO.neutro));
});

test('repetir o mesmo estado: nada sai, nada cresce, nada muda de cor, sem revelação', () => {
  for (const o of [{ ...ALTO, services: ['ARQUITETURA', 'ESTRUTURAL', 'HIDROSSANITARIO', 'ELETRICA'] }, { areaTotal: 9600, floors: 8, typology: 'PREDIO', services: ['ESTRUTURAL', 'INCENDIO'] }]) {
    const a = step(null, o);
    const b = step(a.ps, o);
    assert.equal(b.tr.leaving.length, 0);
    assert.ok(b.novas.every((p) => p.settled && p.fromHex === null));
    assert.equal(b.tr.reveal, false);
    assert.equal(b.tr.recolor, false);
  }
});

test('peças de saída antigas não voltam como peças do estado anterior', () => {
  const a = step(null, { ...ALTO, services: ['ESTRUTURAL'] });
  const b = step(a.ps, { ...ALTO, services: [] });           // pilares saem
  const c = step(b.ps, { ...ALTO, services: [] });           // mesmo estado de novo
  assert.equal(c.tr.leaving.length, 0, 'a saída de antes não sai de novo');
  const d = step(c.ps, { ...ALTO, services: ['ESTRUTURAL'] });
  assert.ok(d.novas.filter((p) => p.name === 'Pilar').every((p) => !p.settled), 'pilar que saiu cresce de novo ao voltar');
});

test('revelação: só quando entra disciplina nova; não ao mudar padrão, área ou pavimentos', () => {
  const base = { areaTotal: 220, floors: 2, typology: 'CASA', standard: 'Médio', services: ['ARQUITETURA', 'HIDROSSANITARIO'] };
  const a = step(null, base);
  for (const muda of [{ standard: 'Alto' }, { standard: 'Econômico' }, { areaTotal: 300 }, { floors: 1, areaTotal: 160 }]) {
    const b = step(a.ps, { ...base, ...muda });
    assert.equal(b.tr.reveal, false, JSON.stringify(muda));
  }
  assert.equal(step(a.ps, { ...base, services: [...base.services, 'ELETRICA'] }).tr.reveal, true);
});

test('movimento reduzido: a transição nunca pede revelação', () => {
  const a = step(null, { ...ALTO, services: [] });
  const b = step(a.ps, { ...ALTO, services: ['ARQUITETURA', 'ESTRUTURAL'] }, { reduced: true });
  assert.equal(b.tr.reveal, false);
});

test('chave: peça mantida não depende da camada; repetidas ficam distintas', () => {
  const ps = keyParts([{ name: 'Porta', keep: true, layer: 'volume', floor: 0, shape: 'box' }, { name: 'Pilar', layer: 'estrutura', floor: 0, shape: 'box' }, { name: 'Pilar', layer: 'estrutura', floor: 0, shape: 'box' }]);
  const qs = keyParts([{ name: 'Porta', keep: true, layer: 'arquitetura', floor: 0, shape: 'box' }]);
  assert.equal(ps[0].key, qs[0].key);
  assert.notEqual(ps[1].key, ps[2].key);
});

test('marcar Arquitetura pinta as paredes que já estavam lá (troca de cor, sem remontar); desmarcar devolve o branco', () => {
  const base = { areaTotal: 200, floors: 2, typology: 'CASA' };
  const a = step(null, { ...base, services: ['ESTRUTURAL'] });
  const b = step(a.ps, { ...base, services: ['ESTRUTURAL', 'ARQUITETURA'] });
  const paredes = b.novas.filter((p) => p.name === 'Parede');
  assert.ok(paredes.length > 0 && paredes.every((p) => p.settled && p.fromHex === FOSCO.parede), 'as paredes ficam e só trocam de cor');
  assert.ok(paredes.some((p) => p.tintHex === FOSCO.tinta_areia) && paredes.some((p) => p.tintHex === FOSCO.tinta_terracota));
  assert.equal(b.tr.recolor, true);
  assert.equal(b.tr.leaving.filter((p) => p.name === 'Parede').length, 0);
  const c = step(b.ps, { ...base, services: ['ESTRUTURAL'] });
  assert.ok(c.novas.filter((p) => p.name === 'Parede').every((p) => p.settled && p.tintHex === FOSCO.parede && p.fromHex !== null));
});

test('passada de rolo: a pintura começa na esquerda, termina na direita e todas as peças chegam ao fim', () => {
  const W = 2;
  for (const d of [0, 0.25, 0.5, 1]) { assert.equal(waveProgress(0, d, W), 0); assert.equal(waveProgress(1, d, W), 1); }
  // no meio do caminho a esquerda já está pintada e a direita ainda não começou
  assert.equal(waveProgress(1 / 3, 0, W), 1);
  assert.equal(waveProgress(1 / 3, 1, W), 0);
  assert.ok(waveProgress(0.5, 0.5, W) > 0 && waveProgress(0.5, 0.5, W) < 1);
  // nunca volta atrás, e quem está mais à esquerda nunca fica atrás de quem está à direita
  for (const d of [0, 0.3, 0.7, 1]) for (let r = 0; r < 1; r += 0.05) assert.ok(waveProgress(r + 0.05, d, W) >= waveProgress(r, d, W));
  for (let r = 0; r <= 1; r += 0.1) assert.ok(waveProgress(r, 0.2, W) >= waveProgress(r, 0.8, W));
  // sem passada, todas trocam juntas
  assert.equal(waveProgress(0.4, 0.9, 0), 0.4);
  // posição: borda esquerda 0, centro 0,5, borda direita 1; fora da largura fica preso em 0 e 1
  assert.equal(paintDelay(-5, 10), 0); assert.equal(paintDelay(0, 10), 0.5); assert.equal(paintDelay(5, 10), 1);
  assert.equal(paintDelay(-9, 10), 0); assert.equal(paintDelay(9, 10), 1); assert.equal(paintDelay(1, 0), 0);
});

// ---- aparência (maquete5_visual.mjs): a parte que não depende do desenho ----
const run = (w, ms, n) => { for (let i = 0; i < n; i += 1) if (w.push(ms)) return i + 1; return 0; };

test('trava do relevo: 60 e 30 quadros por segundo não disparam, lentidão contínua dispara', () => {
  assert.equal(run(slowWatch(), 16.7, 3000), 0);
  assert.equal(run(slowWatch(), 33.4, 3000), 0, 'o modo de economia do iPhone limita a 30 quadros e não é lentidão');
  for (const ms of [50, 90, 240]) {
    const n = run(slowWatch(), ms, 400);
    assert.ok(n > 0 && n * ms <= 3000, `a ${ms} ms por quadro, dispara em até 3 s (${n} quadros)`);
  }
});

test('trava do relevo: soluço isolado, começo da cena e pausa não disparam', () => {
  const w = slowWatch();
  for (let i = 0; i < 2000; i += 1) assert.equal(w.push(i % 4 === 0 ? 120 : 16.7), false, 'um quadro lento em cada quatro');
  const c = slowWatch();
  assert.equal(run(c, 100, 5), 0, 'os primeiros quadros, que compilam o desenho, não contam');
  for (let i = 0; i < 50; i += 1) { assert.equal(run(c, 60, 20), 0); c.reset(); }
  for (const ms of [0, -5, NaN]) assert.equal(slowWatch({ warm: 0, min: 1, span: 0 }).push(ms), false);
});

test('toda peça opaca de caixa tem superfície definida, em todas as tipologias', () => {
  const SEM = new Set(['esquadria', 'novo', 'conflito', 'eletrica', 'incendio', 'pluvial', 'vidro', 'agua', 'fantasma']);   // metal, vidro e instalação ficam lisos
  const all = ['ARQUITETURA', 'ESTRUTURAL', 'HIDROSSANITARIO', 'ELETRICA', 'INCENDIO', 'GAS_GLP'];
  for (const typology of ['CASA', 'PREDIO', 'COMERCIAL', 'INDUSTRIAL']) for (const standard of ['Econômico', 'Médio', 'Alto']) {
    const faltam = parts({ areaTotal: 600, floors: 2, typology, standard, services: all, drainage: true }).filter((p) => p.shape === 'box' && !surfaceKind(p) && p.name !== 'Vaga' && !SEM.has(p.mat));
    assert.deepEqual([...new Set(faltam.map((p) => p.mat))], [], `${typology} ${standard}`);
  }
  assert.equal(surfaceKind({ mat: 'esquadria', name: 'Portão de doca' }), 9);
  assert.equal(surfaceKind({ mat: 'esquadria', name: 'Letreiro' }), 10);
});

test('ruído dos materiais: sempre o mesmo, e emenda de um lado ao outro', () => {
  const T = { DataTexture: class { constructor(d, w, h) { Object.assign(this, { d, w, h }); } } };
  const a = noiseTexture(T); const b = noiseTexture(T);
  assert.deepEqual(a.d, b.d);
  const N = a.w; const at = (x, y, c) => a.d[(y * N + x) * 4 + c];
  for (let y = 0; y < N; y += 1) assert.ok(Math.abs(at(0, y, 0) - at(N - 1, y, 0)) < 40, 'a mancha larga não tem degrau na emenda');
});
