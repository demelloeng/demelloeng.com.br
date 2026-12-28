// "Ainda não sei" a área: a obra montada pelos ambientes. Conta, jornada, preço intacto e planta da maquete.
import './support/fator_080.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../src/payload_v2.mjs';
import { derivePricingInputs } from '../src/payload_v2.mjs';
import { advance, canBuildArea, montar, openRooms, roomNodes, routeNodes, summary, updateAnswer, valid } from '../src/journey.mjs';
import * as C from '../src/comodos.mjs';
import { maquete5Input } from '../src/maquete5_input.mjs';
import { ambientesProntos, buildingSpec, carregaAmbientes, generate, roomLabels } from '../src/maquete5_building.mjs';

const TIPOS = { casa: 'Casa/sobrado', predio: 'Residencial multifamiliar', loja: 'Comercial', galpao: 'Industrial' };
const obra = (tipo, extra = {}) => { let a = { route: 'build' }; for (const [k, v] of [['CA1', 'Construir do zero'], ['CA_AREA', montar()], ['CA2', TIPOS[tipo]]]) a = updateAnswer(a, k, v); return { ...a, ...extra }; };

test('A conta da casa: soma, 20% de paredes, padrão e faixa de 5 em 5', () => {
  const v = C.respostaInicial('casa');                         // 1 quarto, 1 banheiro, sala, cozinha e lavanderia = 47 m²
  assert.equal(C.areaDaResposta(v), 55);
  const alto = C.areaDaResposta({ ...v, padrao: 'Alto' }); const eco = C.areaDaResposta({ ...v, padrao: 'Econômico' });
  assert.ok(eco <= 55 && alto > 55);
  assert.ok(C.areaDaResposta({ ...v, qtd: { ...v.qtd, quarto: 3 } }) > 55);
});

test('Loja e galpão: o padrão não muda os m²; casa e prédio: muda', () => {
  for (const [t, muda] of [['casa', true], ['predio', true], ['loja', false], ['galpao', false]]) {
    const v = C.respostaInicial(t); const as = C.PADROES.map((padrao) => C.areaDaResposta({ ...v, padrao }));
    assert.equal(new Set(as).size > 1, muda, t);
    assert.match(C.efeitoDoPadrao(t), muda ? /sobem os m²/ : /ficam iguais/);
  }
});

test('Toda medida diz de onde veio; sugestão nunca se passa por norma', () => {
  for (const t of Object.keys(TIPOS)) for (const c of C.programa(t).itens) assert.ok(['casa', 'norma', 'sugestao'].includes(c.fonte), `${t} ${c.id}`);
  assert.deepEqual(C.programa('galpao').itens.filter((c) => c.fonte === 'norma').map((c) => c.id), ['vestiario']);
});

test('"Ainda não sei" pergunta o tipo e abre os ambientes dele', () => {
  for (const t of Object.keys(TIPOS)) {
    const a = obra(t);
    assert.deepEqual(roomNodes(a), ['CA_COMODOS'], t);
    const r = advance('CA2', a);
    assert.equal(r.id, 'CA_COMODOS', t);
    assert.ok(valid('CA_COMODOS', r.answers), t);
    assert.equal(r.answers.CA_COMODOS.tipo, t);
  }
  assert.equal(advance('CA2', updateAnswer(obra('casa'), 'CA2', 'Outro')).id, 'CA3');   // sem lista de ambientes: segue sem a área
  assert.ok(canBuildArea('CA_AREA', { route: 'build' }));
  assert.ok(!canBuildArea('REG_A1', { route: 'regularize' }));
});

test('Os ambientes respondem a área, o padrão e os pavimentos, e o motor recebe o mesmo número digitado', () => {
  let a = advance('CA2', obra('casa')).answers;
  const v = { ...a.CA_COMODOS, pavimentos: '2', padrao: 'Alto', qtd: { ...a.CA_COMODOS.qtd, quarto: 3, suite: 1 } };
  a = updateAnswer(a, 'CA_COMODOS', v);
  const m2 = String(C.areaDaResposta(v));
  assert.equal(a.CA_AREA.value, m2);
  assert.equal(a.CA_AREA.unknown, false);
  assert.equal(a.CA6, 'Alto');
  assert.equal(a.CA5.value, '2');
  const r = advance('CA_COMODOS', a);
  assert.equal(r.id, 'CA3');
  const digitada = { route: 'build', CA1: 'Construir do zero', CA_AREA: { value: m2, unknown: false }, property: TIPOS.casa, CA5: { value: '2', unknown: false }, CA6: 'Alto', services: ['Estrutural'] };
  assert.deepEqual(derivePricingInputs({ ...r.answers, services: ['Estrutural'] }), derivePricingInputs(digitada));
  assert.ok(summary(r.answers).some((x) => /estimada pelos ambientes/.test(x.value)));
  assert.ok(!routeNodes(updateAnswer(r.answers, 'CA_AREA', { value: '90', unknown: false })).includes('CA_COMODOS'));   // digitou a área: os ambientes saem
});

test('Ampliação pergunta o que existe e o que é novo; reforma, só o que muda', () => {
  let a = updateAnswer({ route: 'build' }, 'CA1', 'Ampliar um imóvel existente');
  a = updateAnswer(a, 'CA_EXISTING', montar()); a = updateAnswer(a, 'CA_NEW', montar()); a = updateAnswer(a, 'CA2', TIPOS.casa);
  let r = advance('CA2', a); assert.equal(r.id, 'CA_COM_HOJE');
  r = advance('CA_COM_HOJE', updateAnswer(r.answers, 'CA_COM_HOJE', r.answers.CA_COM_HOJE)); assert.equal(r.id, 'CA_COM_NOVO');
  let b = updateAnswer({ route: 'build' }, 'CA1', 'Reformar sem aumentar a área');
  b = updateAnswer(updateAnswer(b, 'CA_REFORMA', montar()), 'CA2', TIPOS.loja);
  assert.equal(advance('CA2', b).id, 'CA_COM_REFORMA');
});

test('Trocar o tipo de obra desfaz os ambientes do tipo antigo', () => {
  const r = advance('CA_COMODOS', updateAnswer(advance('CA2', obra('casa')).answers, 'CA_COMODOS', C.respostaInicial('casa')));
  const a = updateAnswer(r.answers, 'CA2', TIPOS.galpao);
  assert.equal(a.CA_COMODOS, undefined);
  assert.equal(a.CA_AREA.montar, true);
  assert.equal(advance('CA2', a).answers.CA_COMODOS.tipo, 'galpao');
});

test('A tela abre com o padrão e os pavimentos que a pessoa já disse', () => {
  const a = openRooms(obra('casa', { CA6: 'Alto', CA5: { value: '2', unknown: false } }), 'CA_COMODOS');
  assert.equal(a.CA_COMODOS.padrao, 'Alto');
  assert.equal(a.CA_COMODOS.pavimentos, '2');
});

test('No celular: escolhas avançam sozinhas e o último passo é o que tem Continuar', () => {
  for (const t of Object.keys(TIPOS)) for (const m of ['tudo', 'hoje', 'novo', 'reforma']) {
    const L = C.passosDe(t, m);
    assert.ok(L.length >= 3 && L.length <= 5, `${t} ${m}`);
    assert.ok(!L.at(-1).escolha);
    assert.equal(new Set(L.map((p) => p.id)).size, L.length);
  }
});

const entrada = (a) => maquete5Input({ ...a, services: a.services ?? ['Estrutural'] });
test('Sem o arquivo dos ambientes, a maquete segue com o volume de sempre; com ele, desenha cada um', async () => {
  const a = advance('CA2', obra('casa')).answers;
  const src = readFileSync(new URL('../src/maquete5_building.mjs', import.meta.url), 'utf8');
  for (const f of ['comodos_planta', 'comodos_casa', 'ambientes_planta', 'ambientes_edificio', 'mobilia']) assert.ok(!src.includes(`'./${f}.mjs'`), `${f} não entra na primeira abertura`);
  assert.equal(ambientesProntos(), false);
  const antes = buildingSpec(entrada(a));
  assert.equal(antes.programa, null);
  assert.ok(generate(antes).parts.length > 0);
  assert.equal(await carregaAmbientes(), true);
  const s = buildingSpec(entrada(a)); const g = generate(s);
  assert.ok(g.dims.pl);
  assert.ok(['Quarto', 'Sala', 'Cozinha'].every((n) => roomLabels(g.dims, 0).some((r) => r.nome.startsWith(n))));
});

test('Toda combinação vira planta: peças com medida positiva, sem repetir identidade, cobrindo o andar', async () => {
  await carregaAmbientes();
  const KIND = { casa: 'CASA', predio: 'PREDIO', loja: 'COMERCIAL', galpao: 'INDUSTRIAL' };
  let n = 0;
  for (const t of Object.keys(TIPOS)) for (const padrao of C.PADROES) for (const cheio of [0, 1, 2]) for (const pav of t === 'predio' ? ['2', '4', '12'] : t === 'galpao' ? ['1'] : ['1', '2']) {
    const v = { ...C.respostaInicial(t, 'tudo', padrao), pavimentos: pav }; if (cheio) for (const c of C.programa(t).itens) v.qtd[c.id] = cheio === 2 ? c.max : Math.max(v.qtd[c.id], 1);
    if (t === 'predio') v.qtd.apto = cheio === 2 ? 4 : 2;
    if (v.tam) v.tam = ['P', 'M', 'G'][cheio];
    const s = buildingSpec({ areaTotal: C.areaDaResposta(v), floors: Number(pav), typology: KIND[t], standard: padrao, services: ['ARQUITETURA'], work: 'new', programa: { tipo: t, base: v } });
    const g = generate(s); const nome = `${t} ${padrao} ${pav} ${cheio}`; n += 1;
    assert.ok(g.dims.pl, `sem planta: ${nome}`);
    const ids = new Set();
    for (const p of g.parts) { assert.ok(p.s.every((x) => x > 0 && Number.isFinite(x)), `${nome}: ${p.name}`); if (p.id) { assert.ok(!ids.has(p.id), `${nome}: ${p.id}`); ids.add(p.id); } }
    if (t !== 'casa') for (const pv of g.dims.pl.pavimentos) assert.ok(Math.abs(pv.comodos.reduce((k, r) => k + (r.x1 - r.x0) * (r.z1 - r.z0), 0) - s.w * s.d) < 0.02 * s.w * s.d, `${nome}: área do andar`);
  }
  assert.ok(n >= 60);
});

test('Folha de estilos com chaves fechadas: uma aberta apaga em silêncio as regras do celular', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  let d = 0; for (const c of css) { if (c === '{') d += 1; else if (c === '}') d -= 1; assert.ok(d >= 0 && d <= 2); }
  assert.equal(d, 0);
});
