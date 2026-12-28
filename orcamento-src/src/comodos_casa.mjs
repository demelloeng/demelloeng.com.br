// Põe os cômodos na casa da maquete: divisórias, portas, pisos e as aberturas da fachada no lugar de cada cômodo.
// Usa as MESMAS peças, medidas e materiais do gerador (as funções vêm de maquete5_building.mjs). PURO e ilustrativo.
// Toda peça daqui tem `id`: quando a casa cresce ou um cômodo muda de lugar, a cena leva a peça até a posição nova.
import { ESCADA } from './comodos_planta.mjs';
import { mudaNaReforma } from './ambientes_planta.mjs';
import { criaMobilia } from './mobilia.mjs';

const DIV = 0.1;                                                  // divisória, a mesma espessura das divisórias da maquete
const PORTA_H = 2.15;
const MOLHADO = ['banheiro', 'bsuite', 'lavabo', 'closet', 'deposito'];
// Piso por padrão (só casa e apartamento): econômico, cerâmica em tudo; médio, madeira nos quartos e na sala; alto, porcelanato no social.
export const pisoDe = (tipo, padrao) => (padrao === 'Econômico' ? (tipo === 'garagem' || tipo === 'gourmet' ? 'piso' : 'ceramica') : padrao === 'Alto' ? (['sala', 'cozinha', 'gourmet', 'lavabo', 'banheiro', 'bsuite'].includes(tipo) ? 'porcelanato' : PISO[tipo] ?? 'ceramica') : PISO[tipo] ?? 'ceramica');
const PISO = { hall: 'assoalho', quarto: 'assoalho', suite: 'assoalho', sala: 'assoalho', escritorio: 'assoalho', closet: 'assoalho', garagem: 'piso', gourmet: 'piso' };   // os demais ficam no piso claro da laje
const SOCIAL = ['sala', 'cozinha', 'gourmet'];

// onde fica a porta de entrada: no vão da casa que cai dentro da sala
export function vaoDaPorta(pl, xs) {
  const s = pl.pavimentos[0].comodos.find((r) => r.tipo === 'sala');
  let best = Math.floor((xs.length - 1) / 2); let c = Infinity;
  for (let i = 0; i < xs.length - 1; i += 1) {
    const m = (xs[i] + xs[i + 1]) / 2; const fora = Math.max(0, s.x0 + 1.05 - m, m - (s.x1 - 1.05));
    const v = fora * 10 + Math.abs(m - (s.x0 * 0.68 + s.x1 * 0.32));
    if (v < c) { c = v; best = i; }
  }
  return best;
}
// pilares: os de dentro vão para a parede mais próxima
export function eixosDaCasa(pl, xs, zs) {
  const pv = pl.pavimentos[0]; const bx = [...new Set(pv.comodos.filter((r) => !r.dentro).flatMap((r) => [r.x0, r.x1]))];
  const x = xs.map((v, i) => (i === 0 || i === xs.length - 1 ? v : bx.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), Infinity)));
  const ok = x.every((v, i) => i === 0 || v - x[i - 1] > 1.8);
  return { xs: ok ? x : xs, zs: zs.length > 2 ? [zs[0], pv.meio, zs[zs.length - 1]] : zs };
}
// caixa de escada, quando os dois lances cabem no cômodo reservado
export function vaoDaEscada(pl, { parede }) {
  const e = pl.pavimentos[0].comodos.find((r) => r.tipo === 'escada'); const e1 = pl.pavimentos[1]?.comodos.find((r) => r.tipo === 'escada');
  if (!e || !e1) return null;
  const L = 8 * ESCADA.piso + ESCADA.patamar; const { folga } = ESCADA;
  const z0 = e.z0 + parede + 0.03; const x1 = e.x1 - parede - 0.03; const fundo = Math.min(e.z1, e1.z1) - 0.03; const lado = Math.max(e.x0, e1.x0) + 0.05;
  // o lance encolhe até 0,80 m quando a faixa é rasa
  const lance = (livre) => Math.min(ESCADA.lance, (livre - folga) / 2);
  const de = lance(x1 - lado); const dt = lance(fundo - z0);
  if (z0 + L <= fundo && de >= 0.8) return { x0: x1 - 2 * de - folga, x1, z0, z1: z0 + L, eixo: 'z', lance: de };
  if (x1 - L >= lado && dt >= 0.8) return { x0: x1 - L, x1, z0, z1: z0 + 2 * dt + folga, eixo: 'x', lance: dt };
  return null;
}
// Dois lances e patamar no vão. u corre ao longo dos lances; v, de um lance para o outro.
export function escadaDaCasa({ hole, box, floors, FH, BASE_Y, oWall }) {
  const rise = FH / 16; const { piso, patamar } = ESCADA; const { lance } = hole; const deitada = hole.eixo === 'x';
  const at = (nome, f, ord, u, v, su, sv, y) => box('escada', 'volume', f, ord, nome, deitada ? [hole.x0 + u, y, hole.z1 - v] : [hole.x0 + v, y, hole.z0 + u], deitada ? [su, 0.18, sv] : [sv, 0.18, su], 'drop');
  const L = 8 * piso + patamar; const V = 2 * lance + ESCADA.folga;
  for (let f = 0; f < floors - 1; f += 1) {
    const y0 = BASE_Y + f * FH;
    // começa no corredor: o primeiro degrau fica do lado de dentro da casa
    const de = (u) => (deitada ? u : L - u);
    for (let i = 0; i < 8; i += 1) {
      at('Escada', f, oWall(f) + 0.6 + i * 0.02, de((i + 0.5) * piso), lance / 2, piso, lance, y0 + (i + 1) * rise - 0.09);
      at('Escada', f, oWall(f) + 0.8 + i * 0.02, de((7.5 - i) * piso), V - lance / 2, piso, lance, y0 + (9 + i) * rise - 0.09);
    }
    at('Patamar', f, oWall(f) + 0.78, de(8 * piso + patamar / 2), V / 2, patamar, V, y0 + 8.5 * rise - 0.09);
  }
}

// O que é fixo na obra (bancadas, louças, box), no material da própria maquete. u: ao longo da parede de fora; v: dela para dentro.
// Também usado por ambientes_edificio.mjs (prédio, loja e galpão).
export const criaFixos = ({ box, parts, w, d, WALL, alto = false }) => (r, f, y0, o) => {
  const x0 = Math.max(-w / 2 + WALL, r.x0 + DIV / 2); const x1 = Math.min(w / 2 - WALL, r.x1 - DIV / 2);
  const z0 = Math.max(-d / 2 + WALL, r.z0 + DIV / 2); const z1 = Math.min(d / 2 - WALL, r.z1 - DIV / 2);
  const L = x1 - x0; const P = z1 - z0; const fora = (r.frente && (r.tipo !== 'lavabo' || r.solto)) || (!r.frente && r.tipo === 'lavabo' && !r.solto);
  let n = 0; const Y = y0 + 0.03;
  const pos = (u, v) => [x0 + u, fora ? z1 - v : z0 + v];
  const b = (mat, nome, u, v, su, sv, y, sy) => { if (su < 0.03 || sv < 0.02) return; const [x, z] = pos(u, v); n += 1; box(mat, 'volume', f, o + n * 0.02, nome, [x, Y + y + sy / 2, z], [su, sy, sv]).id = `${f}/${r.key}/fixo${n}`; };
  const c = (mat, nome, u, v, raio, y, h) => { const [x, z] = pos(u, v); n += 1; const p = { shape: 'cyl', mat, layer: 'volume', floor: f, order: o + n * 0.02, anim: 'grow', name: nome, p: [x, Y + y + h / 2, z], s: [raio, h, raio], axis: 'y', id: `${f}/${r.key}/fixo${n}` }; parts.push(p); };
  if (r.tipo === 'cozinha') {
    b('louca', 'Armário da bancada', L / 2, 0.3, L, 0.56, 0, 0.86); b('tampo', 'Bancada', L / 2, 0.31, L, 0.62, 0.86, 0.05);
    b('esquadria', 'Cuba', L * 0.36, 0.31, 0.56, 0.38, 0.905, 0.012); b('esquadria', 'Cooktop', L * 0.72, 0.31, 0.56, 0.44, 0.91, 0.012);
  }
  // padrão alto: ilha na cozinha, quando sobra passagem dos dois lados
  if (r.tipo === 'cozinha' && alto && L > 2.7 && P > 2.7) { const u = L / 2; const v = 0.62 + 0.95 + 0.35; b('madeira', 'Ilha da cozinha', u, v, Math.min(1.9, L - 1.5), 0.62, 0, 0.88); b('tampo', 'Tampo da ilha', u, v, Math.min(2.1, L - 1.3), 0.78, 0.88, 0.05); }
  if (r.tipo === 'copa') { b('louca', 'Armário da bancada', L / 2, 0.3, L, 0.56, 0, 0.86); b('tampo', 'Bancada', L / 2, 0.31, L, 0.62, 0.86, 0.05); b('esquadria', 'Cuba', L * 0.4, 0.31, 0.46, 0.36, 0.905, 0.012); }
  if (r.tipo === 'vestiario') { b('neutro', 'Armários', L / 2, 0.24, L - 0.2, 0.42, 0, 1.0); b('madeira', 'Banco', L / 2, 1.25, L * 0.6, 0.34, 0, 0.44); }
  if (r.tipo === 'gourmet') {
    const v = P - 0.31; b('pedra', 'Churrasqueira', L - 0.5, P - 0.36, 0.9, 0.7, 0, 1.2); b('esquadria', 'Boca da churrasqueira', L - 0.5, P - 0.715, 0.6, 0.02, 0.62, 0.42);
    if (L > 2.6) { const bl = Math.min(2.2, L - 1.9); b('louca', 'Armário da bancada', L - 0.97 - bl / 2, v, bl, 0.56, 0, 0.86); b('tampo', 'Bancada', L - 0.97 - bl / 2, v, bl, 0.62, 0.86, 0.05); }
  }
  if (r.tipo === 'banheiro' || r.tipo === 'bsuite') {
    const deitado = L > P; const A = deitado ? L : P; const S = deitado ? P : L;
    const q = (m, nome, a, s, sa, ss, y, sy) => (deitado ? b(m, nome, a, s, sa, ss, y, sy) : b(m, nome, s, a, ss, sa, y, sy));
    if (A > 1.7) { q('vidrobox', 'Box', 0.9, S * 0.36, 0.03, S * 0.72, 0, 1.9); }
    const a1 = A > 1.7 ? 1.3 : 0.45;
    if (deitado) c('louca', 'Vaso sanitário', a1, 0.42, 0.19, 0, 0.4); else c('louca', 'Vaso sanitário', 0.42, a1, 0.19, 0, 0.4);
    q('louca', 'Caixa acoplada', a1, 0.12, 0.36, 0.18, 0, 0.76);
    const a2 = a1 + 0.72; if (a2 + 0.3 < A) { q('louca', 'Gabinete', a2, 0.24, 0.66, 0.44, 0.2, 0.6); q('tampo', 'Lavatório', a2, 0.24, 0.7, 0.48, 0.8, 0.04); if (deitado) c('louca', 'Cuba', a2, 0.25, 0.16, 0.84, 0.05); else c('louca', 'Cuba', 0.25, a2, 0.16, 0.84, 0.05); }
  }
  if (r.tipo === 'lavabo') { c('louca', 'Vaso sanitário', 0.42, P - 0.4, 0.19, 0, 0.4); b('louca', 'Caixa acoplada', 0.12, P - 0.4, 0.18, 0.36, 0, 0.76); c('louca', 'Cuba', 0.26, 0.4, 0.17, 0.72, 0.12); }
  if (r.tipo === 'lavanderia') { const v = r.fora ? P - 0.3 : 0.3; const u = 0.35; b('louca', 'Máquina de lavar', u, v, 0.6, 0.58, 0, 0.86); c('esquadria', 'Tampa', u, v, 0.2, 0.86, 0.015); if (L > 1.4) { b('louca', 'Tanque', u + 0.66, v, 0.56, 0.5, 0.3, 0.55); b('esquadria', 'Cuba do tanque', u + 0.66, v, 0.42, 0.34, 0.85, 0.012); } }
};

export function comodosNaCasa({ spec, pl, parts, box, facade, band, xs, zs, w, d, hW, oWall, BASE_Y, FH, WALL, doorBay, hole }) {
  const marca = (id, fn) => { const n = parts.length; fn(); for (let i = n; i < parts.length; i += 1) parts[i].id = `${id}/${i - n}`; };
  const dx = (xs[doorBay] + xs[doorBay + 1]) / 2;
  const meia = spec.modern ? 1.6 : 1.05;                          // trecho de fachada da porta (no moderno, a largura do revestimento)
  const est = spec.modern ? true : spec.tier === 'medio' ? 'wide' : false;
  const X0 = xs[0]; const X1 = xs[xs.length - 1]; const Z0 = zs[0]; const Z1 = zs[zs.length - 1];

  const fixos = criaFixos({ box, parts, w, d, WALL, alto: spec.modern }); const mobilia = criaMobilia({ parts, w, d, WALL, padrao: spec.standard });

  pl.pavimentos.forEach((pv, f) => {
    const y0 = BASE_Y + f * FH; const o = oWall(f);
    const C = pv.comodos.filter((r) => !r.dentro); const D = pv.comodos.filter((r) => r.dentro);

    // ---- fachadas ----
    for (const r of C) {
      if (!r.fora) continue;
      const zf = r.frente ? d / 2 - WALL / 2 : -d / 2 + WALL / 2;
      const a0 = Math.max(X0, r.x0); const a1 = Math.min(X1, r.x1);
      const pb = band(f);
      const pano = (k, b0, b1, aberta, porta = false, estilo = est, cor = pb) => { if (b1 - b0 > 0.02) marca(`${f}/${r.key}/${k}`, () => facade(f, zf, b0, b1, true, aberta, porta, estilo, cor)); };
      const janela = (k, b0, b1) => {
        if (r.tipo === 'garagem' && f === 0) marca(`${f}/${r.key}/${k}`, () => {
          const m = (b0 + b1) / 2; const L = Math.min(b1 - b0 - 0.4, 5.2); const lado = (b1 - b0 - L) / 2; const at = (n, mat, x, sx, y, sy, th) => { const p = box(mat, 'volume', f, o + (mat === 'esquadria' ? 0.6 : 0), n, [x, y0 + y, zf], [sx, sy, th]); if (mat === pb) p.keep = true; };
          at('Parede', pb, b0 + lado / 2, lado, hW / 2, hW, WALL); at('Parede', pb, b1 - lado / 2, lado, hW / 2, hW, WALL); at('Parede', pb, m, L, (2.3 + hW) / 2, hW - 2.3, WALL); at('Portão da garagem', 'esquadria', m, L, 1.15, 2.3, 0.08);
        });
        else if (r.tipo === 'gourmet') pano(k, b0, b1, true, false, spec.modern ? 'curtain' : 'balcony');
        else if (r.tipo === 'lavanderia' && !r.frente && f === 0) pano(k, b0, b1, true, true);
        else pano(k, b0, b1, r.tipo !== 'closet', false, MOLHADO.includes(r.tipo) ? 'high' : r.tipo === 'sala' && !spec.modern ? 'wide' : est);
      };
      const wet = r.com && r.com.z0 < 0 === zf < 0 && (r.frente ? r.com.z1 > r.z1 - 0.1 : r.com.z0 < r.z0 + 0.1) ? r.com : null;   // banheiro da suíte: janela alta dele e janela do quarto
      const trechos = wet ? [['a', a0, Math.min(a1, wet.x0)], ['b', Math.max(a0, wet.x0), a1]] : [['a', a0, a1]];
      for (const [k, b0, b1] of trechos) {
        if (k === 'b') { pano('b', b0, b1, true, false, 'high'); continue; }
        const corta = r.frente && b0 < dx + meia && b1 > dx - meia && (f === 0 ? r.tipo === 'sala' : spec.modern);
        if (!corta) { janela(k, b0, b1); continue; }
        const p0 = Math.max(b0, dx - meia); const p1 = Math.min(b1, dx + meia);
        const e0 = p0 - b0 < 1.6 ? b0 : p0; const e1 = b1 - p1 < 1.6 ? b1 : p1;   // sobra pequena junta com a porta
        janela(`${k}1`, b0, e0);
        if (f === 0) marca(`${f}/${r.key}/porta`, () => { if (p0 - e0 > 0.02 || e1 - p1 > 0.02) { pano('p1', e0, p0, false, false, est, band(f, true)); pano('p2', p1, e1, false, false, est, band(f, true)); } facade(f, zf, p0, p1, true, true, true, est, band(f, true)); });
        else pano('porta', e0, e1, false);
        if (b1 - e1 > 0.02) marca(`${f}/${r.key}/${k}2`, () => facade(f, zf, e1, b1, true, true, false, spec.modern && f === 0 ? 'curtain' : spec.modern ? est : 'wide', pb));
      }
    }
    for (const lado of [-1, 1]) {
      const fx = lado * (w / 2 - WALL / 2);
      const pega = C.filter((r) => Math.abs((lado < 0 ? r.x0 : r.x1) - (lado * w) / 2) < 0.05).sort((a, b) => a.z0 - b.z0);
      const lim = []; let z = Z0;
      for (const r of pega) { const b0 = Math.max(Z0, r.z0); const b1 = Math.min(Z1, r.z1); if (b0 - z > 0.02) lim.push([null, z, b0]); lim.push([r, b0, b1]); z = b1; }
      if (Z1 - z > 0.02) lim.push([null, z, Z1]);
      for (const [r, b0, b1] of lim) {
        const k = `${f}/lado${lado}/${r ? r.key : 'corredor'}`;
        const com = r?.com && lado > 0 && Math.abs(r.com.x1 - r.x1) < 0.05 ? r.com : null;
        const T = r?.tipo; const abre = r && !['garagem', 'closet', 'deposito', 'lavabo', 'lavanderia'].includes(T) && !(T === 'suite' && com);
        const wt = spec.modern && (T === 'sala' || T === 'gourmet') ? 'curtain' : T === 'banheiro' && !r.fora ? 'high' : T === 'banheiro' ? null : spec.modern ? true : false;
        marca(k, () => facade(f, fx, b0, b1, false, !!abre && wt !== null, false, wt ?? false, band(f)));
      }
    }

    // ---- divisórias ----
    // eixo 'x': corre ao longo de x em z fixo. ab: [centro, largura, 'porta' | 'vao']
    const portas = f === 0 ? [{ eixo: 'x', fixo: d / 2 - WALL, c: dx, larg: 1.2 }] : [];   // para a mobília não tampar passagem
    const div = (id, eixo, fixo, a0, a1, ab = []) => marca(`${f}/${id}`, () => {
      const p = (b0, b1, h0, h1) => { if (b1 - b0 < 0.03) return; const c = (b0 + b1) / 2; box('parede', 'volume', f, o + 0.3, 'Divisória', eixo === 'x' ? [c, y0 + (h0 + h1) / 2, fixo] : [fixo, y0 + (h0 + h1) / 2, c], eixo === 'x' ? [b1 - b0, h1 - h0, DIV] : [DIV, h1 - h0, b1 - b0]); };
      let at = a0;
      for (const [c0, larg, t] of ab.sort((a, b) => a[0] - b[0])) {
        const L = Math.min(larg, a1 - a0 - 0.16); if (L < 0.55) continue;
        const c = Math.max(a0 + L / 2 + 0.08, Math.min(a1 - L / 2 - 0.08, c0)); if (c - L / 2 < at) continue;
        p(at, c - L / 2, 0, hW); p(c - L / 2, c + L / 2, t === 'vao' ? 2.5 : PORTA_H, hW); at = c + L / 2; portas.push({ eixo, fixo, c, larg: L });
      }
      p(at, a1, 0, hW);
    });
    const dentroX = (a) => Math.max(-w / 2 + WALL, Math.min(w / 2 - WALL, a)); const dentroZ = (a) => Math.max(-d / 2 + WALL, Math.min(d / 2 - WALL, a));
    const F = C.filter((r) => r.frente); const B = C.filter((r) => !r.frente);
    if (pv.hall) {
      // cada cômodo abre para o corredor; a sala e a escada abrem com vão largo
      for (const r of C) {
        if (!r.noHall || r.tipo === 'hall' || (pv.hall.solto && r.tipo === 'escada')) continue;   // o hall da escada é aberto
        const z = r.frente ? pv.hall.z1 : pv.hall.z0; const L = r.x1 - r.x0;
        const lav = r.com && r.tipo === 'sala' ? r.com : null; const x0 = lav ? lav.x1 : r.x0;
        const aberto = r.tipo === 'sala' || r.tipo === 'escada';
        const bs = r.tipo === 'suite' && r.com ? r.com.x0 : r.x1;
        const lados = [[aberto ? (x0 + r.x1) / 2 : r.tipo === 'suite' ? Math.min(bs - 0.6, r.x0 + 0.6 + L * 0.25) : r.x1 - 0.6, aberto ? Math.min(2.4, (r.x1 - x0) * 0.6) : r.tipo === 'gourmet' ? 1.2 : 0.8, aberto ? 'vao' : 'porta']];
        if (r.tipo === 'garagem') lados[0][0] = r.x1 - 0.6;
        if (lav) lados.push([(lav.x0 + lav.x1) / 2, 0.7, 'porta']);
        div(`${r.key}/corredor`, 'x', z, dentroX(r.x0), dentroX(r.x1), lados);
      }
    } else {
      for (const r of B) {
        const viz = F.map((q) => [q, Math.min(q.x1, r.x1) - Math.max(q.x0, r.x0)]).filter(([, v]) => v > 0.9);
        const [q] = viz.find(([x]) => x.tipo === 'sala') ?? viz.find(([x]) => x.tipo === 'cozinha') ?? viz.sort((a, b) => b[1] - a[1])[0] ?? [null];
        const c = q ? (Math.max(q.x0, r.x0) + Math.min(q.x1, r.x1)) / 2 : (r.x0 + r.x1) / 2; const v = q ? Math.min(q.x1, r.x1) - Math.max(q.x0, r.x0) : 1;
        const livre = r.tipo === 'escada' || (SOCIAL.includes(r.tipo) && q && SOCIAL.includes(q.tipo));
        div(`${r.key}/corredor`, 'x', pv.meio, dentroX(r.x0), dentroX(r.x1), [[c, livre ? Math.min(2.4, v * 0.7) : 0.8, livre ? 'vao' : 'porta']]);
      }
    }
    for (const r of C) {
      if (!r.noHall && !r.grupo) div(`${r.key}/entre`, 'x', r.frente ? r.z0 : r.z1, dentroX(r.x0), dentroX(r.x1), r.tipo === 'lavanderia' ? [] : []);
      for (const q of C) {
        if (q.frente !== r.frente || Math.abs(q.x0 - r.x1) > 0.02) continue;
        if (r.tipo === 'hall' || q.tipo === 'hall') continue;
        if (r.grupo && r.grupo === q.grupo) continue;                         // padrão alto: social integrado
        const z0 = dentroZ(Math.max(r.z0, q.z0)); const z1 = dentroZ(Math.min(r.z1, q.z1)); if (z1 - z0 < 0.15) continue;
        const e = (a, b) => (r.tipo === a && q.tipo === b) || (r.tipo === b && q.tipo === a); const m = (z0 + z1) / 2; const L = z1 - z0;
        const bloqueia = r.com && r.tipo === 'suite';
        const ab = SOCIAL.includes(r.tipo) && SOCIAL.includes(q.tipo) ? [[m, Math.min(2.6, L * 0.66), 'vao']]
          : r.tipo === 'garagem' && q.tipo === 'garagem' ? [[m, 99, 'vao']]
            : (e('closet', 'suite') || e('lavanderia', 'cozinha') || e('deposito', 'cozinha')) && !bloqueia ? [[m, 0.75, 'porta']] : [];
        div(`${r.key}/${q.key}`, 'z', r.x1, z0, z1, ab);
      }
    }
    for (const r of D) {
      const dono = C.find((x) => x.key === r.dentro); const wet = r.tipo === 'bsuite';
      const zi = r.frente === wet ? r.z0 : r.z1; const xi = wet ? r.x0 : r.x1;             // as duas faces voltadas para dentro do dono
      const cheio = r.z1 - r.z0 > dono.z1 - dono.z0 - 0.1;
      div(`${r.key}/lado`, 'z', xi, dentroZ(r.z0), dentroZ(r.z1), (wet || !pv.hall) ? [[zi + Math.sign((r.z0 + r.z1) / 2 - zi) * 0.55, 0.7, 'porta']] : []);
      if (!cheio) div(`${r.key}/frente`, 'x', zi, dentroX(r.x0), dentroX(r.x1), []);
    }

    // ---- pisos: madeira nos quartos e na sala; os demais ficam no piso claro que a laje já tem ----
    const chao = (r, x0, x1, z0, z1, mat) => {
      const p = box(mat, mat === 'novo' ? 'reforma' : 'volume', f, o + 0.1, r.nome || 'Banheiro da suíte', [(x0 + x1) / 2, y0 + 0.012, (z0 + z1) / 2], [x1 - x0, 0.024, z1 - z0]);
      p.id = `${f}/${r.key}/chao`; p.comodo = r.key; return p;
    };
    for (const r of [...C, ...D]) {
      if (r.tipo === 'escada') continue;
      const m = DIV / 2; const mat = mudaNaReforma(spec.programa?.reforma, r) ? 'novo' : pisoDe(r.tipo, spec.standard); const p = chao(r, dentroX(r.x0 + m), dentroX(r.x1 - m), dentroZ(r.z0 + m), dentroZ(r.z1 - m), mat);
      if (r.dentro) { p.p[1] += 0.012; }
    }
    // ---- o que é fixo na obra: bancadas, louças e box, no material da própria maquete ----
    for (const r of [...C, ...D]) { const desde = parts.length; fixos(r, f, y0, o + 0.6); if (!r.dentro) mobilia(r, { f, y0, o: o + 0.8, todos: [...C, ...D], portas, desde }); }
    if (pv.hall && !pv.hall.solto) { const p = chao({ key: 'corredor', nome: 'Corredor' }, dentroX(-w / 2), pv.hall.x1 ?? dentroX(w / 2), pv.hall.z0 + 0.05, pv.hall.z1 - 0.05, pisoDe('sala', spec.standard)); delete p.comodo; }
  });
}

// centro de cada cômodo, para o nome aparecer na maquete
export function nomesDosComodos(pl, f, { BASE_Y, FH }) {
  const pv = pl?.pavimentos[f]; if (!pv) return [];
  const CURTO = { banheiro: 'Banho', gourmet: 'Gourmet' };
  // prédio: o primeiro apartamento mostra os cômodos; os outros, só o número
  const aptos = [...new Set(pv.comodos.filter((r) => r.apto > 1).map((r) => r.apto))].map((k) => { const l = pv.comodos.filter((r) => r.apto === k); const x0 = Math.min(...l.map((r) => r.x0)); const x1 = Math.max(...l.map((r) => r.x1)); const z0 = Math.min(...l.map((r) => r.z0)); const z1 = Math.max(...l.map((r) => r.z1)); return { key: `apto-${k}`, nome: `Apartamento ${k}`, x: (x0 + x1) / 2, y: BASE_Y + f * FH + 0.05, z: (z0 + z1) / 2, a: 999 }; });
  return pv.comodos.filter((r) => r.nome && !(r.apto > 1)).map((r) => {
    let z = (r.z0 + r.z1) / 2; let x = (r.x0 + r.x1) / 2;
    if (r.com && r.tipo === 'suite') x = (r.x0 + r.com.x0) / 2;
    if (r.com && r.tipo === 'sala') x = Math.max(x, (r.com.x1 + r.x1) / 2);
    return { key: r.key, nome: r.tipo === 'garagem' && /^Vaga coberta/.test(r.nome) ? 'Vaga' : CURTO[r.tipo] ? CURTO[r.tipo] : r.nome, x, y: BASE_Y + f * FH + 0.05, z, a: (r.x1 - r.x0) * (r.z1 - r.z0) };
  }).concat(aptos);
}
