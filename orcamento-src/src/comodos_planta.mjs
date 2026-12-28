// Arruma os cômodos DENTRO da casa que a maquete já desenha: mesma largura, mesma profundidade, mesmos pavimentos.
// Uma faixa na frente, um corredor e uma faixa atrás. PURO. Ilustrativo: é para enxergar a casa, não é projeto.
import { COMODOS, CASA } from './comodos.mjs';

const HALL = 1.05;
const LARG = { quarto: 2.4, suite: 3.2, banheiro: 1.25, sala: 3.0, cozinha: 1.8, lavanderia: 1.3, gourmet: 2.4, garagem: 2.4, escritorio: 2.0, lavabo: 1.0, closet: 1.2, deposito: 1.0, escada: 2.0, hall: 1.0 };
const PEQUENO = ['banheiro', 'lavanderia', 'closet', 'deposito'];
const PORFORA = ['closet', 'lavanderia'];               // abrem para o quarto ou para o quintal: não precisam do corredor
const COMPRIDO = [...PEQUENO, 'garagem'];
// caixa de escada: dois lances de 1 m e patamar. Em faixa funda ela corre para o fundo; em faixa rasa, ao longo da fachada.
export const ESCADA = { lance: 1.0, piso: 0.27, patamar: 0.95, folga: 0.1 };
const EL = 8 * ESCADA.piso + ESCADA.patamar; const EW = 2 * ESCADA.lance + ESCADA.folga;
const DE_PE = { w: EW + 0.5, fundo: EL + 0.22 }; const DEITADA = { w: EL + 0.5, fundo: EW + 0.24 };
const r3 = (v) => Math.round(v * 1000) / 1000;
const soma = (rs) => rs.reduce((s, r) => s + r.a, 0);

function cada(qtd, m2) {
  const out = [];
  for (const c of COMODOS) for (let i = 1; i <= (qtd[c.id] ?? 0); i += 1) {
    const nome = qtd[c.id] > 1 ? `${c.um} ${i}` : c.um;
    if (c.id === 'suite') {
      // o banheiro da suíte fica DENTRO do retângulo dela, no canto de fora
      out.push({ key: `suite-${i}`, tipo: 'suite', nome, andar: 1, a: m2.suite, com: { key: `bsuite-${i}`, tipo: 'bsuite', nome: '', a: Math.min(4, m2.suite * 0.25) } });
    } else out.push({ key: `${c.id}-${i}`, tipo: c.id, nome, andar: c.andar, a: m2[c.id] });
  }
  // o lavabo ocupa um canto da sala, junto do corredor
  const sala = out.find((r) => r.tipo === 'sala'); const lav = out.findIndex((r) => r.tipo === 'lavabo');
  if (sala && lav >= 0) { const [l] = out.splice(lav, 1); sala.com = l; sala.a += l.a; }
  return out;
}

// Sobrado: a casa tem a mesma projeção nos dois pavimentos; quem pode trocar de andar equilibra a conta.
function reparte(rs) {
  const area = (l) => soma(l);
  const de = (t) => rs.filter((r) => r.tipo === t);
  const q = de('quarto'), b = de('banheiro'), e = de('escritorio');
  const suites = de('suite').length;
  let best = null;
  for (let iq = 0; iq <= Math.max(0, q.length - (suites ? 0 : 1)); iq += 1) for (let ib = 0; ib <= Math.max(0, b.length - (suites ? 0 : 1)); ib += 1) for (let ie = 0; ie <= e.length; ie += 1) {
    const desce = new Set([...q.slice(q.length - iq), ...b.slice(b.length - ib)]); const sobe = new Set(e.slice(0, ie));
    const t = rs.filter((r) => desce.has(r) || (!r.andar && !sobe.has(r))); const c = rs.filter((r) => !t.includes(r));
    const at = area(t), ac = area(c);
    const custo = Math.abs(at - ac) / (at + ac) * 100 + iq * 4 + ib * 2 + ie * 2 + (c.length < 2 ? 20 : 0);
    if (!best || custo < best.custo) best = { custo, t, c };
  }
  return [best.t, best.c];
}

const forma = (a, D, tipo) => {
  const w = a / D; const falta = Math.max(0, LARG[tipo] - w); const r = Math.max(w / D, D / w);
  return falta * falta * 40 + Math.max(0, r - (PEQUENO.includes(tipo) ? 2.6 : COMPRIDO.includes(tipo) ? 2.1 : 1.45)) ** 2 * Math.min(a, 12) * 0.5;
};
function ordenaFundo(B) {
  const de = (...t) => B.filter((r) => t.includes(r.tipo));
  const qs = de('quarto'); const bs = de('banheiro'); const mix = [];
  qs.forEach((x, i) => { mix.push(x); if (bs[i] && i < qs.length - 1) mix.push(bs[i]); });
  mix.push(...bs.slice(Math.max(0, qs.length - 1)));
  const cl = de('closet');
  const su = de('suite').flatMap((x) => [...cl.splice(0, 1), x]);
  return [...de('garagem'), ...de('hall'), ...de('sala', 'cozinha', 'gourmet'), ...su, ...cl, ...mix, ...de('escritorio'), ...de('lavabo'), ...de('deposito'), ...de('lavanderia')];
}
const ORDEM = ['garagem', 'quarto', 'escritorio', 'sala', 'cozinha', 'deposito', 'lavanderia', 'gourmet'];
// em faixa funda, dois cômodos pequenos vizinhos dividem a mesma coluna
function colunas(rs, D, s) {
  if (D < 3.2) return rs.map((r) => [r]);
  const out = [];
  for (const r of rs) {
    const u = out[out.length - 1];
    if (u && u.length === 1 && PEQUENO.includes(r.tipo) && PEQUENO.includes(u[0].tipo) && (r.a * s) / D < 1.7 && (u[0].a * s) / D < 1.7 && PORFORA.includes(r.tipo) !== PORFORA.includes(u[0].tipo)) { if (PORFORA.includes(r.tipo)) u.push(r); else u.unshift(r); } else out.push([r]);
  }
  return out;
}
const custoCol = (col, D, s) => {
  const A = soma(col) * s; const w = A / D;
  return col.length === 1 ? forma(A, D, col[0].tipo) : col.reduce((c, r) => c + forma(r.a * s, (r.a * s) / w, r.tipo) * 0.6 + Math.max(0, LARG[r.tipo] - (r.a * s) / w) ** 2 * 30, 0.4);
};

// `folga`: segunda tentativa, para sobrado pequeno ou com muitas vagas. A faixa de trás ganha a fundura mínima (a da escada) e cada
// faixa se ajusta sozinha à largura; andar com os quartos todos na frente ganha um hall ao lado da escada, no lugar do corredor.
function andar(rs, W, D, caixa, folga = false) {
  const tem = (t) => rs.some((r) => r.tipo === t);
  const social = tem('sala');
  const flex = rs.filter((r) => ['escritorio', 'lavanderia', 'deposito', 'lavabo'].includes(r.tipo) || (!social && r.tipo === 'banheiro'));
  const quartos = rs.filter((r) => r.tipo === 'quarto'); const suites = rs.filter((r) => r.tipo === 'suite');
  let best = null;
  for (let mask = 0; mask < 2 ** flex.length; mask += 1) for (let q = 0; q <= Math.min(social ? 2 : 4, quartos.length); q += 1) for (let su = 0; su <= (social ? 0 : suites.length); su += 1) for (let cz = 0; cz <= (social ? 1 : 0); cz += 1) for (const HL of social || folga ? [HALL, 0] : [HALL]) {
    const We = caixa ? caixa.w : 0;
    const nf = new Set(quartos.slice(quartos.length - q));
    suites.slice(suites.length - su).forEach((x) => nf.add(x));
    flex.forEach((r, i) => { if (mask & (1 << i)) nf.add(r); });
    const F0 = rs.filter((r) => nf.has(r) || ['garagem', 'sala'].includes(r.tipo) || (['cozinha', 'gourmet'].includes(r.tipo) && !cz));
    const B0 = rs.filter((r) => !F0.includes(r));
    if (folga && !social && !B0.length && caixa && F0.length) B0.push({ key: 'hall', tipo: 'hall', nome: '', a: 4 });
    if (!F0.length || (!B0.length && !We)) continue;
    const F = social ? [...F0].sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo) || (a.key < b.key ? -1 : 1)) : ordenaFundo(F0);
    const B = ordenaFundo(B0);
    const Wb = W - We;
    // sem corredor, só quando tudo o que fica atrás abre direto para a sala ou a cozinha
    if (!HL && B0.some((r) => !['hall', 'cozinha', 'gourmet', 'lavanderia', 'escritorio', 'deposito'].includes(r.tipo))) continue;
    const s = (D - HL) / (soma(F) / W + soma(B) / Wb);
    let DF = (soma(F) * s) / W; let DB = B.length ? (soma(B) * s) / Wb : 0; let sF = s; let sB = s;
    if (folga && B.length) { DB = Math.min(Math.max(DB, caixa ? Math.min(caixa.fundo, D * 0.5) : 2), Math.max(1.7, D - HL - 2)); DF = D - HL - DB; sF = (DF * W) / soma(F); sB = (DB * Wb) / soma(B); }
    if (DF < 1.6 || DB < 1.7) continue;
    const cF = colunas(F, DF, sF); const cB = colunas(B, DB, sB);
    let c = (HL ? 0 : social ? 3 : 30) + q * (social ? 5 : 0) + cz * 6 + (caixa ? (DB < caixa.fundo ? 60 : 0) + (DB < 2.05 ? 400 : 0) + caixa.w : 0);
    for (const k of cF) c += custoCol(k, DF, sF);
    for (const k of cB) c += custoCol(k, DB, sB);
    if (!best || c < best.c) best = { c, cF, cB, DF, DB, sF, sB, HL, We };
  }
  if (!best) return null;
  const { cF, cB, DF, DB, sF, sB, HL, We } = best;
  const out = []; const zc = D / 2 - DF;
  const faixa = (cols, z0, z1, frente) => {
    let x = -W / 2; const dep = z1 - z0; const s = frente ? sF : sB;
    for (const col of cols) {
      const w = (soma(col) * s) / dep; let z = frente ? z0 : z1;
      col.forEach((r, i) => {
        const h = (r.a * s) / w; const a = frente ? z : z - h; z = frente ? z + h : z - h;
        out.push({ ...r, x0: r3(x), x1: r3(x + w), z0: r3(a), z1: r3(a + h), frente, noHall: i === 0, fora: i === col.length - 1 });
      });
      x += w;
    }
  };
  faixa(cF, zc, D / 2, true); faixa(cB, -D / 2, -D / 2 + DB, false);
  if (We) out.push({ key: 'escada', tipo: 'escada', nome: 'Escada', x0: r3(W / 2 - We), x1: r3(W / 2), z0: r3(-D / 2), z1: r3(-D / 2 + DB), frente: false, noHall: true, fora: true });
  // cômodo dentro de cômodo: banheiro da suíte (canto de fora) e lavabo (canto da sala, junto do corredor)
  for (const r of [...out]) {
    if (!r.com) continue;
    const s = r.frente ? sF : sB; const L = r.x1 - r.x0; const P = r.z1 - r.z0; const wet = r.com.tipo === 'bsuite';
    const bw = Math.min(L * 0.5, Math.max(1.25, (r.com.a * s) / Math.min(P, 2.6))); const bd = Math.min(P, Math.max(1.3, (r.com.a * s) / bw));
    const x0 = wet ? r.x1 - bw : r.x0; const fora = wet; const z0 = r.frente === fora ? r.z1 - bd : r.z0;
    out.push({ ...r.com, dentro: r.key, frente: r.frente, x0: r3(x0), x1: r3(x0 + bw), z0: r3(z0), z1: r3(z0 + bd), noHall: !wet, fora });
    r.com = { x0: r3(x0), x1: r3(x0 + bw), z0: r3(z0), z1: r3(z0 + bd) };
  }
  return { c: best.c, w: W, d: D, hall: HL ? { z0: r3(zc - HL), z1: r3(zc) } : social ? null : { z0: r3(zc), z1: r3(zc), solto: true }, meio: r3(zc), comodos: out };
}

// Casa térrea de padrão alto: em vez de duas faixas, duas alas. À esquerda, a ala íntima, com o corredor; à direita, a ala
// social inteira aberta, da frente ao fundo, voltada para a piscina. Sala, cozinha e área gourmet não têm parede entre si.
function alas(rs, W, D) {
  const lista = rs.map((r) => ({ ...r })); const sala = lista.find((r) => r.tipo === 'sala'); const coz = lista.find((r) => r.tipo === 'cozinha'); if (!sala || !coz) return null;
  if (sala.com) { lista.push({ ...sala.com, key: sala.com.key }); sala.a -= sala.com.a; delete sala.com; }
  const go = lista.find((r) => r.tipo === 'gourmet'); const lav = lista.find((r) => r.tipo === 'lavanderia');
  const fundo = [lav, coz, go].filter(Boolean); const dir = [sala, ...fundo]; const esq = lista.filter((r) => !dir.includes(r));
  const As = soma(dir); const Al = soma(esq); if (!Al) return null;
  const Ws = (As * W * (D - HALL)) / (D * (Al + As) - As * HALL); const Wl = W - Ws; if (Ws < 4 || Wl < 3) return null;
  const e = andar(esq, Wl, D, null); if (!e?.hall || e.c > 45) return null;
  const zm = (e.hall.z0 + e.hall.z1) / 2; const Df = D / 2 - zm; const Db = D / 2 + zm; if (Df < 3 || Db < 2.5) return null;
  const dx = -W / 2 + Wl / 2; const xb = -W / 2 + Wl; const mv = (r) => ({ ...r, x0: r3(r.x0 + dx), x1: r3(r.x1 + dx), ...(r.com ? { com: { ...r.com, x0: r3(r.com.x0 + dx), x1: r3(r.com.x1 + dx) } } : {}) });
  const out = e.comodos.map(mv); for (const r of out) if (r.tipo === 'lavabo') r.solto = true;
  out.push({ ...sala, grupo: 'social', x0: r3(xb), x1: r3(W / 2), z0: r3(zm), z1: r3(D / 2), frente: true, noHall: false, fora: true });
  const T = soma(fundo); let x = xb;
  for (const r of fundo) { const l = r === lav ? Math.max(1.7, (Ws * r.a) / T) : ((W / 2 - x) * r.a) / soma(fundo.slice(fundo.indexOf(r))); out.push({ ...r, ...(r === lav ? {} : { grupo: 'social' }), x0: r3(x), x1: r3(x + l), z0: r3(-D / 2), z1: r3(zm), frente: false, noHall: false, fora: true }); x += l; }
  return { c: e.c, w: W, d: D, hall: { ...e.hall, x1: r3(xb) }, meio: e.meio, comodos: out, alas: true };
}

const memo = new Map();
// { pavimentos: [{ hall, comodos }] } ou null quando os cômodos não cabem no desenho (a maquete segue sem eles)
export function plantaDaCasa(qtd, { w, d, floors, alto = false }) {
  if (!qtd || floors > 2 || !(w > 3) || !(d > 3)) return null;
  const k = `${w}|${d}|${floors}|${alto}|${JSON.stringify(qtd)}`;
  if (memo.has(k)) return memo.get(k);
  const rs = cada(qtd, CASA.m2);
  const ls = floors === 2 ? reparte(rs) : [rs];
  // a caixa de escada é a mesma nos dois pavimentos: escolhe a posição que serve melhor à casa inteira
  let pav = null; let custo = Infinity;
  for (const folga of [false, true]) for (const caixa of pav ? [] : floors === 2 ? [DE_PE, DEITADA] : [null]) {
    const t = ls.map((l) => andar(l, w, d, caixa) ?? (folga ? andar(l, w, d, caixa, true) : null)); if (t.some((p) => !p)) continue;
    const c = t.reduce((s, p) => s + p.c, 0); if (c < custo) { custo = c; pav = t; }
  }
  if (alto && floors === 1) { const a = alas(rs, w, d); if (a) pav = [a]; }
  else if (alto && pav) for (const r of pav[0].comodos) if (['sala', 'cozinha', 'gourmet'].includes(r.tipo)) r.grupo = `social${r.frente ? 'F' : 'B'}`;   // sobrado: social integrado, sem parede entre vizinhos
  const out = pav && { pavimentos: pav };
  if (memo.size > 40) memo.clear();
  memo.set(k, out);
  return out;
}
