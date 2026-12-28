// Maquete V05 R2 (EXPERIMENTO, cópia refinada) — gerador PURO da edificação (sem DOM, sem Three).
// Entrada: o que a pessoa informou (área, pavimentos, tipologia, serviços). Saída: lista de peças em METROS.
// Regras de honestidade:
//   - a projeção desenhada tem a área informada e os pavimentos são os informados (escala real);
//   - a PROPORÇÃO do retângulo, a malha de pilares, as paredes e os traçados de instalação são ILUSTRATIVOS:
//     saem de regras fixas de desenho, não de dimensionamento. Nenhuma contagem de peça é exposta como número.

import { areaDaResposta, areaDoApto, itemDe, programa as programaDoTipo } from './comodos.mjs';

// Plantas, móveis e nomes dos ambientes ("Ainda não sei" a área) ficam num arquivo à parte, pedido só quando a pessoa toca no botão.
// Enquanto ele não chega, ou se falhar, a maquete segue com o volume de sempre e a conta da área não depende dele.
let AMB = null;
let carga = null;
export const ambientesProntos = () => AMB !== null;
export const carregaAmbientes = () => (carga ??= import('./maquete5_ambientes.mjs').then((m) => { AMB = m; return true; }, () => { carga = null; return false; }));

export const FH = 3;            // piso a piso (m), valor de desenho
export const SLAB = 0.14;
export const BEAM_H = 0.45;
export const BEAM_W = 0.16;
export const PIL = 0.25;
export const WALL = 0.15;
export const BASE_Y = 0.15;     // soleira: topo do piso térreo acima do terreno
export const MAX_FLOORS = 8;
export const MAX_DECLARED_FLOORS = 200; // R03: mesmo limite da pergunta CA5; acima disso não é pavimento declarado
export const RATIO = 1.5;       // largura : profundidade (ilustrativo)
const SPAN = 4.5;               // vão de desenho entre eixos (ilustrativo)
const MAX_BAYS = 8;

export const LAYERS = ['volume', 'arquitetura', 'estrutura', 'hidrossanitario', 'drenagem', 'eletrica', 'incendio', 'gas', 'ampliacao', 'reforma', 'compatibilizacao'];
export const LAYER_LABEL = {
  volume: 'Edificação', arquitetura: 'Arquitetura', estrutura: 'Estrutura', hidrossanitario: 'Hidrossanitário',
  eletrica: 'Elétrica', incendio: 'Incêndio', gas: 'Gás', terreno: 'Terraplanagem', drenagem: 'Drenagem',
  ampliacao: 'Ampliação', reforma: 'Reforma', compatibilizacao: 'Interferências',
};
export const SERVICE_LAYER = {
  ARQUITETURA: 'arquitetura', ESTRUTURAL: 'estrutura', HIDROSSANITARIO: 'hidrossanitario', ELETRICA: 'eletrica',
  INCENDIO: 'incendio', GAS_GLP: 'gas', TERRAPLENAGEM: 'terreno', COMPATIBILIZACAO: 'compatibilizacao',
};
// Padrão que liga o estilo moderno: 'Alto' (pergunta CA6, rota Construir ou ampliar) e 'amplo' (programa de Arquitetura).
export const HIGH_STANDARD = ['Alto', 'amplo'];
export const LOW_STANDARD = ['Econômico', 'compacto'];
export const MID_STANDARD = ['Médio', 'confortavel'];
export const ILLUSTRATIVE_NOTE = 'Representação ilustrativa. O dimensionamento é feito no projeto.';
// R04: quando o vão da escada não cabe no desenho, a circulação entre pavimentos não é representada (nunca uma escada fictícia).
export const CIRCULATION_NOTE = 'Escada não representada nesta maquete: a circulação entre pavimentos é definida no projeto de arquitetura.';

const r2 = (v) => Math.round(v * 100) / 100;
const lin = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

const TIPO_DE_KIND = { CASA: 'casa', PREDIO: 'predio', COMERCIAL: 'loja', INDUSTRIAL: 'galpao' };
const programaDe = (p, kind) => (p && p.tipo === TIPO_DE_KIND[kind] ? p : null);

// Entrada normalizada. `input` = { areaProj, areaTotal, areaTerreno, floors, typology, services[] } (tudo opcional).
// R03: `floorsDeclared` = pavimentos INFORMADOS (dado da pessoa); `floors` = pavimentos REPRESENTADOS (até MAX_FLOORS).
// Projeção: a informada prevalece; sem ela, média ilustrativa = área total / pavimentos INFORMADOS (nunca os desenhados).
export function buildingSpec(input = {}) {
  const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const floorsIn = Number.isInteger(input.floors) && input.floors > 0 && input.floors <= MAX_DECLARED_FLOORS ? input.floors : null;
  // Tipologia: casa, prédio (multifamiliar), loja (comercial) e galpão (industrial) são maquetes diferentes.
  const kind = ['PREDIO', 'COMERCIAL', 'INDUSTRIAL'].includes(input.typology) ? input.typology : 'CASA';
  // Galpão: até 2 pavimentos informados é sempre vão livre com pé-direito duplo de desenho; com 2, a frente ganha mezanino.
  const shed = kind === 'INDUSTRIAL' && (floorsIn === null || floorsIn <= 2);
  const mezz = shed && floorsIn === 2;
  // reforma montada pelos ambientes, sem pavimentos informados: um pavimento basta para mostrar o que muda
  const parte = input.programa && !input.programa.base && kind !== 'PREDIO';
  const floors = shed ? 2 : Math.min(MAX_FLOORS, floorsIn ?? (kind === 'PREDIO' ? 4 : parte ? 1 : 2));
  const areaTotal = num(input.areaTotal);
  const projIn = num(input.areaProj);
  const areaProj = projIn ?? (areaTotal ? areaTotal / (floorsIn ?? floors) : null);
  let layers = [...new Set((input.services ?? []).map((s) => SERVICE_LAYER[s]).filter(Boolean))];
  // Escopo dentro do serviço (o preço não muda; a maquete mostra o que a pessoa marcou): Drenagem é desenhada à parte do
  // Hidrossanitário (calhas, condutores, caixas de areia), e "Fundações" sem "Estrutural" desenha só a fundação.
  const drainage = input.drainage === true;
  if (drainage && input.hydro === false) layers = layers.filter((l) => l !== 'hidrossanitario');
  if (drainage) layers.push('drenagem');
  const foundationOnly = input.foundationOnly === true && layers.includes('estrutura');
  // Tipo de obra (pergunta CA1): 'new' monta do zero, 'extend' acrescenta o volume novo ao lado, 'reform' destaca o interior.
  const work = ['new', 'extend', 'reform'].includes(input.work) ? input.work : null;
  if (work === 'extend') layers.push('ampliacao');
  if (work === 'reform') layers.push('reforma');
  const extendRatio = Number.isFinite(Number(input.extendRatio)) && Number(input.extendRatio) > 0 ? Math.min(0.9, Number(input.extendRatio)) : null;
  const terrain = layers.includes('terreno');
  const hasBuilding = areaProj !== null || layers.some((l) => l !== 'terreno') || !terrain;
  // Dimensões-base. Arredonda para o desenho só quando o arredondamento não zera a medida (áreas mínimas); se a projeção
  // não tem representação finita e positiva, cai no volume genérico sem escala (o dado da pessoa fica em areaProj).
  const base = (A) => {
    const wr = Math.sqrt(A * RATIO);
    const w = r2(wr) > 0 ? r2(wr) : wr;
    const dr = A / w;
    const d = r2(dr) > 0 ? r2(dr) : dr;
    return [w, d].every((v) => Number.isFinite(v) && v > 0) ? { w, d } : null;
  };
  const drawn = areaProj !== null ? base(areaProj) : null;
  const programa = AMB ? programaDe(input.programa, kind) : null;
  const desenho = programa ? programa.base ?? AMB.baseDaReforma(programa.reforma) : null;   // a obra que os ambientes desenham
  const doDesenho = desenho && !drawn ? areaDaResposta(desenho) / (kind === 'INDUSTRIAL' ? 1 : kind === 'PREDIO' ? Number(desenho.pavimentos) : floors) : null;   // reforma: sem área da obra, o tamanho é o dos ambientes de referência
  const { w, d } = drawn ?? base(doDesenho ?? { CASA: 96, PREDIO: 240, COMERCIAL: 280, INDUSTRIAL: 620 }[kind]);   // sem área: volume genérico da tipologia
  return {
    w, d, floors,
    floorsDeclared: floorsIn,
    floorsKnown: floorsIn !== null,
    floorsExtra: floorsIn !== null && floorsIn > MAX_FLOORS ? floorsIn - MAX_FLOORS : 0,
    hasArea: drawn !== null,
    areaProj, areaTotal, areaTerreno: num(input.areaTerreno),
    areaProjSource: projIn !== null ? 'informada' : areaProj !== null ? 'media' : null,
    typology: input.typology ?? null,
    standard: input.standard ?? null,
    // faixa de desenho (só casa): 'eco', 'medio', 'alto' ou null quando a pessoa não declarou o padrão
    tier: (input.typology ?? 'CASA') !== 'CASA' ? null : HIGH_STANDARD.includes(input.standard) ? 'alto' : MID_STANDARD.includes(input.standard) ? 'medio' : LOW_STANDARD.includes(input.standard) ? 'eco' : null,
    modern: (input.typology ?? 'CASA') === 'CASA' && HIGH_STANDARD.includes(input.standard),
    layers: layers.filter((l) => l !== 'terreno'),
    foundationOnly, work, extendRatio,
    programa, desenho,   // obra montada pelos ambientes ("Ainda não sei" a área)
    schedule: (input.services ?? []).includes('ORCAMENTO'),        // Orçamento e cronograma: a montagem vira linha do tempo
    xray: work === 'reform' || layers.includes('compatibilizacao'),   // a casca fica translúcida para mostrar o que está dentro
    terrain, hasBuilding,
    kind, shed, mezz,
    roofFrame: layers.includes('estrutura') && !foundationOnly && (kind === 'INDUSTRIAL' || ((input.typology ?? 'CASA') === 'CASA' && floors <= 3 && !HIGH_STANDARD.includes(input.standard))),
    pitched: kind === 'INDUSTRIAL' || ((input.typology ?? 'CASA') === 'CASA' && floors <= 3 && !HIGH_STANDARD.includes(input.standard)),
  };
}

// Ambientes da ampliação, com o nome e a medida da mesma tabela da tela.
const itensDaParteNova = (v) => {
  const L = AMB.itensDe(v, 'novo', (id) => AMB.nomeNovo(v.tipo, id), (id) => (v.tipo === 'predio' && id === 'apto' ? areaDoApto(v) : itemDe(v.tipo, 'novo', id).m2));
  const p = programaDoTipo(v.tipo, 'novo').aberto; const t = p?.tam.find(([k]) => k === v.tam); return t ? [{ key: 'novo-livre-1', tipo: 'livre', nome: v.tipo === 'loja' ? 'Salão novo' : 'Área nova', a: t[2] }, ...L] : L;
};

// Gera as peças. Cada peça: { shape, mat, layer, floor, order, anim, name, p:[x,y,z] (centro), s:[sx,sy,sz], axis? }.
export function generate(spec) {
  const parts = [];
  const { w, d, floors } = spec;
  const lay = new Set(spec.layers);
  let nx = Math.max(1, Math.min(MAX_BAYS, Math.round(w / SPAN)));
  let nz = Math.max(1, Math.min(MAX_BAYS, Math.round(d / SPAN)));
  // obra montada pelos ambientes: `pl` é a planta da casa; `ed`, a do prédio, da loja ou do galpão. null: segue como sempre
  const pl = spec.desenho && spec.kind === 'CASA' && floors <= 2 ? AMB.plantaDaCasa(spec.desenho.qtd, { w, d, floors, alto: spec.modern }) : null;
  const pe = spec.desenho && spec.kind !== 'CASA' ? AMB.plantaDoEdificio(spec.desenho, { w, d, floors }) : null;
  const ed = pe ? { ...pe, resposta: spec.desenho } : null;
  let xs = lin(-w / 2 + PIL / 2, w / 2 - PIL / 2, nx);
  let zs = lin(-d / 2 + PIL / 2, d / 2 - PIL / 2, nz);
  if (pl) { ({ xs, zs } = AMB.eixosDaCasa(pl, xs, zs)); nz = zs.length - 1; }
  if (ed?.xs) { xs = [xs[0], ...ed.xs, xs[nx]]; zs = [zs[0], ...ed.zs, zs[nz]]; nx = xs.length - 1; nz = zs.length - 1; }
  const top = BASE_Y + floors * FH;                         // topo da laje de cobertura
  // R03: medidas fixas de desenho (pilar, parede, esquadria, porta) não cabem em áreas muito pequenas; a peça que
  // resultaria com dimensão não positiva ou não finita é OMITIDA (nunca desenhada torta, nunca redimensionada).
  const fits = (o) => o.s.every((v) => Number.isFinite(v) && v > 0) && o.p.every(Number.isFinite);
  const add = (o) => { if (fits(o)) parts.push(o); return o; };
  const box = (mat, layer, floor, order, name, p, s, anim = 'grow') => add({ shape: 'box', mat, layer, floor, order, anim, name, p, s });
  const live = (o) => { o.keep = true; return o; };     // R2: a peça é a mesma com ou sem o serviço; só o material muda
  const cyl = (mat, layer, floor, order, name, p, r, len, axis = 'y', anim = 'grow') => add({ shape: 'cyl', mat, layer, floor, order, anim, name, p, s: [r, len, r], axis });
  const dims = { w, d, top, height: top, nx, nz, xs, zs };
  if (!spec.hasBuilding) return { parts, dims: { ...dims, height: 0.5 }, stages: [] };

  // ---- R2 (B4): sobrado de padrão Alto, com três vãos ou mais: o térreo recua no lado da piscina (direita) e vira varanda
  // coberta pelo pavimento de cima. A projeção (lajes) continua com a área informada; só a parede do térreo entra.
  const RECUO = 1.5;

  // ---- vão da escada (só com mais de um pavimento e se couber) ----
  const stairW = 2.7;
  const stairL = 8 * 0.28 + 1.15;
  const bay = xs[nx] - xs[nx - 1];
  const deepEnough = zs[1] - zs[0] >= stairL + 0.4;
  // A escada cabe no vão original quando há profundidade e largura livres.
  const keepsStair = !deepEnough || bay < stairW + 0.5 || bay >= stairW + 0.5 + RECUO;
  // Mesmo cálculo da divisória do térreo: a porta deixa um trecho positivo à direita.
  const partitionEnd = xs[nx] - RECUO - WALL;
  const doorStart = xs[nx - 1] + (partitionEnd - xs[nx - 1]) * 0.62;
  const recess = !pl && spec.typology === 'CASA' && spec.modern && spec.floorsKnown && floors === 2
    && nx >= 3 && bay >= 2 * RECUO && keepsStair && partitionEnd - doorStart - 0.9 > 0 ? RECUO : 0;
  let hole = null;
  if (pl || ed) hole = floors > 1 && !spec.shed ? AMB.vaoDaEscada(pl ?? ed, { parede: WALL }) : null;
  else if (floors > 1 && !spec.shed && xs[nx] - xs[nx - 1] >= stairW + 0.5 + recess && zs[1] - zs[0] >= stairL + 0.4) {
    const hx1 = xs[nx] - 0.35 - recess;   // R2 (B4): com varanda, a escada fica dentro da parte fechada
    const hz0 = zs[0] + 0.35;
    hole = { x0: hx1 - stairW, x1: hx1, z0: hz0, z1: hz0 + stairL };
  }

  // ordem de montagem: fundação 0 · por pavimento f: pilares 10+3f, vigas 11+3f, laje 12+3f · vedações 40+f · cobertura 50 · instalações 55+
  const oPil = (f) => 10 + 3 * f;
  const oVig = (f) => 11 + 3 * f;
  const oLaje = (f) => 9 + 3 * f;          // a laje do piso f fecha o pavimento f-1 (f=0: contrapiso, antes dos pilares)
  const oWall = (f) => 40 + f;
  const O_ROOF = 50;
  const O_INST = { hidrossanitario: 55, drenagem: 56, eletrica: 57, incendio: 59, gas: 61 };

  // ---- lajes (sempre: são o volume) ----
  for (let f = 0; f <= floors; f += 1) {
    const y = BASE_Y + f * FH - SLAB / 2;
    const name = f === 0 ? 'Piso térreo' : f === floors ? 'Laje de cobertura' : 'Laje';
    if (spec.shed && f > 0) continue;                              // galpão: vão livre até a cobertura metálica
    if (hole && f > 0 && f < floors) {
      const o = oLaje(f);
      box('laje', 'volume', f, o, name, [(-w / 2 + hole.x0) / 2, y, 0], [hole.x0 + w / 2, SLAB, d], 'drop');
      box('laje', 'volume', f, o, name, [(hole.x1 + w / 2) / 2, y, 0], [w / 2 - hole.x1, SLAB, d], 'drop');
      box('laje', 'volume', f, o, name, [(hole.x0 + hole.x1) / 2, y, (-d / 2 + hole.z0) / 2], [hole.x1 - hole.x0, SLAB, hole.z0 + d / 2], 'drop');
      box('laje', 'volume', f, o, name, [(hole.x0 + hole.x1) / 2, y, (hole.z1 + d / 2) / 2], [hole.x1 - hole.x0, SLAB, d / 2 - hole.z1], 'drop');
    } else { const sl = box('laje', 'volume', f, oLaje(f), name, [0, y, 0], [w, SLAB, d], 'drop'); if (f === floors) sl.roof = true; }
  }

  // ---- estrutura ----
  if (lay.has('estrutura')) {
    for (const x of xs) for (const z of zs) {
      box('fundacao', 'estrutura', -1, 0, 'Sapata', [x, -1.0, z], [1.1, 0.4, 1.1], 'drop');
      box('concreto', 'estrutura', -1, 1, 'Arranque do pilar', [x, (-0.8 + BASE_Y - SLAB) / 2, z], [PIL, BASE_Y - SLAB + 0.8, PIL]);
    }
    for (const z of zs) box('fundacao', 'estrutura', -1, 2, 'Viga baldrame', [0, -0.2, z], [w - PIL, 0.4, 0.2], 'drop');
    for (const x of xs) box('fundacao', 'estrutura', -1, 2, 'Viga baldrame', [x, -0.2, 0], [0.2, 0.4, d - PIL], 'drop');
    for (let f = 0; f < (spec.foundationOnly ? 0 : floors); f += 1) {
      const y0 = BASE_Y + f * FH;
      const hP = FH - SLAB;
      xs.forEach((x, i) => zs.forEach((z, j) => box('concreto', 'estrutura', f, oPil(f) + (i + j) * 0.03, 'Pilar', [x, y0 + hP / 2, z], [PIL, hP, PIL])));
      const yB = y0 + FH - SLAB - (BEAM_H - SLAB) / 2;
      for (const z of zs) box('concreto', 'estrutura', f, oVig(f), 'Viga', [0, yB, z], [w - PIL, BEAM_H - SLAB, BEAM_W], 'drop');
      for (const x of xs) box('concreto', 'estrutura', f, oVig(f) + 0.3, 'Viga', [x, yB, 0], [BEAM_W, BEAM_H - SLAB, d - PIL], 'drop');
    }
  }

  // padrão fora da casa: o Econômico simplifica a fachada; o Alto abre mais vidro e ganha revestimento. Médio ou sem resposta: como sempre foi
  const rico = spec.kind !== 'CASA' && spec.standard === 'Alto'; const pobre = spec.kind !== 'CASA' && spec.standard === 'Econômico';
  const garagemNaFrente = (a, b) => !!ed && ed.pavimentos[0].comodos.some((r) => r.tipo === 'garagem' && r.z1 > d / 2 - 0.05 && r.x0 < (a + b) / 2 && r.x1 > (a + b) / 2);

  // ---- vedações externas com aberturas (volume) ----
  const hW = FH - SLAB;                                           // pé-direito de desenho
  const arq = lay.has('arquitetura');
  // Pintura: a cor só aparece com Arquitetura (sem ela, a maquete fica branca). O corpo e o destaque mudam com a tipologia
  // e, na casa, com o padrão. As peças são as mesmas nos dois estados: a cena só troca a cor, em passada de rolo.
  const PAINT = {
    PREDIO: ['tinta_fendi', 'tinta_azul'], COMERCIAL: ['tinta_gelo', 'tinta_azul'], INDUSTRIAL: ['tinta_gelo', 'tinta_petroleo'],
    eco: ['tinta_palha', 'tinta_terracota'], medio: ['tinta_areia', 'tinta_salvia'], alto: ['tinta_fendi', 'tinta_fendi'], casa: ['tinta_areia', 'tinta_terracota'],
  };
  const [wm, am] = arq ? PAINT[spec.kind !== 'CASA' ? spec.kind : spec.tier ?? 'casa'] : ['parede', 'parede'];
  // onde entra o destaque: galpão, barrado no térreo; loja, na platibanda; casa e prédio, na coluna da porta
  const band = (f, doorCol = false) => ((spec.kind === 'INDUSTRIAL' ? f === 0 : spec.kind === 'COMERCIAL' ? false : doorCol) ? am : wm);
  const facade = (f, fixed, a0, a1, alongX, withOpening, door, big = false, pm = wm) => {
    const y0 = BASE_Y + f * FH;
    const len = a1 - a0;
    const mid = (a0 + a1) / 2;
    const at = (a, y, sa, sy, mat = pm, name = 'Parede', th = WALL, layer = 'volume', order = oWall(f)) => {
      const o = alongX ? box(mat, layer, f, order, name, [a, y, fixed], [sa, sy, th]) : box(mat, layer, f, order, name, [fixed, y, a], [th, sy, sa]);
      if (mat === pm) o.keep = true;                               // parede: a mesma peça com ou sem pintura
      return o;
    };
    if (!withOpening || len < 1.6) { at(mid, y0 + hW / 2, len, hW); return; }
    const curtain = big === 'curtain';
    const wide = big === 'wide';                                   // padrão médio: janela mais larga, peitoril normal
    const balcony = big === 'balcony';                             // prédio: porta-janela que abre para a sacada
    const ribbon = big === 'ribbon';                               // loja: janela em fita no andar de cima
    const high = big === 'high';                                   // janela alta: banheiro, depósito
    const eco = spec.tier === 'eco';                               // padrão econômico: janela menor
    const ow = door ? (spec.modern ? 1.2 : 0.95) : balcony ? Math.min(3.2, len - 1.0) : ribbon ? len - 0.36 : high ? Math.min(1.1, len * 0.3) : curtain ? len - 0.5 : wide ? Math.min(2.8, len * 0.65) : big ? Math.min(3.8, len * 0.8) : eco ? Math.min(1.2, len * 0.4) : Math.min(2.0, len * 0.5);
    const sill = door ? 0 : balcony ? 0.02 : ribbon ? 1.05 : high ? 1.75 : curtain ? 0.06 : wide ? 0.9 : big ? 0.25 : eco ? 1.1 : 1.0;
    const head = door ? (spec.modern ? 2.6 : 2.15) : balcony ? 2.35 : ribbon ? 2.2 : high ? 2.35 : curtain ? hW - 0.06 : wide ? 2.15 : big ? 2.45 : 2.15;
    const side = (len - ow) / 2;
    at(a0 + side / 2, y0 + hW / 2, side, hW);
    at(a1 - side / 2, y0 + hW / 2, side, hW);
    if (sill > 0) at(mid, y0 + sill / 2, ow, sill);
    at(mid, y0 + (head + hW) / 2, ow, hW - head);
    if (door) live(at(mid, y0 + head / 2, ow, head, arq ? 'porta' : 'neutro', 'Porta', 0.05, arq ? 'arquitetura' : 'volume', oWall(f) + 0.5));
    else at(mid, y0 + (sill + head) / 2, ow, head - sill, 'vidro', curtain ? 'Pele de vidro' : balcony ? 'Porta-janela' : ribbon ? 'Janela em fita' : high ? 'Janela alta' : 'Janela', 0.04, 'volume', oWall(f) + 0.5);
    if (curtain) for (const k of [-1, 1]) at(mid + (k * ow) / 6, y0 + (sill + head) / 2, 0.06, head - sill, 'esquadria', 'Esquadria', 0.09, 'volume', oWall(f) + 0.6);
  };
  const doorBay = pl ? AMB.vaoDaPorta(pl, xs) : ed?.nucleo ? xs.findIndex((x) => Math.abs(x + ed.nucleo) < 0.02) : Math.floor(nx / 2);
  const glazedBay = doorBay + 1 < nx ? doorBay + 1 : -1;                  // vão com pele de vidro, ao lado da porta (só no estilo moderno)
  if (pl) AMB.comodosNaCasa({ spec, pl, parts, box, facade, band, xs, zs, w, d, hW, oWall, BASE_Y, FH, WALL, doorBay, hole });
  else for (let f = 0; f < floors; f += 1) {
    for (let i = 0; i < nx; i += 1) {
      const isDoor = i === doorBay;
      const open = !spec.modern || !isDoor || f === 0;          // moderno: acima da porta o pano é cego (recebe o revestimento)
      const K = spec.kind;
      const a1 = f === 0 && recess && i === nx - 1 ? xs[nx] - recess : xs[i + 1];   // R2 (B4): último vão do térreo termina na varanda
      const style = K === 'COMERCIAL' ? (f === 0 ? (pobre ? true : 'curtain') : rico ? 'curtain' : 'ribbon') : K === 'PREDIO' ? (f === 0 ? (rico && !garagemNaFrente(xs[i], a1) ? 'curtain' : 'wide') : ed && isDoor ? 'wide' : pobre ? 'wide' : rico ? 'curtain' : 'balcony') : K === 'INDUSTRIAL' ? (rico && f === 1 && isDoor ? 'curtain' : 'wide')
        : !spec.modern ? (spec.tier === 'medio' ? 'wide' : false) : (i === glazedBay && f < 2 ? 'curtain' : true);
      const dock = K === 'INDUSTRIAL' && f === 0 && !isDoor;       // galpão: o pano do térreo é cego e recebe o portão
      const pb = band(f);                                          // fundos e laterais
      facade(f, d / 2 - WALL / 2, xs[i], a1, true, open && !dock, f === 0 && isDoor, style, band(f, isDoor));
      const zb = -d / 2 + WALL / 2;
      if (K === 'PREDIO') {
        // fundos do prédio: no primeiro vão, a prumada de banheiros (janela alta); nos demais, duas janelas de dormitório
        if (ed) facade(f, zb, xs[i], a1, true, true, false, i === doorBay ? 'high' : f === 0 ? 'high' : 'wide', pb);
        else if (i === 0) facade(f, zb, xs[i], a1, true, true, false, 'high', pb);
        else { const m = (xs[i] + a1) / 2; facade(f, zb, xs[i], m, true, true, false, false, pb); facade(f, zb, m, a1, true, true, false, false, pb); }
      } else if (K === 'COMERCIAL') facade(f, zb, xs[i], a1, true, true, f === 0 && i === 0, 'high', pb);   // fundos da loja: porta de serviço e janelas de depósito
      else facade(f, zb, xs[i], a1, true, !(K === 'INDUSTRIAL' && f === 0), false, K === 'CASA' ? spec.modern : 'wide', pb);
    }
    for (let j = 0; j < nz; j += 1) {
      const KK = spec.kind;
      const blind = (KK === 'INDUSTRIAL' && f === 0) || KK === 'COMERCIAL';   // galpão: térreo cego; loja de rua: laterais na divisa
      const all = KK !== 'CASA';
      if (KK === 'PREDIO' && ed) {
        // laterais: uma janela por ambiente; nos trechos dos banheiros, janela alta
        const m = (zs[j] + zs[j + 1]) / 2; const r = (x) => ed.pavimentos[Math.min(f, 1)].comodos.find((q) => q.tipo !== 'corredor' && (x < 0 ? q.x0 < -w / 2 + 0.05 : q.x1 > w / 2 - 0.05) && m > q.z0 && m < q.z1);
        for (const s of [-1, 1]) { const q = r(s); facade(f, s * (w / 2 - WALL / 2), zs[j], zs[j + 1], false, true, false, !q || q.tipo === 'banheiro' || q.tipo === 'garagem' ? 'high' : 'wide', band(f)); }
      } else if (KK === 'PREDIO') {
        // laterais do prédio: duas janelas de dormitório por vão
        const m = (zs[j] + zs[j + 1]) / 2;
        for (const fx of [-w / 2 + WALL / 2, w / 2 - WALL / 2]) { facade(f, fx, zs[j], m, false, true, false, false, band(f)); facade(f, fx, m, zs[j + 1], false, true, false, false, band(f)); }
      } else {
        const sty = all ? 'wide' : false;
        facade(f, -w / 2 + WALL / 2, zs[j], zs[j + 1], false, !blind && (all || j % 2 === 0), false, sty, band(f));
        facade(f, w / 2 - WALL / 2 - (f === 0 ? recess : 0), zs[j], zs[j + 1], false, !blind && (all || j % 2 === 1 || nz === 1), false, sty, band(f));
      }
    }
  }

  if (ed) AMB.ambientesNoEdificio({ spec, pl: ed, parts, box, w, d, hW, oWall, BASE_Y, FH, WALL, hole, entrada: (xs[doorBay] + xs[doorBay + 1]) / 2 });

  // ---- arquitetura: divisórias internas, portas e escada (só quando o serviço foi escolhido) ----
  if (lay.has('arquitetura') || pl || ed) {
    const zc = nz >= 2 ? zs[Math.round(nz / 2)] : r2(d * 0.12);
    if (!pl && !ed) for (let f = 0; f < floors; f += 1) {
      const y0 = BASE_Y + f * FH;
      for (let i = 0; i < nx; i += 1) {
        const a0 = xs[i]; const a1 = f === 0 && recess && i === nx - 1 ? xs[nx] - recess - WALL : xs[i + 1];   // R2 (B4): divisória não atravessa a varanda
        if (hole && i === nx - 1 && zc < hole.z1 + 0.2) continue;
        const g0 = a0 + (a1 - a0) * 0.62;
        box('parede', 'arquitetura', f, oWall(f) + 0.2, 'Divisória', [(a0 + g0) / 2, y0 + hW / 2, zc], [g0 - a0, hW, 0.1]);
        box('parede', 'arquitetura', f, oWall(f) + 0.2, 'Divisória', [(g0 + 0.9 + a1) / 2, y0 + hW / 2, zc], [a1 - g0 - 0.9, hW, 0.1]);
        box('parede', 'arquitetura', f, oWall(f) + 0.2, 'Divisória', [g0 + 0.45, y0 + (2.15 + hW) / 2, zc], [0.9, hW - 2.15, 0.1]);
      }
      for (let i = 1; i < nx; i += 1) {
        if (hole && i === nx - 1) continue;
        const zb = -d / 2 + WALL;
        box('parede', 'arquitetura', f, oWall(f) + 0.3, 'Divisória', [xs[i], y0 + hW / 2, (zb + zc) / 2], [0.1, hW, zc - zb]);
      }
    }
    if (hole && (pl || ed)) AMB.escadaDaCasa({ hole, box, floors, FH, BASE_Y, oWall });
    else if (hole) {
      const rise = FH / 16;
      for (let f = 0; f < floors - 1; f += 1) {
        const y0 = BASE_Y + f * FH;
        for (let i = 0; i < 8; i += 1) {
          box('escada', 'arquitetura', f, oWall(f) + 0.6 + i * 0.02, 'Escada', [hole.x0 + 0.65, y0 + (i + 1) * rise - 0.09, hole.z0 + (i + 0.5) * 0.28], [1.2, 0.18, 0.28], 'drop');
          box('escada', 'arquitetura', f, oWall(f) + 0.8 + i * 0.02, 'Escada', [hole.x1 - 0.65, y0 + (9 + i) * rise - 0.09, hole.z0 + 8 * 0.28 - (i + 0.5) * 0.28], [1.2, 0.18, 0.28], 'drop');
        }
        box('escada', 'arquitetura', f, oWall(f) + 0.78, 'Patamar', [(hole.x0 + hole.x1) / 2, y0 + 8.5 * rise - 0.09, hole.z0 + 8 * 0.28 + 0.55], [hole.x1 - hole.x0 - 0.1, 0.18, 1.1], 'drop');
      }
    }
  }

  // ---- cobertura (volume) ----
  let roofH = 0;
  if (spec.pitched) {
    const ov = spec.tier === 'eco' ? 0.35 : 0.6;                   // econômico: beiral curto e telhado mais baixo
    roofH = r2(Math.min(3.5, (d / 2 + ov) * (spec.kind === 'INDUSTRIAL' ? 0.16 : spec.tier === 'eco' ? 0.28 : 0.36)));
    add({ shape: 'gable', mat: 'telhado', layer: 'volume', floor: floors, order: O_ROOF, anim: 'drop', name: 'Telhado', roof: true, p: [0, top, 0], s: [w + 2 * ov, roofH, d + 2 * ov] });
  } else if (spec.modern && floors === 1) {
    roofH = 0.28;                                                   // térrea moderna: laje plana em balanço
    box('concreto', 'volume', floors, O_ROOF, 'Laje em balanço', [0, top + roofH / 2, 0.45], [w + 1.2, roofH, d + 1.9], 'drop').roof = true;   // R2: 1,4 m na frente, 0,6 m nas laterais, 0,5 m nos fundos
  } else {
    roofH = spec.modern ? 0.6 : 1.1;
    const y = top + roofH / 2;
    const pl = spec.kind === 'COMERCIAL' ? am : wm;                 // loja: a platibanda é a faixa de cor da fachada
    live(box(pl, 'volume', floors, O_ROOF, 'Platibanda', [0, y, d / 2 - WALL / 2], [w, roofH, WALL])).roof = true;
    live(box(pl, 'volume', floors, O_ROOF, 'Platibanda', [0, y, -d / 2 + WALL / 2], [w, roofH, WALL])).roof = true;
    live(box(pl, 'volume', floors, O_ROOF, 'Platibanda', [-w / 2 + WALL / 2, y, 0], [WALL, roofH, d - 2 * WALL])).roof = true;
    live(box(pl, 'volume', floors, O_ROOF, 'Platibanda', [w / 2 - WALL / 2, y, 0], [WALL, roofH, d - 2 * WALL])).roof = true;
  }

  // ---- estrutura da cobertura inclinada (regra do manual CMHC, via CraftBot: a inclinação decide o sistema) ----
  // 1:3 ou mais: tesoura com linha (tirante) e pendural, em madeira. Abaixo de 1:3: sem tirante; a cumeeira apoia em
  // pontaletes (casa econômica) ou o pórtico metálico vence o vão (galpão). As terças correm sobre as pernas.
  if (lay.has('estrutura') && spec.pitched && !spec.foundationOnly && roofH > 0) {
    const ov = spec.tier === 'eco' ? 0.35 : 0.6;
    const half = d / 2 + ov;
    const th = Math.atan2(roofH, half);
    const L = Math.hypot(half, roofH) - 0.1;
    const steel = spec.kind === 'INDUSTRIAL';
    const mat = steel ? 'esquadria' : 'madeira';
    const hS = steel ? 0.3 : 0.16; const bS = steel ? 0.14 : 0.08;
    const tied = roofH / half >= 1 / 3;
    const oT = O_ROOF - 0.6;
    const dropY = hS / 2 + 0.06;                                   // a perna fica logo abaixo do plano do telhado
    xs.forEach((x, i) => {
      for (const s of [1, -1]) add({ shape: 'box', mat, layer: 'estrutura', floor: floors, order: oT + i * 0.02, anim: 'drop', name: steel ? 'Viga do pórtico' : 'Perna da tesoura', p: [x, top + roofH / 2 - dropY, (s * half) / 2], s: [bS, hS, L], rx: s * th });
      if (tied) {
        box(mat, 'estrutura', floors, oT - 0.1 + i * 0.02, 'Linha da tesoura', [x, top + 0.09, 0], [bS, 0.16, d - 0.1], 'drop');
        box(mat, 'estrutura', floors, oT + 0.05 + i * 0.02, 'Pendural', [x, top + (roofH - 0.3) / 2 + 0.1, 0], [bS, roofH - 0.3, bS]);
      } else if (!steel) box(mat, 'estrutura', floors, oT + 0.05 + i * 0.02, 'Pontalete', [x, top + (roofH - 0.3) / 2, 0], [bS, roofH - 0.3, bS]);
    });
    box(mat, 'estrutura', floors, oT + 0.2, 'Cumeeira', [0, top + roofH - dropY - hS / 2 - 0.02, 0], [w + 2 * ov - 0.2, 0.16, bS], 'drop');
    const nT = steel ? 3 : 1;
    for (let k = 1; k <= nT; k += 1) for (const s of [1, -1]) {
      const t = k / (nT + 1);
      box(mat, 'estrutura', floors, oT + 0.3, 'Terça', [0, top + roofH * (1 - t) - 0.05, s * half * t], [w + 2 * ov - 0.2, 0.09, 0.07], 'drop');
    }
  }

  // ---- tipologias: o que faz um prédio, uma loja e um galpão serem reconhecidos de longe ----
  {
    const zf = d / 2;
    const dm = (xs[doorBay] + xs[doorBay + 1]) / 2;
    const dl = xs[doorBay + 1] - xs[doorBay];
    const bz = rico ? 1.9 : 1.3;                                     // balanço da sacada
    if (rico) {
      // Alto: revestimento ripado dos dois lados da entrada, do piso ao topo, e uma cobertura de entrada maior.
      // Loja: moldura na vitrine e ripado na platibanda. Prédio: pergolado no terraço. Mesma regra da cor: só com Arquitetura.
      const camada = arq ? 'arquitetura' : 'volume'; const ripa = arq ? 'madeira' : 'neutro'; const oR = oWall(0) + 0.7;
      const alt = floors * FH - SLAB; const faixa = Math.min(1.1, dl * 0.26); const nr = Math.max(2, Math.round(faixa / 0.24));
      for (const s of [-1, 1]) for (let k = 0; k < nr; k += 1) live(box(ripa, camada, 0, oR + k * 0.02, 'Revestimento ripado', [dm + s * (dl / 2 - 0.08 - (k * faixa) / nr), BASE_Y + alt / 2, zf + 0.08], [0.12, alt, 0.14]));
      if (spec.kind === 'COMERCIAL') {
        for (const s of [-1, 1]) live(box(arq ? 'pedra' : 'neutro', camada, 0, oR, 'Moldura da vitrine', [s * (w / 2 + 0.1), BASE_Y + (hW + 0.1) / 2, zf + 0.85], [0.3, hW + 0.1, 1.7]));
        const yr = BASE_Y + floors * FH + 0.1; for (let k = 0; k < 4; k += 1) live(box(ripa, camada, floors - 1, oR + 0.2 + k * 0.02, 'Revestimento ripado', [0, yr + k * 0.26, zf + 0.1], [w + 0.1, 0.13, 0.12]));
      }
      if (spec.kind === 'INDUSTRIAL') live(box(arq ? 'pedra' : 'neutro', camada, 0, oR + 0.3, 'Cobertura da entrada', [dm, BASE_Y + 2.75, zf + 1.1], [dl + 0.6, 0.22, 2.2]));
      if (spec.kind === 'PREDIO') {
        const pw = Math.min(w * 0.42, 6.5); const px = xs[nx] - 0.5 - pw; const pd = Math.min(d * 0.45, 4.6); const pz = zf - 0.5 - pd / 2; const yt = top + 2.5; const oT = O_ROOF + 0.35;
        for (const [x, z] of [[px, pz - pd / 2], [px + pw, pz - pd / 2], [px, pz + pd / 2], [px + pw, pz + pd / 2]]) live(box(ripa, camada, floors, oT, 'Pergolado', [x, top + 1.25, z], [0.16, 2.5, 0.16]));
        const np = Math.max(5, Math.round(pw / 0.75)); for (let k = 0; k <= np; k += 1) live(box(ripa, camada, floors, oT + 0.05 + k * 0.01, 'Pergolado', [px + (k * pw) / np, yt, pz], [0.1, 0.2, pd + 0.5]));
      }
    }
    if (spec.kind === 'PREDIO') {
      for (let f = 1; f < floors; f += 1) for (let i = 0; i < nx; i += 1) {
        if (pobre) continue;                                        // econômico: janela sem sacada
        if (ed && i === doorBay) continue;                          // o vão da escada e do hall não tem sacada
        const m = (xs[i] + xs[i + 1]) / 2; const len = xs[i + 1] - xs[i] - 0.7;
        const y0 = BASE_Y + f * FH;
        box('laje', 'volume', f, oWall(f) + 0.7, 'Sacada', [m, y0 - SLAB / 2, zf + bz / 2], [len, SLAB, bz], 'drop');
        box('vidro', 'volume', f, oWall(f) + 0.8, 'Guarda-corpo', [m, y0 + 0.5, zf + bz - 0.03], [len, 1.0, 0.05], 'pop');
      }
      if (ed && garagemNaFrente(xs[0], xs[1])) {                      // vagas cobertas: portão no primeiro vão da frente
        const L = Math.min(3.4, xs[1] - xs[0] - 0.5); box('esquadria', 'volume', 0, oWall(0) + 0.8, 'Portão da garagem', [(xs[0] + xs[1]) / 2, BASE_Y + 1.15, zf + 0.03], [L, 2.3, 0.1]);
      }
      box('concreto', 'volume', 0, O_ROOF + 0.2, 'Marquise da entrada', [dm, BASE_Y + hW - 0.05, zf + (rico ? 1.3 : 0.9)], [Math.min(rico ? 6.5 : 5, dl + (rico ? 2.4 : 1)), rico ? 0.26 : 0.16, rico ? 2.6 : 1.8], 'drop');
      live(box(am, 'volume', floors, O_ROOF + 0.3, 'Casa de máquinas', [xs[nx] - 1.9, top + 1.15, zs[0] + 1.9], [2.8, 2.3, 2.8]));
      box('piso', 'volume', -1, O_ROOF + 0.4, 'Calçada', [0, 0.02, zf + 2.6], [w + 4, 0.04, 1.8], 'drop');
    } else if (spec.kind === 'COMERCIAL') {
      box('concreto', 'volume', 0, O_ROOF + 0.2, 'Marquise', [0, BASE_Y + hW + 0.02, zf + 0.85], [w + 0.5, 0.18, 1.7], 'drop');
      box('esquadria', 'volume', 0, O_ROOF + 0.3, 'Letreiro', [0, BASE_Y + hW + 0.62, zf + 1.6], [Math.min(w * 0.55, 9), 0.9, 0.14], 'pop');
      const pd = 5.2; const pz = zf + 2.2 + pd / 2;
      box('piso', 'volume', -1, O_ROOF + 0.4, 'Estacionamento', [0, 0.02, pz], [w + 2, 0.04, pd + 1.2], 'drop');
      const nv = Math.max(2, Math.floor((w + 1) / 2.6));
      for (let i = 0; i <= nv; i += 1) box('parede', 'volume', -1, O_ROOF + 0.5 + i * 0.02, 'Vaga', [-(nv * 2.6) / 2 + i * 2.6, 0.045, pz], [0.1, 0.02, pd - 0.6], 'drop');
      for (let i = 0; i < Math.min(4, nx); i += 1) box('neutro', 'volume', floors, O_ROOF + 0.6, 'Condensadora de ar', [xs[i] + 1.4, top + 0.45, -d / 2 + 1.6], [1.0, 0.8, 0.9], 'pop');
    } else if (spec.kind === 'INDUSTRIAL') {
      for (let i = 0; i < nx; i += 1) {
        if (i === doorBay) continue;
        const m = (xs[i] + xs[i + 1]) / 2; const len = Math.min(3.8, xs[i + 1] - xs[i] - 0.9);
        box('esquadria', 'volume', 0, oWall(0) + 0.6, 'Portão de doca', [m, BASE_Y + (hW - 0.2) / 2, zf + 0.03], [len, hW - 0.2, 0.1]);
        box('concreto', 'volume', -1, O_ROOF + 0.3, 'Niveladora de doca', [m, BASE_Y / 2 + 0.3, zf + 0.9], [len + 0.4, BASE_Y + 0.6, 1.8], 'drop');
      }
      box('piso', 'volume', -1, O_ROOF + 0.4, 'Pátio de manobra', [0, 0.02, zf + 6], [w + 4, 0.04, 9], 'drop');
      if (spec.mezz) {
        // mezanino administrativo sobre o primeiro vão da frente: laje parcial, guarda-corpo e escada
        const z1 = zs[nz]; const z0 = zs[nz - 1]; const md = z1 - z0;
        const ym = BASE_Y + FH;
        box('laje', 'volume', 1, oLaje(1), 'Mezanino', [0, ym - SLAB / 2, (z0 + z1) / 2], [w - 2 * WALL, SLAB, md], 'drop');
        box('vidro', 'volume', 1, oWall(1) + 0.7, 'Guarda-corpo do mezanino', [0, ym + 0.5, z0 + 0.03], [w - 2 * WALL - 1.6, 1.0, 0.05], 'pop');
        const run = 4.2; const ang = Math.atan2(FH, run);
        add({ shape: 'box', mat: 'escada', layer: 'volume', floor: 0, order: oWall(1) + 0.75, anim: 'drop', name: 'Escada do mezanino', p: [w / 2 - WALL - 0.75, BASE_Y + FH / 2, z0 - run / 2], s: [1.1, 0.14, Math.hypot(FH, run)], rx: -ang });
      }
      box('telhado', 'volume', floors, O_ROOF + 0.3, 'Lanternim', [0, top + roofH + 0.28, 0], [w * 0.82, 0.56, 1.6], 'drop').roof = true;
    }
  }

  // ---- padrão médio: varanda coberta na entrada (no sobrado, a cobertura vira sacada) ----
  if (spec.tier === 'medio') {
    const zf = d / 2; const dp = 1.8;
    const a0 = xs[doorBay] - 0.2; const a1 = xs[doorBay + 1] + 0.2;
    const mid = (a0 + a1) / 2; const span = a1 - a0;
    const yC = BASE_Y + FH;
    const wood = arq ? 'madeira' : 'neutro';
    const lArq = arq ? 'arquitetura' : 'volume';
    box('piso', 'volume', -1, O_ROOF + 0.2, 'Piso da varanda', [mid, 0.075, zf + dp / 2], [span, 0.15, dp], 'drop');
    box('laje', 'volume', 0, O_ROOF - 0.5, 'Cobertura da varanda', [mid, yC - 0.08, zf + dp / 2], [span, 0.16, dp], 'drop');
    for (const x of [a0 + 0.1, a1 - 0.1]) live(box(wood, lArq, 0, O_ROOF - 0.55, 'Pilar da varanda', [x, (0.15 + yC - 0.16) / 2, zf + dp - 0.1], [0.16, yC - 0.16 - 0.15, 0.16]));
    if (floors >= 2) {
      live(box(wm, 'volume', 1, O_ROOF - 0.2, 'Guarda-corpo', [mid, yC + 0.5, zf + dp - 0.05], [span, 1.0, 0.1]));
      for (const x of [a0 + 0.05, a1 - 0.05]) live(box(wm, 'volume', 1, O_ROOF - 0.2, 'Guarda-corpo', [x, yC + 0.5, zf + (dp - 0.1) / 2], [0.1, 1.0, dp - 0.1]));
    }
  }

  // ---- estilo moderno (casa de padrão alto): revestimento, pórtico de entrada e piscina ----
  // As cores só aparecem quando o serviço correspondente foi escolhido; sem ele a peça fica neutra.
  let pool = null;
  if (spec.modern) {
    const F2 = Math.min(floors, 2);
    const hAll = F2 * FH - SLAB;
    const zf = d / 2;
    const wood = arq ? 'madeira' : 'neutro';
    const lArq = arq ? 'arquitetura' : 'volume';
    {
      // revestimento na coluna da porta, do piso ao topo do segundo pavimento
      const a0 = xs[doorBay] + PIL / 2; const a1 = xs[doorBay + 1] - PIL / 2;
      const mid = (a0 + a1) / 2; const dw = 1.2; const dh = 2.6;
      const stone = arq ? 'pedra' : 'neutro';
      const cw = Math.min(a1 - a0, dw + 1.8);                       // R2: faixa de 0,9 m de cada lado da porta (antes, o vão inteiro)
      const side = (cw - dw) / 2;
      live(box(stone, lArq, 0, oWall(0) + 0.7, 'Revestimento', [mid - cw / 2 + side / 2, BASE_Y + hAll / 2, zf + 0.04], [side, hAll, 0.08]));
      live(box(stone, lArq, 0, oWall(0) + 0.7, 'Revestimento', [mid + cw / 2 - side / 2, BASE_Y + hAll / 2, zf + 0.04], [side, hAll, 0.08]));
      live(box(stone, lArq, 0, oWall(0) + 0.7, 'Revestimento', [mid, BASE_Y + (dh + hAll) / 2, zf + 0.04], [dw, hAll - dh, 0.08]));
      box('piso', 'volume', -1, O_ROOF + 0.2, 'Caminho de entrada', [mid, 0.02, zf + 2.3], [1.8, 0.04, 2.8], 'drop');
    }
    if (floors >= 2) {
      // moldura branca envolvendo a porta e a pele de vidro, rente ao topo da platibanda
      const last = glazedBay >= 0 ? glazedBay : doorBay;
      const px0 = xs[doorBay] - 0.2; const px1 = xs[last + 1] + 0.2;
      const hp = BASE_Y + F2 * FH + (floors === 2 ? 0.6 : 0);
      const dp = 0.9; const tp = 0.32;
      box('parede', 'volume', 0, O_ROOF - 0.6, 'Pórtico', [px0 + tp / 2, hp / 2, zf + dp / 2], [tp, hp, dp]);
      box('parede', 'volume', 0, O_ROOF - 0.6, 'Pórtico', [px1 - tp / 2, hp / 2, zf + dp / 2], [tp, hp, dp]);
      box('parede', 'volume', 0, O_ROOF - 0.4, 'Pórtico', [(px0 + px1) / 2, hp - tp / 2, zf + dp / 2], [px1 - px0 - 2 * tp, tp, dp], 'drop');
      live(box(wood, lArq, 0, O_ROOF - 0.3, 'Forro do pórtico', [(px0 + px1) / 2, hp - tp - 0.03, zf + dp / 2], [px1 - px0 - 2 * tp, 0.06, dp - 0.06], 'drop'));
      // garagem coberta à esquerda da porta, com terraço e pergolado em cima
      if (doorBay >= 1) {
        const gx0 = -w / 2; const gx1 = px0;
        const span = gx1 - gx0; const gm = (gx0 + gx1) / 2; const cd = 2.6;
        const yT = BASE_Y + FH;                                     // piso do terraço
        box('laje', 'volume', 0, O_ROOF - 0.5, 'Marquise da garagem', [gm, yT - 0.1, zf + cd / 2], [span, 0.2, cd], 'drop');
        live(box(wm, 'volume', 0, O_ROOF - 0.55, 'Parede da garagem', [gx0 + 0.12, (yT - 0.2) / 2, zf + cd / 2], [0.24, yT - 0.2, cd]));
        box('vidro', 'volume', 1, O_ROOF - 0.2, 'Guarda-corpo', [gm, yT + 0.5, zf + cd - 0.04], [span - 0.1, 1.0, 0.04]);
        const yP = BASE_Y + 2 * FH - 0.09;                           // R2: eixo das ripas
        const nR = Math.max(3, Math.round(span / 0.55));
        live(box(wood, lArq, 1, O_ROOF - 0.15, 'Pergolado', [gx0 + 0.09, yT + (FH - 0.34) / 2, zf + cd - 0.09], [0.18, FH - 0.34, 0.18]));
        live(box(wood, lArq, 1, O_ROOF - 0.12, 'Pergolado', [gm, yP - 0.17, zf + cd - 0.09], [span, 0.16, 0.14], 'drop'));
        for (let i = 0; i < nR; i += 1) live(box(wood, lArq, 1, O_ROOF - 0.1 + i * 0.02, 'Pergolado', [gx0 + (span * (i + 0.5)) / nR, yP, zf + cd / 2], [0.09, 0.16, cd], 'drop'));
        box('piso', 'volume', -1, O_ROOF + 0.2, 'Piso da garagem', [gm, 0.02, zf + (cd + 1.6) / 2], [span - 0.3, 0.04, cd + 1.6], 'drop');
      }
    }
    const pl = r2(Math.min(7, Math.max(3.5, d * 0.55)));          // comprimento (ao longo da profundidade)
    const pb = 3.4;                                                // largura
    pool = { x: w / 2 + 2.0 + pb / 2, z: -d / 2 + pl / 2 + 0.4, w: pb, d: pl };
    if (lay.has('hidrossanitario')) {
      const o = O_INST.hidrossanitario + 1.5;
      // R2 (B2): deck elevado em moldura; a água fica abaixo da borda e o fundo escuro dá a profundidade (o chão é opaco em y = 0)
      const hd = 0.4; const bd = 0.8;
      box('deck', 'hidrossanitario', -1, o, 'Deck da piscina', [pool.x, hd / 2, pool.z - pl / 2 - bd / 2], [pb + 2 * bd, hd, bd], 'drop');
      box('deck', 'hidrossanitario', -1, o, 'Deck da piscina', [pool.x, hd / 2, pool.z + pl / 2 + bd / 2], [pb + 2 * bd, hd, bd], 'drop');
      box('deck', 'hidrossanitario', -1, o, 'Deck da piscina', [pool.x - pb / 2 - bd / 2, hd / 2, pool.z], [bd, hd, pl], 'drop');
      box('deck', 'hidrossanitario', -1, o, 'Deck da piscina', [pool.x + pb / 2 + bd / 2, hd / 2, pool.z], [bd, hd, pl], 'drop');
      box('fundo', 'hidrossanitario', -1, o + 0.2, 'Fundo da piscina', [pool.x, 0.03, pool.z], [pb, 0.06, pl], 'drop');
      box('agua', 'hidrossanitario', -1, o + 0.3, 'Piscina', [pool.x, hd - 0.12, pool.z], [pb, 0.04, pl], 'drop');
      cyl('reservatorio', 'hidrossanitario', -1, o + 0.5, 'Filtro da piscina', [w / 2 + 0.7, 0.45, pool.z - pl / 2 - 0.1], 0.26, 0.7, 'y', 'pop');
      cyl('af', 'hidrossanitario', -1, o + 0.6, 'Tubulação da piscina', [(w / 2 + 0.7 + pool.x - pb / 2) / 2, 0.16, pool.z - pl / 2 - 0.1], 0.05, pool.x - pb / 2 - (w / 2 + 0.7) + 0.6, 'x');
    } else {
      add({ shape: 'box', mat: 'fantasma', layer: 'volume', floor: -1, order: O_ROOF, anim: 'drop', name: 'Piscina', p: [pool.x, 0.06, pool.z], s: [pb, 0.08, pl] });
    }
  }

  // ---- R2 (B3): vegetação ilustrativa ao redor da casa, sem medida. Só casa; nunca edifício nem terraplanagem. ----
  // Posições fixas de desenho: lado esquerdo e fundos, e arbustos na frente à direita; longe da garagem, do caminho,
  // da varanda, da piscina e do balanço da laje da térrea.
  const flora = (spec.typology ?? 'CASA') === 'CASA' && !spec.terrain;
  if (flora) {
    const veg = (name, x, z, dm, h) => add({ shape: 'arvore', mat: 'arvore', layer: 'volume', floor: -1, order: O_ROOF + 0.6, anim: 'pop', name, p: [x, h / 2, z], s: [dm, h, dm] });
    if (spec.work !== 'extend') veg('Árvore', -w / 2 - 2.0, -d / 2 + 0.9, 2.4, 4.4);   // a ampliação ocupa esse lado
    veg('Árvore', -w / 2 + 1.4, -d / 2 - 2.0, 2.8, 5.0);
    veg('Árvore', Math.min(w / 2 - 1.5, 2.5), -d / 2 - 2.1, 2.2, 3.8);
    veg('Arbusto', w / 2 + 1.1, d / 2 + 1.0, 1.2, 1.0);
    veg('Arbusto', w / 2 + 2.3, d / 2 + 0.6, 0.9, 0.8);
  }

  // núcleo hidráulico (posição de desenho): canto de fundo, à esquerda
  // montada pelos ambientes: a prumada fica dentro do primeiro banheiro
  const banho = (pl ?? ed)?.pavimentos.flatMap((p, f) => p.comodos.filter((r) => r.tipo === 'banheiro' || r.tipo === 'bsuite').map((r) => ({ ...r, f }))).sort((a, b) => b.f - a.f)[0] ?? null;
  const wx = banho ? Math.max(xs[0] + 0.35, banho.x0 + 0.25) : xs[0] + 0.7;
  const wz = banho ? Math.max(zs[0] + 0.3, banho.z0 + 0.25) : zs[0] + 0.55;
  const bayX = banho ? Math.max(2.6, banho.x1 - banho.x0 + 0.9) : xs[1] - xs[0];

  // ---- hidrossanitário ----
  if (lay.has('hidrossanitario')) {
    const o = O_INST.hidrossanitario;
    const L = 'hidrossanitario';
    const run = Math.max(1.2, Math.min(3.2, bayX - 1.4));
    if (spec.modern && floors === 1) cyl('reservatorio', L, floors, o, 'Reservatório', [wx + 0.9, top + 0.28 + 0.22, wz + 0.9], 0.6, 0.44);
    else if (spec.modern) cyl('reservatorio', L, floors, o, 'Reservatório', [wx + 0.9, top + 0.22, wz + 0.9], 0.75, 0.44);
    else if (spec.pitched) {
      // telhado de duas águas: o reservatório fica sob a cumeeira, dentro do telhado (aparece no raio-X e no corte)
      const hR = Math.max(0.4, Math.min(1.3, roofH - 0.5));
      cyl('reservatorio', L, floors, o, 'Reservatório', [wx + 0.9, top + hR / 2, 0], 0.7, hR);
    } else cyl('reservatorio', L, floors, o, 'Reservatório', [wx + 0.9, top + 0.75, wz + 0.9], 0.8, 1.3);
    for (let f = 0; f < floors; f += 1) {
      const y0 = BASE_Y + f * FH;
      cyl('af', L, f, o + 0.2, 'Coluna de água fria', [wx, y0 + FH / 2, wz], 0.055, FH);
      cyl('af', L, f, o + 0.4, 'Ramal de água fria', [wx + run / 2, y0 + 2.55, wz], 0.045, run, 'x');
      cyl('af', L, f, o + 0.5, 'Ponto de água', [wx + run * 0.5, y0 + 1.85, wz], 0.045, 1.4);
      cyl('af', L, f, o + 0.5, 'Ponto de água', [wx + run, y0 + 1.55, wz], 0.045, 2.0);
      cyl('es', L, f, o + 0.6, 'Tubo de queda (esgoto)', [wx + 0.35, y0 + FH / 2, wz + 0.35], 0.085, FH);
      cyl('es', L, f, o + 0.8, 'Ramal de esgoto', [wx + 0.35 + run / 2, y0 - SLAB - 0.22, wz + 0.35], 0.07, run, 'x');
      cyl('es', L, f, o + 0.9, 'Ponto de esgoto', [wx + 0.35 + run * 0.5, y0 - 0.14, wz + 0.35], 0.06, 0.44);
      cyl('es', L, f, o + 0.9, 'Ponto de esgoto', [wx + 0.35 + run, y0 - 0.14, wz + 0.35], 0.06, 0.44);
    }
    cyl('es', L, floors, o + 1, 'Ventilação', [wx + 0.35, top + 0.5, wz + 0.35], 0.05, 1.0);
    const zOut = d / 2 + 1.6;
    cyl('es', L, -1, o + 1.2, 'Subcoletor', [wx + 0.35, -0.55, (wz + 0.35 + zOut) / 2], 0.09, zOut - wz - 0.35, 'z');
    cyl('es', L, -1, o + 1.1, 'Tubo de queda (esgoto)', [wx + 0.35, (BASE_Y - 0.55) / 2, wz + 0.35], 0.085, BASE_Y + 0.55);
    box('fundacao', L, -1, o + 1.3, 'Caixa de inspeção', [wx + 0.35, -0.45, zOut], [0.7, 0.7, 0.7]);
  }

  // ---- drenagem pluvial: calha, condutores verticais, caixas de areia e coletor até a frente do lote ----
  if (lay.has('drenagem')) {
    const L = 'drenagem';
    const o = O_INST.drenagem;
    const P = 'pluvial';
    let yTop = top;
    let drops = [];
    if (spec.pitched) {
      const ov = spec.tier === 'eco' ? 0.35 : 0.6;
      const zc = d / 2 + ov + 0.08;
      for (const s of [1, -1]) {
        box(P, L, floors, o, 'Calha', [0, top + 0.02, s * zc], [w + 2 * ov, 0.14, 0.18], 'drop');
        drops.push([-(w / 2 + ov - 0.12), s * zc], [w / 2 + ov - 0.12, s * zc]);
      }
    } else if (spec.modern && floors === 1) {
      yTop = top + roofH;
      const zb = 0.45 - (d + 1.9) / 2 + 0.14;
      box(P, L, floors, o, 'Calha', [0, yTop + 0.06, zb], [w + 1.2, 0.12, 0.22], 'drop');
      drops = [[-(w / 2 + 0.1), zb], [w / 2 + 0.1, zb]];
    } else {
      const zb = -d / 2 + WALL + 0.14;
      box(P, L, floors, o, 'Calha de platibanda', [0, top + 0.07, zb], [w - 2 * WALL, 0.14, 0.24], 'drop');
      for (const x of [-w / 4, w / 4]) cyl(P, L, floors, o + 0.1, 'Ralo da cobertura', [x, top + 0.04, d / 4], 0.16, 0.08, 'y', 'pop');
      drops = [[-(w / 2 + 0.09), -d / 2 + 0.35], [w / 2 + 0.09, -d / 2 + 0.35]];
    }
    const zOut = d / 2 + 1.6;
    const xOut = -(w / 2 + 0.9);
    for (const [x, z] of drops) {
      cyl(P, L, -1, o + 0.3, 'Condutor vertical', [x, (yTop - 0.5) / 2, z], 0.07, yTop + 0.5);
      box('fundacao', L, -1, o + 0.6, 'Caixa de areia', [x, -0.4, z], [0.6, 0.6, 0.6]);
      // cada caixa segue por baixo do piso até a frente do lote
      const xr = x < 0 ? xOut : w / 2 + 0.9;
      if (Math.abs(xr - x) > 0.3) cyl(P, L, -1, o + 0.8, 'Coletor pluvial', [(x + xr) / 2, -0.55, z], 0.07, Math.abs(xr - x), 'x');
      cyl(P, L, -1, o + 0.9, 'Coletor pluvial', [xr, -0.55, (z + zOut) / 2], 0.08, zOut - z, 'z');
    }
    cyl(P, L, -1, o + 1.1, 'Coletor pluvial', [0, -0.55, zOut], 0.09, w + 1.8, 'x');
    box('esquadria', L, -1, o + 1.2, 'Grelha de piso', [(xs[doorBay] + xs[doorBay + 1]) / 2, 0.03, d / 2 + 1.3], [Math.min(2.2, xs[doorBay + 1] - xs[doorBay]), 0.05, 0.22], 'drop');
    box('fundacao', L, -1, o + 1.3, 'Caixa de ligação pluvial', [w / 2 + 0.9, -0.4, zOut], [0.7, 0.7, 0.7]);
  }

  let novo = null;
  // ---- ampliação: volume novo de um pavimento, encostado na lateral esquerda (ilustrativo; a proporção segue as áreas) ----
  if (lay.has('ampliacao') && !spec.programa?.aguardaNovo) {   // enquanto a pessoa ainda diz o que existe hoje, só a obra de hoje aparece
    const L = 'ampliacao';
    const o = O_ROOF + 1;
    const itens = spec.programa?.novo ? itensDaParteNova(spec.programa.novo) : null;
    // parte nova montada pelos ambientes: o volume tem a área deles; senão, a proporção entre as áreas informadas
    const ad = r2(Math.max(3, itens ? Math.min(d * 0.94, Math.max(d * 0.55, Math.sqrt(spec.programa.areaNova) * 1.15)) : d * 0.72));
    const aw = itens ? r2(Math.max(2.4, Math.min(w * 1.1, spec.programa.areaNova / ad))) : r2(Math.max(2.6, Math.min(w * 0.7, w * (spec.extendRatio ?? 0.3) * 1.4)));
    const x0 = -w / 2 - aw; const xc = x0 + aw / 2; const zc = -d / 2 + ad / 2;
    const hA = FH - SLAB;
    box('novo', L, 0, o, 'Piso novo', [xc, BASE_Y - SLAB / 2, zc], [aw, SLAB, ad], 'drop');
    box('novo', L, 0, o + 0.3, 'Parede nova', [x0 + WALL / 2, BASE_Y + hA / 2, zc], [WALL, hA, ad]);
    box('novo', L, 0, o + 0.3, 'Parede nova', [xc, BASE_Y + hA / 2, zc - ad / 2 + WALL / 2], [aw, hA, WALL]);
    // frente com vão de janela: dois panos e a verga
    const zf = zc + ad / 2 - WALL / 2; const vw = Math.min(1.6, aw - 1.2);
    box('novo', L, 0, o + 0.4, 'Parede nova', [x0 + (aw - vw) / 4, BASE_Y + hA / 2, zf], [(aw - vw) / 2, hA, WALL]);
    box('novo', L, 0, o + 0.4, 'Parede nova', [x0 + aw - (aw - vw) / 4, BASE_Y + hA / 2, zf], [(aw - vw) / 2, hA, WALL]);
    box('novo', L, 0, o + 0.45, 'Parede nova', [xc, BASE_Y + 0.5, zf], [vw, 1.0, WALL]);
    box('novo', L, 0, o + 0.45, 'Parede nova', [xc, BASE_Y + hA - 0.2, zf], [vw, 0.4, WALL]);
    box('vidro', L, 0, o + 0.5, 'Janela nova', [xc, BASE_Y + 1.0 + (hA - 1.4) / 2, zf], [vw, hA - 1.4, 0.05], 'pop');
    box('novo', L, 1, o + 0.7, 'Laje nova', [xc, BASE_Y + FH - SLAB / 2, zc], [aw + 0.3, SLAB, ad + 0.3], 'drop').roof = true;
    if (itens) { const cx = { x0: x0 + WALL, x1: -w / 2, z0: zc - ad / 2 + WALL, z1: zc + ad / 2 - WALL }; novo = { ...AMB.plantaNova(spec.programa.novo, itens, cx), x0 }; AMB.ambientesNovos({ spec, novo, parts, box, ...cx, BASE_Y, hW: hA, o: o + 0.5, layer: L }); }
  }

  // ---- reforma: os ambientes que mudam ficam marcados por dentro (a casca fica translúcida na cena) ----
  if (lay.has('reforma') && !(spec.programa?.reforma && (pl || ed))) {   // montada pelos ambientes: os pisos já marcam o que muda
    const L = 'reforma';
    const o = O_ROOF + 1;
    const x0 = xs[0] + PIL / 2; const x1 = xs[1] - PIL / 2;
    const z0 = zs[0] + PIL / 2; const z1 = zs[1] - PIL / 2;
    const hA = FH - SLAB;
    box('novo', L, 0, o, 'Ambiente em reforma', [(x0 + x1) / 2, BASE_Y + 0.03, (z0 + z1) / 2], [x1 - x0, 0.06, z1 - z0], 'drop');
    box('novo', L, 0, o + 0.3, 'Parede nova', [x1, BASE_Y + hA / 2, (z0 + z1) / 2], [0.12, hA, z1 - z0]);
    box('novo', L, 0, o + 0.4, 'Parede nova', [(x0 + x1) / 2, BASE_Y + hA / 2, z1], [(x1 - x0) * 0.55, hA, 0.12]);
  }

  // ---- compatibilização: pontos em que uma instalação cruza a estrutura (ilustrativos) ----
  if (lay.has('compatibilizacao')) {
    const L = 'compatibilizacao';
    const o = 63;
    for (let f = 0; f < floors; f += 1) {
      const yB = BASE_Y + f * FH + FH - SLAB - (BEAM_H - SLAB) / 2;
      const pts = [[wx + 0.35, zs[0]], [xs[Math.min(1, nx)], 0], [xs[doorBay] + 0.5, zs[nz]]];
      pts.forEach(([x, z], i) => box('conflito', L, f, o + f * 0.3 + i * 0.1, 'Interferência a resolver', [x, yB, z], [0.46, 0.46, 0.46], 'pop'));
    }
  }

  // ---- elétrica ----
  if (lay.has('eletrica')) {
    const o = O_INST.eletrica;
    const L = 'eletrica';
    const qx = xs[doorBay] + 0.5;
    const qz = d / 2 - WALL - 0.08;
    const cx = xs.slice(0, -1).map((x, i) => (x + xs[i + 1]) / 2);
    const cz = zs.slice(0, -1).map((z, j) => (z + zs[j + 1]) / 2);
    for (let f = 0; f < floors; f += 1) {
      const y0 = BASE_Y + f * FH;
      const yc = y0 + FH - SLAB - 0.06;
      box('eletrica', L, f, o, 'Quadro de distribuição', [qx, y0 + 1.5, qz], [0.42, 0.6, 0.12]);
      cyl('eletrica', L, f, o + 0.1, 'Prumada elétrica', [qx, y0 + FH / 2, qz], 0.035, FH);
      cyl('eletrica', L, f, o + 0.3, 'Eletroduto', [qx, yc, (qz + cz[0]) / 2], 0.028, qz - cz[0], 'z');
      for (const z of cz) if (cx.length > 1) cyl('eletrica', L, f, o + 0.5, 'Eletroduto', [(cx[0] + cx[cx.length - 1]) / 2, yc, z], 0.028, cx[cx.length - 1] - cx[0], 'x');
      const xq = cx.reduce((a, b) => (Math.abs(b - qx) < Math.abs(a - qx) ? b : a));
      cyl('eletrica', L, f, o + 0.4, 'Eletroduto', [(qx + xq) / 2, yc, cz[0]], 0.028, Math.abs(qx - xq) || 0.01, 'x');
      for (const z of cz) for (const x of cx) cyl('luz', L, f, o + 0.7, 'Ponto de luz', [x, yc, z], 0.16, 0.07, 'y', 'pop');
    }
  }

  // ---- incêndio ----
  if (lay.has('incendio')) {
    const o = O_INST.incendio;
    const L = 'incendio';
    const hx = hole ? hole.x0 - 0.4 : xs[nx] - 0.6;
    const hz = zs[0] + 0.3;
    for (let f = 0; f < floors; f += 1) {
      const y0 = BASE_Y + f * FH;
      cyl('incendio', L, f, o, 'Coluna de incêndio', [hx, y0 + FH / 2, hz], 0.075, FH);
      box('incendio', L, f, o + 0.3, 'Abrigo de hidrante', [hx - 0.55, y0 + 1.25, hz - 0.02], [0.65, 0.9, 0.22]);
      cyl('incendio', L, f, o + 0.5, 'Extintor', [xs[doorBay] + 1.9, y0 + 0.45, d / 2 - WALL - 0.2], 0.1, 0.5, 'y', 'pop');
      cyl('incendio', L, f, o + 0.5, 'Extintor', [xs[0] + 0.5, y0 + 0.45, zs[nz] - 0.6], 0.1, 0.5, 'y', 'pop');
    }
  }

  // ---- gás ----
  if (lay.has('gas')) {
    const o = O_INST.gas;
    const L = 'gas';
    const gx = w / 2 + 0.12;
    const gz = zs[nz] - Math.min(2.2, d * 0.3);
    box('fundacao', L, -1, o, 'Abrigo da central de GLP', [w / 2 + 0.75, 0.05, gz], [1.2, 0.1, 1.1], 'drop');
    cyl('gas', L, -1, o + 0.1, 'Central de GLP', [w / 2 + 0.55, 0.55, gz - 0.22], 0.19, 0.9, 'y', 'pop');
    cyl('gas', L, -1, o + 0.1, 'Central de GLP', [w / 2 + 0.95, 0.55, gz + 0.22], 0.19, 0.9, 'y', 'pop');
    for (let f = 0; f < floors; f += 1) {
      const y0 = BASE_Y + f * FH;
      cyl('gas', L, f, o + 0.3, 'Prumada de gás', [gx, y0 + FH / 2, gz], 0.04, FH);
      cyl('gas', L, f, o + 0.5, 'Ramal de gás', [gx - 0.75, y0 + 0.55, gz], 0.035, 1.5, 'x');
      cyl('gas', L, f, o + 0.6, 'Ponto de gás', [gx - 1.5, y0 + 0.55, gz], 0.08, 0.12, 'x', 'pop');
    }
  }

  const stages = [
    { id: 'fundacao', label: 'Fundação', at: 0 },
    { id: 'estrutura', label: 'Estrutura e lajes', at: 9 },
    { id: 'vedacoes', label: 'Vedações', at: 40 },
    { id: 'cobertura', label: 'Cobertura', at: O_ROOF },
    { id: 'instalacoes', label: 'Instalações', at: 55 },
  ].filter((s) => parts.some((p) => p.order >= s.at && p.order < s.at + (s.id === 'estrutura' ? 31 : s.id === 'instalacoes' ? 10 : 9.99)));
  const frontOf = { PREDIO: 3.6, COMERCIAL: 8.4, INDUSTRIAL: 10.6 }[spec.kind];
  return { parts, dims: { ...dims, novo, height: top + roofH + (spec.kind === 'PREDIO' ? 2.4 : spec.kind === 'INDUSTRIAL' ? 0.6 : 0), roofH, hole, pl: pl ?? ed, pool, flora, recess, front: frontOf ?? (spec.modern ? 3.0 : spec.tier === 'medio' ? 2.0 : 0) }, stages };
}

// ---- câmera: menor distância para a caixa (w,h,d) centrada no alvo caber no quadro. Mesmo método do fitDistance vigente. ----
const rad = (a) => (a * Math.PI) / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const n = Math.hypot(...v); return n < 1e-9 ? [1, 0, 0] : v.map((x) => x / n); };
export function cameraBasis(az, el) {
  const a = rad(az); const e = rad(el);
  const f = [-Math.sin(a) * Math.cos(e), -Math.sin(e), -Math.cos(a) * Math.cos(e)];
  const r = unit(cross(f, Math.abs(Math.sin(e)) > 0.999 ? [0, 0, -1] : [0, 1, 0]));
  return { f, r, u: cross(r, f) };
}
export function fitBox(box, { az, el, fovDeg = 30, aspect = 1.6, band = 0.2, margin = 0.9 }) {
  const { f, r, u } = cameraBasis(az, el);
  const tanV = Math.tan(rad(fovDeg) / 2);
  const tanH = tanV * aspect;
  const mV = margin * (1 - band);
  let dist = 0;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const c = [(sx * box.w) / 2, (sy * box.h) / 2, (sz * box.d) / 2];
    const zf = dot(c, f);
    dist = Math.max(dist, Math.abs(dot(c, r)) / (margin * tanH) - zf, Math.abs(dot(c, u)) / (mV * tanV) - zf);
  }
  return dist;
}

// Texto equivalente (leitor de tela): só o que a pessoa informou e o que está desenhado.
// R04: indicação contextual da circulação. Só em Corte e Planta, só com Arquitetura escolhida (sem ela a escada falta
// por serviço desmarcado, não por geometria), só com pavimentos informados > 1 e só quando o gerador não abriu o vão.
export function circulationNote(spec, dims, view) {
  if (view !== 'corte' && view !== 'planta') return null;
  if (!spec || !spec.hasBuilding || !spec.floorsKnown || spec.floors < 2) return null;
  if (!(spec.layers || []).includes('arquitetura')) return null;
  return dims && dims.hole ? null : CIRCULATION_NOTE;
}

export function describe(spec) {
  if (!spec.hasBuilding) return 'Maquete ilustrativa do terreno.';
  // R03: acima do limite de desenho, o texto diz quantos foram informados e quantos estão representados.
  const pav = !spec.floorsKnown ? 'volume genérico'
    : spec.floorsExtra ? `${spec.floorsDeclared} pavimentos informados, ${spec.floors} representados`
      : `${spec.floors} ${spec.floors === 1 ? 'pavimento' : 'pavimentos'}`;
  const names = [...spec.layers, ...(spec.terrain ? ['terreno'] : [])].map((l) => LAYER_LABEL[l]);
  return `Maquete ilustrativa: ${pav}${names.length ? `, com ${names.join(', ')}` : ''}.`;
}

// Escala gráfica: comprimento "redondo" (m) que ocupa perto de `targetPx` na tela, dado metros por pixel.
export function scaleBar(metersPerPx, targetPx = 80) {
  const raw = metersPerPx * targetPx;
  const steps = [0.5, 1, 2, 5, 10, 20, 50, 100];
  const m = steps.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a));
  return { meters: m, px: m / metersPerPx };
}

// Nome de cada cômodo do pavimento e onde ele fica (vazio quando a casa não foi montada pelos cômodos).
export const roomLabels = (dims, f) => (!AMB ? [] : [...AMB.nomesDosComodos(dims.pl, f, { BASE_Y, FH }), ...(f === 0 && dims.novo ? AMB.nomesDosComodos({ pavimentos: [dims.novo] }, 0, { BASE_Y, FH }) : [])]);
