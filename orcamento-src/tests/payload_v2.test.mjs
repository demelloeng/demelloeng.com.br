import './support/fator_080.mjs';  // R4: metodologia a 0,80; fator vem da configuração
import { pricePreview } from '../src/pricing/active_config.mjs';
import test from 'node:test';
import './support/catalogo.mjs';
import assert from 'node:assert/strict';
import { packageForCRMv2, derivePricingInputs, V2_SOURCE } from '../src/payload_v2.mjs';
import { readAcquisition, withAcquisition } from '../../assets/js/acquisition.mjs';

test('F8A: inclui somente as chaves UTM válidas no nível superior do V2', () => {
  const acquisition = readAcquisition('?utm_source=linkedin&utm_medium=social&utm_campaign=e1-teste&utm_content=p01');
  assert.deepEqual(acquisition, { source: 'linkedin', medium: 'social', campaign: 'e1-teste', content: 'p01' });
  const payload = packageForCRMv2(BUILD);
  assert.deepEqual(withAcquisition(payload, acquisition), { ...payload, acquisition });
  assert.equal(Object.hasOwn(payload, 'acquisition'), false);
  assert.deepEqual(readAcquisition('?utm_source=LinkedIn&utm_medium=two+words&utm_campaign=a%0A&utm_content=bio-s2&other=x'),
    { source: 'linkedin', content: 'bio-s2' });
  assert.deepEqual(readAcquisition(`?utm_campaign=${'x'.repeat(40)}&utm_content=${'x'.repeat(41)}`),
    { campaign: 'x'.repeat(40) });
});

test('F8A / T-MET-05: URL sem UTM válido preserva os bytes serializados do V2', () => {
  const payload = packageForCRMv2(BUILD);
  const reference = JSON.stringify(payload);
  for (const search of ['', '?servico=estrutural', '?utm_medium=&utm_content=a+b&utm_campaign=%C3%A1%0A']) {
    const acquisition = readAcquisition(search);
    assert.equal(acquisition, undefined);
    assert.equal(JSON.stringify(withAcquisition(payload, acquisition)), reference);
  }
});

const area = (v) => ({ value: v, unknown: false });
const contact = { name: 'Fulano Fictício', whatsapp: '41999990000', email: 'x@exemplo.invalid' };

const BUILD = {
  route: 'build', CA1: 'Construir do zero', CA_AREA: area('320'), property: 'Comercial',
  location: { city: 'Curitiba', uf: 'PR', ibge_id: '4106902' }, services: ['Estrutural', 'Hidrossanitário'],
  phase: 'Arquitetura pronta', CA5: area('3'), CA6: 'Médio', deadline: '3–6 meses', contact,
};
const GAS_NO_AREA = {
  route: 'known', services: ['Gás'], property: 'Casa/sobrado',
  location: { city: 'Curitiba', uf: 'PR', ibge_id: '4106902' }, S3: area('120'), contact,
};

test('packageForCRMv2: envelope V2 explícito, sem V1, sem proposta', () => {
  const p = packageForCRMv2(BUILD);
  assert.equal(p.schema, 'site-intake/payload/2');
  assert.equal(p.source, V2_SOURCE);
  assert.equal(p.source, 'DEMELLO_SITE');
  assert.equal(p.prototype, false);
  assert.equal(p.sent_to_crm, false);
  assert.equal('proposal_value' in p, false);
  assert.equal('preview' in p, false);
  assert.equal(p.answers.photos, undefined);
  assert.equal(p.answers.contact, undefined);
});

test('packageForCRMv2: pricing_preview == recomputo determinístico do motor (regime corrente)', () => {
  const p = packageForCRMv2({ ...BUILD, area_fundacao: area('120') }); // 3 pavimentos: Q_SUPERESTRUTURA 320 > Q_FUNDACAO 120
  assert.deepEqual(p.pricing_preview, pricePreview(p.pricing_inputs));
  assert.equal(p.pricing_preview.table_version, 'DEMELLO_V2');
  assert.equal(p.pricing_preview.pricing_rule, 'STRUCT_COMPOSITE_REFS_R2_FC_MIN');
  assert.equal(p.pricing_inputs.area_fundacao, '120');
  assert.equal(p.pricing_preview.status, 'CALCULATED');
  // R2: ESTRUTURAL FUNDEPAR (15,75 x 320 + 9,35 x 120) x 0,80 = 4929.60 ; HIDRO FUNDEPAR esportiva 320 x 5,84 x 0,80 = 1495.04
  assert.equal(p.pricing_preview.total_demello, '6424.64');
  assert.equal(p.result, 'X3A');
});

test('packageForCRMv2: 3 pavimentos SEM área de projeção -> NEEDS_HUMAN_REVIEW (nunca aproxima o footprint)', () => {
  const p = packageForCRMv2(BUILD);
  assert.equal(p.pricing_inputs.area_fundacao, null);
  assert.equal(p.pricing_preview.status, 'NEEDS_HUMAN_REVIEW');
  assert.equal(p.pricing_preview.total_demello, null);
  assert.equal(p.result, 'X3B');
  const est = p.pricing_preview.services.find((s) => s.service === 'ESTRUTURAL');
  assert.equal(est.reason, 'quantidade essencial (Q_FUNDACAO) não informada');
});

test('packageForCRMv2: térreo DECLARADO (1 pavimento) -> Q_FUNDACAO = área informada; CASA/sobrado nunca prova térreo', () => {
  const terreo = packageForCRMv2({ ...BUILD, CA5: area('1') });
  assert.equal(terreo.pricing_inputs.area_fundacao, '320');
  assert.equal(terreo.pricing_preview.status, 'CALCULATED');
  assert.equal(terreo.pricing_preview.total_demello, '7920.64'); // R2: 6.425,60 + 1.495,04
  const casa = packageForCRMv2({ ...BUILD, property: 'Casa/sobrado', CA5: area('2') });
  assert.equal(casa.pricing_inputs.area_fundacao, null);
  const semPavimentos = packageForCRMv2({ ...BUILD, property: 'Casa/sobrado', CA5: undefined });
  assert.equal(semPavimentos.pricing_inputs.area_fundacao, null);
  const naoSei = packageForCRMv2({ ...BUILD, CA5: { value: '', unknown: true } });
  assert.equal(naoSei.pricing_inputs.area_fundacao, null);
  const ampliacao = packageForCRMv2({ route: 'build', CA1: 'Ampliar um imóvel existente', CA_EXISTING: area('100'), CA_NEW: area('60'),
    CA5: area('1'), property: 'Comercial', services: ['Estrutural'], location: BUILD.location, contact });
  assert.equal(ampliacao.pricing_inputs.area_fundacao, null); // térreo declarado só vale para "construir do zero"
});

test('packageForCRMv2: NEEDS_HUMAN_REVIEW -> fallback humano + result X3B', () => {
  const p = packageForCRMv2({ ...GAS_NO_AREA }); // Gás sem área atendida
  assert.equal(p.pricing_inputs.services.join(), 'GAS_GLP');
  assert.equal(p.pricing_inputs.area_atendida, null);
  assert.equal(p.pricing_preview.status, 'NEEDS_HUMAN_REVIEW');
  assert.equal(p.pricing_preview.total_demello, null);
  assert.match(p.pricing_preview.presented_to_customer.text, /precisa entrar em contato/);
  assert.equal(p.result, 'X3B');
});

test('packageForCRMv2: Gás com área atendida informada -> CALCULATED', () => {
  const p = packageForCRMv2({ ...GAS_NO_AREA, area_atendida: area('120') });
  assert.equal(p.pricing_inputs.area_atendida, '120');
  assert.equal(p.pricing_preview.status, 'CALCULATED');
  assert.equal(p.result, 'X3A');
});

test('packageForCRMv2: nenhum token de estado comercial / MA_ACOES / SEND', () => {
  for (const a of [BUILD, GAS_NO_AREA, { route: 'problem', P2: 'rachadura', contact }]) {
    const blob = JSON.stringify(packageForCRMv2(a));
    for (const token of ['MA_ACOES', 'READY_FOR_GATE', 'APPROVED', 'CONTACT', 'SEND', 'proposal_value', 'operational_state']) {
      assert.equal(blob.includes(`"${token}"`), false, token);
    }
  }
});

test('packageForCRMv2: anexos só como metadados (uploaded:false)', () => {
  const p = packageForCRMv2({
    route: 'problem', P2: 'Quero avaliar.', contact,
    photos: [{ name: 'f.png', size: 10, type: 'image/png', url: 'blob:x', file: 'bytes' }],
  });
  assert.equal(p.attachments[0].uploaded, false);
  assert.equal(p.attachments[0].url, undefined);
  assert.equal(p.attachments[0].file, undefined);
});

test('derivePricingInputs: campos indeterminados nunca inventados', () => {
  const pi = derivePricingInputs(BUILD);
  assert.equal(pi.structural_system, null);
  assert.equal(pi.structural_scope, null);
  assert.equal(pi.area_terreno, null);
  assert.equal(pi.hidro_scope_includes_existing, null);
  assert.equal(pi.regularizacao.levantamento, 'UNDETERMINED');
  assert.equal(pi.regularizacao.projeto_legal, 'UNDETERMINED');
});

test('packageForCRMv2: rota "known" com S3 -> area_total, previsão calculável', () => {
  const p = packageForCRMv2({
    route: 'known', services: ['Estrutural'], property: 'Comercial',
    location: { city: 'Curitiba', uf: 'PR', ibge_id: '4106902' }, S3: area('1500'), area_fundacao: area('1500'),
    phase: 'Arquitetura pronta', deadline: '1–3 meses', contact,
  });
  assert.equal(p.pricing_inputs.area_total, '1500');
  assert.equal(p.pricing_inputs.area_new, null);
  assert.equal(p.pricing_inputs.area_existing, null);
  assert.equal(p.pricing_preview.status, 'CALCULATED');
  assert.equal(p.result, 'X3A');
});

test('derivePricingInputs: rota problem -> sem serviços; texto livre não vira serviço', () => {
  assert.deepEqual(derivePricingInputs({ route: 'problem', P2: 'x' }).services, []);
  assert.deepEqual(
    derivePricingInputs({ route: 'known', services: ['Outro'], otherService: 'Elétrica', property: 'Comercial' }).services,
    [],
  );
});

test('REG_A2 = 0 -> regularizacao.area_matricula = "0"; diferença IPTU-matrícula preservada', () => {
  const a = { route: 'regularize', REG_R1: 'A', REG_A1: area('100'), REG_A2: area('0'), REG_C1: 'Venda',
    REG_C2: { city: 'Curitiba', uf: 'PR', ibge_id: '4106902' }, contact };
  const pi = derivePricingInputs(a);
  assert.equal(pi.regularizacao.area_matricula, '0');       // areaValue já preserva "0"
  assert.equal(pi.regularizacao.area_iptu, '100');
  const preview = pricePreview(pi);
  const reg = preview.services.find((s) => s.service === 'REGULARIZACAO');
  assert.ok(reg, 'serviço REGULARIZACAO presente');
  assert.equal(reg.q, 100);                                  // |100 - 0|
});
