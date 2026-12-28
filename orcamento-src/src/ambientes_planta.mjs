// Arruma os ambientes DENTRO do prédio, da loja e do galpão que a maquete já desenha: mesma largura, mesma profundidade,
// mesmos pavimentos. A casa tem o arranjo próprio (comodos_planta.mjs). PURO. Ilustrativo: é para enxergar, não é projeto.
// Cada ambiente é um retângulo { key, tipo, nome, x0, x1, z0, z1, grupo? }. Vizinhos do mesmo `grupo` não têm parede entre si.
// `portas`: { eixo:'x'|'z', fixo, c, larg, alto? }, no meio da parede em que ficam.
import { PROGRAMAS, respostaInicial, areaDoApto } from './comodos.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
const caixa = (key, tipo, nome, x0, x1, z0, z1, extra = {}) => ({ key, tipo, nome, x0: r3(Math.min(x0, x1)), x1: r3(Math.max(x0, x1)), z0: r3(Math.min(z0, z1)), z1: r3(Math.max(z0, z1)), ...extra });
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const NOME = { sala: 'Sala', banheiro: 'Banheiro', estoque: 'Estoque', copa: 'Copa', reuniao: 'Reunião', provador: 'Provadores', vestiario: 'Vestiário', refeitorio: 'Refeitório', almoxarifado: 'Almoxarifado', salao: 'Salão de festas', academia: 'Academia' };
export const ESCADA_LOJA = { w: 3.6, d: 2.5 };

// ---- prédio ----
const PORTA = 0.8;
// Apartamento com duas fachadas (dois por andar): sala e cozinha junto do núcleo, quartos na ponta.
function aptoPassante(v, k, lado, c, w, d) {
  const q = v.qtd.quarto; const b = v.qtd.banheiro; const ax = w / 2 - c; const X = (u) => lado * (c + u);
  const us = ax * (q === 3 ? 0.42 : 0.54); const df = d * (q === 1 ? 0.5 : 0.39); const kz = lim(d * 0.28, 2.2, 3); const zf = d / 2 - df; const zb = -d / 2 + (q === 1 ? d - df - 1 : lim(d - df - 2.7, 2.6, 4.2));
  const g = `a${k}`; const R = []; const P = [];
  const add = (id, tipo, nome, u0, u1, z0, z1, e) => R.push(caixa(`${g}-${id}`, tipo, nome, X(u0), X(u1), z0, z1, { apto: k, ...e }));
  add('sala', 'sala', 'Sala', 0, us, -d / 2 + kz, d / 2, { grupo: g, frente: true });
  add('cozinha', 'cozinha', 'Cozinha', 0, us * 0.56, -d / 2, -d / 2 + kz, { grupo: g, frente: false });
  add('lavanderia', 'lavanderia', 'Serviço', us * 0.56, us, -d / 2, -d / 2 + kz, { frente: false, fora: true });
  P.push({ eixo: 'z', fixo: X(us * 0.56), c: -d / 2 + kz - 0.6, larg: 0.7 });
  const nf = q === 3 ? 2 : 1;
  for (let i = 0; i < nf; i += 1) { const u0 = us + ((ax - us) * i) / nf; const u1 = us + ((ax - us) * (i + 1)) / nf; add(`quarto${i + 1}`, 'quarto', `Quarto${q > 1 ? ` ${i + 1}` : ''}`, u0, u1, zf, d / 2, { frente: true }); P.push({ eixo: 'x', fixo: zf, c: X(i === 0 ? u0 + 0.6 : u0 + 0.6), larg: PORTA }); }
  add('hall', 'corredor', '', us, ax, zf - 1, zf, { grupo: g });
  if (q === 1) {                                                             // um quarto: banheiros no fundo da coluna de fora
    for (let i = 0; i < b; i += 1) { const u0 = us + ((ax - us) * i) / b; add(`banheiro${i + 1}`, 'banheiro', 'Banho', u0, us + ((ax - us) * (i + 1)) / b, -d / 2, zf - 1, { frente: false, fora: true }); P.push({ eixo: 'x', fixo: zf - 1, c: X(u0 + 0.6), larg: 0.7 }); }
    return { R, P };
  }
  add('hall2', 'corredor', '', us, us + 1, zb, zf - 1, { grupo: g });
  for (let i = 0; i < b; i += 1) { const L = ax - us - 1; const u0 = us + 1 + (L * i) / b; add(`banheiro${i + 1}`, 'banheiro', 'Banho', u0, us + 1 + (L * (i + 1)) / b, zb, zf - 1, { frente: false }); P.push({ eixo: 'x', fixo: zf - 1, c: X(u0 + 0.55), larg: 0.7 }); }
  add(`quarto${q}`, 'quarto', `Quarto ${q}`, us, ax, -d / 2, zb, { frente: false }); P.push({ eixo: 'x', fixo: zb, c: X(us + 0.5), larg: PORTA });
  return { R, P, us };
}
// Apartamento de canto (quatro por andar): sala com cozinha aberta junto do núcleo, quartos na fachada, banheiros atrás do corredor.
function aptoDeCanto(v, k, lado, fr, c, w, d) {
  const q = v.qtd.quarto; const b = v.qtd.banheiro; const ax = w / 2 - c; const az = d / 2; const X = (u) => lado * (c + u); const Z = (s) => fr * (az - s);
  const us = ax * (q === 3 ? 0.36 : q === 2 ? 0.4 : 0.5); const vf = az - 1 - lim(az * 0.36, 2.0, 2.8); const nf = Math.min(2, q);
  const g = `a${k}`; const R = []; const P = [];
  const add = (id, tipo, nome, u0, u1, s0, s1, e) => R.push(caixa(`${g}-${id}`, tipo, nome, X(u0), X(u1), Z(s0), Z(s1), { apto: k, frente: fr > 0, ...e }));
  add('sala', 'sala', 'Sala', 0, us, 0, az, { grupo: g });
  for (let i = 0; i < nf; i += 1) { const u0 = us + ((ax - us) * i) / nf; add(`quarto${i + 1}`, 'quarto', `Quarto${q > 1 ? ` ${i + 1}` : ''}`, u0, us + ((ax - us) * (i + 1)) / nf, 0, vf); P.push({ eixo: 'x', fixo: Z(vf), c: X(u0 + 0.6), larg: PORTA }); }
  add('hall', 'corredor', '', us, ax, vf, vf + 1, { grupo: g });
  const cel = [['cozinha', 'cozinha', 'Cozinha', 2.5], ...Array.from({ length: b }, (_, i) => [`banheiro${i + 1}`, 'banheiro', 'Banho', 1.6]), ...(q === 3 ? [['quarto3', 'quarto', 'Quarto 3', 3]] : [])];
  const T = cel.reduce((s, x) => s + x[3], 0); let u = us;
  for (const [id, tipo, nome, p] of cel) {
    const L = ((ax - us) * p) / T; add(id, tipo, nome, u, u + L, vf + 1, az, { frente: fr < 0, ...(tipo === 'cozinha' ? { grupo: g } : {}) });
    if (tipo !== 'cozinha') P.push({ eixo: 'x', fixo: Z(vf + 1), c: X(tipo === 'quarto' ? u + 0.6 : u + L / 2), larg: tipo === 'quarto' ? PORTA : 0.7 });
    u += L;
  }
  return { R, P, us };
}
function predio(v, { w, d, floors }) {
  const n = v.qtd.apto; const elev = v.qtd.elevador > 0; const nuc = PROGRAMAS.predio.nucleo + (elev ? 4 : 0);
  const cw = lim((nuc / (n * areaDoApto(v) + nuc)) * w, 2.9, 3.7); const c = cw / 2;
  const esc = 3.45; const zE = -d / 2 + esc; const lz = elev ? 1.8 : 0; const comum = { grupo: 'nucleo' };
  const nucleo = (nomeHall) => [
    caixa('escada', 'escada', 'Escada', -c, c, -d / 2, zE, { frente: false }),
    ...(elev ? [caixa('elevador', 'elevador', '', -c, -c + 1.75, zE, zE + lz), caixa('hall-e', 'hall', '', -c + 1.75, c, zE, zE + lz, comum)] : []),
    caixa('hall', 'hall', nomeHall, -c, c, zE + lz, d / 2, comum),
  ];
  const pNuc = [{ eixo: 'x', fixo: zE, c: elev ? (1.75) / 2 : 0, larg: elev ? 0.95 : 1.2, alto: 2.3 }, ...(elev ? [{ eixo: 'x', fixo: zE + lz, c: -c + 0.875, larg: 0.9 }] : [])];
  const ap = n === 4 ? [[1, -1, 1], [2, 1, 1], [3, -1, -1], [4, 1, -1]].map(([k, l, f]) => aptoDeCanto(v, k, l, f, c, w, d)) : [[1, -1], [2, 1]].map(([k, l]) => aptoPassante(v, k, l, c, w, d));
  const portaAp = n === 4 ? [[-1, 1.1], [1, 1.1], [-1, Math.max(-1.1, zE + lz + 0.6)], [1, Math.max(-1.1, zE + lz + 0.6)]] : [[-1, Math.max(0.9, zE + lz + 0.6)], [1, Math.max(0.9, zE + lz + 0.6)]];
  const tipico = { comodos: [...nucleo(''), ...ap.flatMap((a) => a.R)], portas: [...pNuc, ...portaAp.map(([l, z]) => ({ eixo: 'z', fixo: l * c, c: z, larg: 0.9 })), ...ap.flatMap((a) => a.P)], apto: true };
  // térreo: entrada, o que a pessoa escolheu e, no que sobra, vagas cobertas
  const ax = w / 2 - c; const T = []; const Pt = [...pNuc];
  for (const [id, l] of [['salao', -1], ['academia', 1]]) {
    const vg = { grupo: 'vagas' }; const nome = l > 0 ? 'Vagas cobertas' : '';
    if (!v.qtd[id]) { T.push(caixa(`vagas${l}`, 'garagem', nome || (v.qtd.academia && l < 0 ? 'Vagas cobertas' : ''), l * c, l * (w / 2), -d / 2, d / 2, vg)); Pt.push({ eixo: 'z', fixo: l * c, c: zE + lz + 0.7, larg: 0.9 }); continue; }
    const m2 = PROGRAMAS.predio.itens.find((x) => x.id === id).m2; const prof = Math.min(d * 0.62, Math.max(d * 0.4, m2 / ax)); const L = Math.min(ax, m2 / prof); const z = d / 2 - prof;
    T.push(caixa(`${id}-1`, id, NOME[id], l * c, l * (c + L), z, d / 2, { frente: true })); Pt.push({ eixo: 'z', fixo: l * c, c: d / 2 - Math.min(1.6, prof / 2), larg: 1.2 });
    if (ax - L > 0.4) T.push(caixa(`vagas${l}b`, 'garagem', '', l * (c + L), l * (w / 2), z, d / 2, vg)); else T[T.length - 1] = caixa(`${id}-1`, id, NOME[id], l * c, l * (w / 2), z, d / 2, { frente: true });
    T.push(caixa(`vagas${l}`, 'garagem', 'Vagas cobertas', l * c, l * (w / 2), -d / 2, z, vg)); Pt.push({ eixo: 'z', fixo: l * c, c: Math.min(z - 0.6, zE + lz + 0.7), larg: 0.9 });
  }
  const terreo = { comodos: [...nucleo('Entrada'), ...T], portas: Pt };
  // eixos: as paredes entre a sala e os quartos viram os eixos da fachada (janelas, sacadas e pilares acompanham)
  const cortes = tipico.comodos.filter((r) => r.apto && r.frente && r.z1 > d / 2 - 0.05).flatMap((r) => [r.x0, r.x1]);
  const xs = [...new Set([...cortes, -c, c].filter((x) => Math.abs(x) < w / 2 - 0.3).map(r3))].sort((a, b) => a - b);
  const zq = [...new Set(tipico.comodos.filter((r) => r.apto && Math.abs(Math.abs(r.x0) + 0 - w / 2) < 0.05 && r.tipo !== 'corredor').flatMap((r) => [r.z0, r.z1]))].filter((z) => Math.abs(z) < d / 2 - 0.3).sort((a, b) => a - b);
  const pavimentos = [terreo, ...Array.from({ length: Math.max(0, floors - 1) }, () => tipico)];
  return { pavimentos, xs, zs: zq, nucleo: c, escada: { x0: -c, x1: c, z0: -d / 2, z1: zE }, elevador: elev ? { x0: -c, x1: -c + 1.75, z0: zE, z1: zE + lz } : null, vista: 1 };
}

// ---- loja e galpão ----
const ALVO = { sala: 1.3, banheiro: 1.9, estoque: 1.4, copa: 1.5, reuniao: 1.4, provador: 1.6 };
const LADO = 4.6;                                                            // largura da faixa lateral do galpão
function custo(itens, D, esc) { return itens.reduce((s, r) => { const L = (r.a * esc) / D; const k = Math.max(L / D, D / L); return s + Math.max(0, k - (ALVO[r.tipo] ?? 1.4)) ** 2 * Math.min(12, r.a) + Math.max(0, 1.5 - L) ** 2 * 30; }, 0); }
const lista = (v, ids, porId) => ids.flatMap((id) => Array.from({ length: v.qtd[id] ?? 0 }, (_, i) => ({ key: `${id}-${i + 1}`, tipo: id, nome: id === 'sala' && v.tipo === 'galpao' ? (v.qtd.sala > 1 ? `Escritório ${i + 1}` : 'Escritório') : id === 'sala' && v.qtd.sala > 1 ? `Sala ${i + 1}` : id === 'banheiro' ? 'Banho' : NOME[id], a: porId[id].m2 * 1.05 })));
// uma faixa de ambientes no fundo e, se não couber, outra na lateral; o resto é área livre
function faixas({ w, d, itens: pedidos, livre, escada, minimo = 2.3, aoLado = false }) {
  const itens = aoLado ? pedidos.map((r) => ({ ...r, a: Math.max(r.a, 1.5 * LADO) })) : pedidos;   // na faixa lateral, nenhum ambiente sai mais estreito que 1,5 m
  const R = []; const P = []; const W1 = w - (escada ? ESCADA_LOJA.w : 0); let fundo = 0;
  let nofundo = itens; let lateral = [];
  if (aoLado) {                                                              // galpão: os ambientes ficam na lateral; o que não couber vai para o fundo
    const cabe = (d - 4.6) * LADO; let s = 0; lateral = itens.filter((r) => { if (s + r.a > cabe) return false; s += r.a; return true; }); nofundo = itens.filter((r) => !lateral.includes(r));
  }
  if (itens.length) {
    const Dmax = Math.max(2.6, Math.min(5.2, d * 0.5)); const A = (l) => l.reduce((s, r) => s + r.a, 0);
    while (!aoLado && nofundo.length > 1 && A(nofundo) / Math.min(Dmax, 4) > W1) { lateral = [nofundo[nofundo.length - 1], ...lateral]; nofundo = nofundo.slice(0, -1); }
    if (nofundo.length) {
    let best = null;
    for (let D = escada && lateral.length ? Math.max(minimo, Math.min(Dmax, ESCADA_LOJA.d)) : minimo; D <= Dmax + 0.01; D += 0.15) { const L = A(nofundo) / D; const cabe = L > W1; const k = custo(nofundo, D, cabe ? W1 / L : 1) + (cabe ? (L - W1) * 20 : 0); if (!best || k < best.k) best = { D, k }; }
    fundo = best.D; let L = A(nofundo) / fundo; if (L > W1 * 0.86) L = W1;
    let x = -w / 2; const e = L / (A(nofundo) / fundo);
    for (const r of nofundo) { const l = (r.a / fundo) * e; R.push(caixa(r.key, r.tipo, r.nome, x, x + l, -d / 2, -d / 2 + fundo, { frente: false, fora: true })); P.push({ eixo: 'x', fixo: r3(-d / 2 + fundo), c: x + l / 2, larg: Math.min(0.9, l - 0.4) }); x += l; }
    if (W1 - L > 0.05) R.push(caixa('livre-f', 'livre', '', x, w / 2 - (escada ? ESCADA_LOJA.w : 0), -d / 2, -d / 2 + fundo, { grupo: 'livre' }));
    }
    if (lateral.length) {
      const z0 = -d / 2 + Math.max(fundo, escada ? ESCADA_LOJA.d : 0); const Dz = d / 2 - z0 - 1.2; const Lx = aoLado ? LADO : lim(A(lateral) / Dz, 2.6, w * 0.42); const ez = Math.min(1, (Dz * Lx) / A(lateral)); let z = z0;
      for (const r of lateral) { const l = (r.a / Lx) * ez; R.push(caixa(r.key, r.tipo, r.nome, w / 2 - Lx, w / 2, z, z + l, { frente: false })); P.push({ eixo: 'z', fixo: r3(w / 2 - Lx), c: z + l / 2, larg: Math.min(0.9, l - 0.4) }); z += l; }
      R.push(caixa('livre-l', 'livre', '', w / 2 - Lx, w / 2, z, d / 2, { grupo: 'livre' })); if (escada && fundo > ESCADA_LOJA.d) R.push(caixa('livre-e', 'livre', '', w / 2 - ESCADA_LOJA.w, w / 2, -d / 2 + ESCADA_LOJA.d, -d / 2 + fundo, { grupo: 'livre' }));
      if (escada && z0 > -d / 2 + fundo + 0.02) R.push(caixa('livre-m', 'livre', '', w / 2 - Lx, w / 2, -d / 2 + fundo, z0, { grupo: 'livre' }));
      R.push(caixa('livre', 'livre', livre, -w / 2, w / 2 - Lx, -d / 2 + fundo, d / 2, { grupo: 'livre' }));
    }
  }
  if (escada) {
    R.push(caixa('escada', 'escada', 'Escada', w / 2 - ESCADA_LOJA.w, w / 2, -d / 2, -d / 2 + ESCADA_LOJA.d, { frente: false })); P.push({ eixo: 'z', fixo: r3(w / 2 - ESCADA_LOJA.w), c: -d / 2 + 0.75, larg: 1.1, alto: 2.4 }, { eixo: 'x', fixo: r3(-d / 2 + ESCADA_LOJA.d), c: w / 2 - ESCADA_LOJA.w + 0.8, larg: 1.2, alto: 2.4 });
    if (!lateral.length) { const zt = -d / 2 + fundo; const ze = -d / 2 + ESCADA_LOJA.d; if (ze > zt) { R.push(caixa('livre-e', 'livre', '', -w / 2, w / 2 - ESCADA_LOJA.w, zt, ze, { grupo: 'livre' }), caixa('livre', 'livre', livre, -w / 2, w / 2, ze, d / 2, { grupo: 'livre' })); } else { if (zt > ze) R.push(caixa('livre-e', 'livre', '', w / 2 - ESCADA_LOJA.w, w / 2, ze, zt, { grupo: 'livre' })); R.push(caixa('livre', 'livre', livre, -w / 2, w / 2, zt, d / 2, { grupo: 'livre' })); } }
  } else if (!lateral.length) R.push(caixa('livre', 'livre', livre, -w / 2, w / 2, -d / 2 + fundo, d / 2, { grupo: 'livre' }));
  return { comodos: R, portas: P };
}
const FOLGA = 1.05;                                                          // menor lado aceitável de um ambiente fechado
const ABERTOS = ['livre', 'garagem', 'hall', 'corredor'];
const maisEstreito = (o) => Math.min(...o.pavimentos.flatMap((p) => p.comodos.filter((r) => !ABERTOS.includes(r.tipo)).map((r) => Math.min(r.x1 - r.x0, r.z1 - r.z0))));
// andar só de salas: uma faixa na frente, corredor e uma faixa atrás, com a escada
function duasFaixas({ w, d, itens }) {
  const H = 1.2; const R = []; const P = []; const Wb = w - ESCADA_LOJA.w; const A = (l) => l.reduce((s, r) => s + r.a, 0);
  const ord = [...itens].sort((a, b) => b.a - a.a); const F = []; const B = []; for (const r of ord) (A(F) / w <= A(B) / Wb ? F : B).push(r);
  const DB = Math.max(ESCADA_LOJA.d, Math.min(d - H - 2.4, B.length ? ((d - H) * (A(B) / Wb)) / (A(B) / Wb + A(F) / w) : ESCADA_LOJA.d)); const zc = -d / 2 + DB;
  const poe = (l, x0, W, z0, z1, frente, zp) => { let x = x0; const T = A(l); for (const r of l.sort((a, b) => (a.key < b.key ? -1 : 1))) { const L = (W * r.a) / T; R.push(caixa(r.key, r.tipo, r.nome, x, x + L, z0, z1, { frente, fora: true })); P.push({ eixo: 'x', fixo: r3(zp), c: x + L / 2, larg: Math.min(0.9, L - 0.4) }); x += L; } };
  poe(F, -w / 2, w, zc + H, d / 2, true, zc + H);
  if (B.length) poe(B, -w / 2, Wb, -d / 2, zc, false, zc); else R.push(caixa('livre-b', 'livre', '', -w / 2, w / 2 - ESCADA_LOJA.w, -d / 2, zc, { grupo: 'livre' }));
  R.push(caixa('escada', 'escada', 'Escada', w / 2 - ESCADA_LOJA.w, w / 2, -d / 2, zc, { frente: false })); P.push({ eixo: 'x', fixo: r3(zc), c: w / 2 - ESCADA_LOJA.w + 0.9, larg: 1.3, alto: 2.4 });
  R.push(caixa('corredor', 'hall', '', -w / 2, w / 2, zc, zc + H, { grupo: 'livre' }));
  return { comodos: R, portas: P };
}
function loja(v, { w, d, floors }) {
  const porId = Object.fromEntries(PROGRAMAS.loja.itens.map((c) => [c.id, c])); const L = (ids) => lista(v, ids, porId);
  if (floors < 2) return { pavimentos: [faixas({ w, d, itens: L(['estoque', 'copa', 'banheiro', 'provador', 'sala', 'reuniao']), livre: 'Salão' })] };
  const ban = L(['banheiro']); const cima = [...L(['sala', 'reuniao']), ...ban.slice(1, 2)]; const baixo = [...L(['estoque', 'copa', 'provador']), ...ban.filter((r) => !cima.includes(r))];
  // Loja pequena em dois andares: se algum ambiente sair estreito, experimenta outra divisão entre os andares e fica com a melhor.
  const ESC = { x0: w / 2 - ESCADA_LOJA.w, x1: w / 2, z0: -d / 2, z1: -d / 2 + ESCADA_LOJA.d };
  const monta = (bx, cm, minimo, soSalas) => {
    const soma = cm.reduce((s, r) => s + r.a, 0);
    const alto = soSalas && soma > w * d * 0.45 ? duasFaixas({ w, d, itens: cm }) : faixas({ w, d, itens: cm, livre: cm.some((r) => r.tipo === 'sala' || r.tipo === 'reuniao') ? 'Área livre' : 'Salão, 2º andar', escada: true, minimo });
    return { pavimentos: [faixas({ w, d, itens: bx, livre: 'Salão', escada: true, minimo }), ...Array.from({ length: floors - 1 }, () => alto)], escada: ESC };
  };
  let melhor = null; let m = -1;
  const tenta = (bx, cm) => { for (const [minimo, soSalas] of [[2.3, true], [2.3, false], [1.7, false]]) { if (m >= FOLGA) return; const o = monta(bx, cm, minimo, soSalas); const n = maisEstreito(o); if (n > m) { m = n; melhor = o; } } };
  tenta(baixo, cima);
  const mover = [...baixo].sort((p, q) => q.a - p.a);                        // do maior para o menor: estoque, copa, provadores, banheiros
  for (let k = 1; k <= mover.length && m < FOLGA; k += 1) { const sobe = mover.slice(0, k); tenta(baixo.filter((r) => !sobe.includes(r)), [...cima, ...sobe]); }
  for (let k = 1; k <= cima.length && m < FOLGA; k += 1) { const desce = cima.slice(-k); tenta([...baixo, ...desce], cima.filter((r) => !desce.includes(r))); }
  return melhor;
}
function galpao(v, { w, d }) {
  const porId = Object.fromEntries(PROGRAMAS.galpao.itens.map((c) => [c.id, c]));
  return { pavimentos: [faixas({ w, d, itens: lista(v, ['sala', 'reuniao', 'refeitorio', 'vestiario', 'banheiro', 'almoxarifado'], porId), livre: 'Área livre', minimo: Math.min(4, d * 0.3), aoLado: true })] };
}

const memo = new Map();
export function plantaDoEdificio(v, dim) {
  const k = `${dim.w}|${dim.d}|${dim.floors}|${JSON.stringify(v)}`;
  if (memo.has(k)) return memo.get(k);
  if (memo.size > 40) memo.clear();
  const f = { predio, loja, galpao }[v.tipo]; let out = f && dim.w > 5 && dim.d > 3.4 ? f(v, dim) : null;
  // nenhum ambiente pode sair fino ou torto: se sair, o edifício segue sem eles
  if (out && out.pavimentos.some((p) => p.comodos.some((r) => !(r.x1 - r.x0 > 0.55) || !(r.z1 - r.z0 > 0.55)))) out = { ...out, pavimentos: out.pavimentos.map((p) => ({ ...p, comodos: p.comodos.filter((r) => r.x1 - r.x0 > 0.02 && r.z1 - r.z0 > 0.02) })) };
  if (out && out.pavimentos.some((p) => p.comodos.some((r) => !ABERTOS.includes(r.tipo) && Math.min(r.x1 - r.x0, r.z1 - r.z0) < 0.75))) out = null;
  memo.set(k, out);
  return out;
}

// ---- ampliação: os ambientes novos, em fatias, dentro do volume novo ----
export function plantaNova(v, itens, { x0, x1, z0, z1 }) {
  const L = x1 - x0; const P = z1 - z0; const A = itens.reduce((s, r) => s + r.a, 0); const R = []; const portas = [];
  // duas colunas quando o volume é largo e há vários ambientes; senão, uma fatia atrás da outra
  const cols = L > 5.2 && itens.length > 2 ? 2 : 1; const g = [[], []]; const soma = [0, 0];
  for (const r of [...itens].sort((a, b) => b.a - a.a)) { const i = cols === 1 || soma[0] <= soma[1] ? 0 : 1; g[i].push(r); soma[i] += r.a; }
  let x = x1;
  for (let i = 0; i < cols; i += 1) { const w = (L * soma[i]) / A; let z = z1; for (const r of g[i].sort((a, b) => (a.key < b.key ? -1 : 1))) { const h = (P * r.a) / soma[i]; R.push(caixa(r.key, r.tipo, r.nome, x - w, x, z - h, z, { frente: false, novo: true })); if (i === 1) portas.push({ eixo: 'z', fixo: r3(x), c: z - h / 2, larg: 0.8 }); z -= h; } x -= w; }
  return { comodos: R, portas };
}
// Reforma: a obra inteira de referência que contém o que vai mudar (só para mostrar onde fica; a área é a do que muda).
export function baseDaReforma(ref) {
  if (!ref) return null;
  const v = respostaInicial(ref.tipo, 'tudo', ref.padrao); const p = PROGRAMAS[ref.tipo];
  if (ref.tipo === 'predio') { v.qtd.quarto = ref.qtd.quarto; v.qtd.banheiro = ref.qtd.banheiro; v.qtd.salao = ref.qtd.salao; v.qtd.academia = ref.qtd.academia; if (ref.qtd.apto > 4) v.qtd.apto = 4; return v; }
  for (const c of p.itens) v.qtd[c.id] = Math.max(v.qtd[c.id], ref.qtd[c.id]);
  if (p.aberto && ref.tam !== '0') v.tam = ref.tam;
  return v;
}
// Um ambiente está na lista do que muda?
export function mudaNaReforma(ref, r, f = 0, porAndar = 2) {
  if (!ref) return false;
  if (r.apto) return f >= 1 && (f - 1) * porAndar + r.apto <= ref.qtd.apto;
  if (r.tipo === 'livre') return ref.tam !== undefined && ref.tam !== '0';
  const m = /^([a-z]+)-(\d+)$/.exec(r.key.replace(/^bsuite/, 'suite')); return !!m && Number(m[2]) <= (ref.qtd[m[1]] ?? 0);
}
const NOVO = { ...NOME, quarto: 'Quarto', suite: 'Suíte', cozinha: 'Cozinha', lavanderia: 'Lavanderia', gourmet: 'Área gourmet', garagem: 'Vaga', escritorio: 'Escritório', lavabo: 'Lavabo', closet: 'Closet', deposito: 'Despensa', apto: 'Apartamento' };
export const nomeNovo = (tipo, id) => (tipo === 'galpao' && id === 'sala' ? 'Escritório' : NOVO[id]);
export const itensDe = (v, modo, nomes, m2) => Object.entries(v.qtd).filter(([id, n]) => n > 0 && !(v.tipo === 'predio' && (id === 'quarto' || id === 'banheiro'))).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => ({ key: `novo-${id}-${i + 1}`, tipo: id, nome: n > 1 ? `${nomes(id)} ${i + 1}` : nomes(id), a: m2(id) })));
