// Mobília ilustrativa dos ambientes: dá a noção do tamanho de cada um (cama, sofá, mesa, carro, prateleira). PURO.
// Só caixas e cilindros, nos materiais da maquete. Nada de mobília na frente de porta nem em cima do que já é fixo na obra:
// cada móvel procura uma parede livre; quando não cabe, não entra. Não muda área, preço nem escopo.
const FOLGA_PORTA = 0.62;
const bate = (a, b, m = 0) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.z0 < b.z1 + m && a.z1 > b.z0 - m;

export function criaMobilia({ parts, w, d, WALL, padrao }) {
  const alto = padrao === 'Alto'; const eco = padrao === 'Econômico'; const DIV = 0.05;
  // r: ambiente · todos: os do mesmo pavimento · portas: [{ eixo, fixo, c, larg }] · desde: índice da primeira peça fixa dele
  return (r, { f, y0, o, todos, portas, desde, layer = 'volume', fachada = [] }) => {
    const x0 = Math.max(-w / 2 + WALL, r.x0 + DIV); const x1 = Math.min(w / 2 - WALL, r.x1 - DIV); const z0 = Math.max(-d / 2 + WALL, r.z0 + DIV); const z1 = Math.min(d / 2 - WALL, r.z1 - DIV);
    const L = x1 - x0; const P = z1 - z0; if (L < 0.7 || P < 0.7) return;
    const Y = y0 + 0.03; let n = 0;
    const ocupado = [];
    for (const p of parts.slice(desde)) if (p.p[1] - p.s[1] / 2 < y0 + 1.2 && p.s[1] > 0.1) { const rx = p.shape === 'cyl' ? p.s[0] * 2 : p.s[0]; const rz = p.shape === 'cyl' ? p.s[2] * 2 : p.s[2]; ocupado.push({ x0: p.p[0] - rx / 2, x1: p.p[0] + rx / 2, z0: p.p[2] - rz / 2, z1: p.p[2] + rz / 2 }); }
    for (const q of todos) if (q.dentro === r.key) ocupado.push({ x0: q.x0 - 0.06, x1: q.x1 + 0.06, z0: q.z0 - 0.06, z1: q.z1 + 0.06 });
    const passagem = portas.map((p) => (p.eixo === 'x' ? { x0: p.c - p.larg / 2, x1: p.c + p.larg / 2, z0: p.fixo - FOLGA_PORTA, z1: p.fixo + FOLGA_PORTA } : { x0: p.fixo - FOLGA_PORTA, x1: p.fixo + FOLGA_PORTA, z0: p.c - p.larg / 2, z1: p.c + p.larg / 2 }))
      .filter((p) => bate(p, { x0, x1, z0, z1 }));
    // lados sem parede: vizinho do mesmo grupo
    const E = 0.05; const junto = (t) => r.grupo && todos.some((q) => q !== r && q.grupo === r.grupo && t(q));
    const aberto = { N: junto((q) => Math.abs(q.z1 - r.z0) < E && q.x0 < r.x1 - E && q.x1 > r.x0 + E), S: junto((q) => Math.abs(q.z0 - r.z1) < E && q.x0 < r.x1 - E && q.x1 > r.x0 + E), W: junto((q) => Math.abs(q.x1 - r.x0) < E && q.z0 < r.z1 - E && q.z1 > r.z0 + E), E: junto((q) => Math.abs(q.x0 - r.x1) < E && q.z0 < r.z1 - E && q.z1 > r.z0 + E) };
    const fora = { N: r.z0 < -d / 2 + 0.05, S: r.z1 > d / 2 - 0.05, W: r.x0 < -w / 2 + 0.05, E: r.x1 > w / 2 - 0.05 };
    const caixa = (mat, nome, xa, xb, za, zb, y, sy) => { n += 1; parts.push({ shape: 'box', mat, layer, floor: f, order: o + n * 0.01, anim: 'grow', name: nome, movel: true, p: [(xa + xb) / 2, Y + y + sy / 2, (za + zb) / 2], s: [xb - xa, sy, zb - za], id: `${f}/${r.key}/mov${n}` }); };
    const disco = (mat, nome, x, z, raio, y, h) => { n += 1; parts.push({ shape: 'cyl', mat, layer, floor: f, order: o + n * 0.01, anim: 'grow', name: nome, movel: true, p: [x, Y + y + h / 2, z], s: [raio, h, raio], axis: 'y', id: `${f}/${r.key}/mov${n}` }); };
    // desenho no referencial do móvel: a, ao longo da parede; b, da parede para dentro
    const pincel = (lado, a0) => {
      const m = (a, b) => (lado === 'N' ? [x0 + a0 + a, z0 + b] : lado === 'S' ? [x0 + a0 + a, z1 - b] : lado === 'W' ? [x0 + b, z0 + a0 + a] : [x1 - b, z0 + a0 + a]);
      return {
        cx: (mat, nome, a, b, sa, sb, y, sy) => { const [xa, za] = m(a - sa / 2, b - sb / 2); const [xb, zb] = m(a + sa / 2, b + sb / 2); caixa(mat, nome, Math.min(xa, xb), Math.max(xa, xb), Math.min(za, zb), Math.max(za, zb), y, sy); },
        cl: (mat, nome, a, b, raio, y, h) => { const [x, z] = m(a, b); disco(mat, nome, x, z, raio, y, h); },
      };
    };
    const area = (lado, a0, la, lb) => { const q = lado === 'N' ? [x0 + a0, x0 + a0 + la, z0, z0 + lb] : lado === 'S' ? [x0 + a0, x0 + a0 + la, z1 - lb, z1] : lado === 'W' ? [x0, x0 + lb, z0 + a0, z0 + a0 + la] : [x1 - lb, x1, z0 + a0, z0 + a0 + la]; return { x0: q[0], x1: q[1], z0: q[2], z1: q[3] }; };
    const OPOSTO = { N: 'S', S: 'N', W: 'E', E: 'W' };
    // encosta numa parede: tenta as paredes na ordem e os pontos ao longo dela
    const encosta = (la, lb, { lados = ['W', 'E', 'N', 'S'], ts = [0.5, 0, 1, 0.25, 0.75], dentroDaPorta = true, folga = 0.04, alta = false } = {}) => {
      for (const lado of lados) {
        if (aberto[lado] || (alta && fora[lado])) continue;                    // móvel alto não tampa janela
        const T = lado === 'N' || lado === 'S' ? L : P; const Q = lado === 'N' || lado === 'S' ? P : L; if (la > T || lb > Q - 0.05) continue;
        for (const t of ts) {
          const a0 = t * (T - la); const q = area(lado, a0, la, lb);
          if (ocupado.some((k) => bate(q, k, folga)) || (dentroDaPorta && passagem.some((k) => bate(q, k)))) continue;
          ocupado.push(q); return { lado, a0, ...pincel(lado, a0), q };
        }
      }
      return null;
    };
    // solto no meio do ambiente, com passagem em volta
    const solto = (la, lb, { folga = 0.45, ts = [0.5, 0.35, 0.65, 0.2, 0.8] } = {}) => {
      for (const [sx, sz, lado] of L >= P ? [[la, lb, 'N'], [lb, la, 'W']] : [[lb, la, 'W'], [la, lb, 'N']]) {
        if (sx > L - 0.3 || sz > P - 0.3) continue;
        for (const tz of ts) for (const tx of ts) {
          const xa = x0 + 0.15 + tx * (L - 0.3 - sx); const za = z0 + 0.15 + tz * (P - 0.3 - sz); const q = { x0: xa, x1: xa + sx, z0: za, z1: za + sz };
          if (ocupado.some((k) => bate(q, k, folga)) || passagem.some((k) => bate(q, k))) continue;
          ocupado.push(q);
          const m = (a, b) => (lado === 'N' ? [xa + a, za + b] : [xa + b, za + a]);
          return { q, cx: (mat, nome, a, b, sa, sb, y, sy) => { const [xi, zi] = m(a - sa / 2, b - sb / 2); const [xj, zj] = m(a + sa / 2, b + sb / 2); caixa(mat, nome, xi, xj, zi, zj, y, sy); }, cl: (mat, nome, a, b, raio, y, h) => { const [x, z] = m(a, b); disco(mat, nome, x, z, raio, y, h); } };
        }
      }
      return null;
    };
    const mad = alto ? 'nogueira' : eco ? 'neutro' : 'carvalho';
    const cama = (k, la, lb = 1.98) => { k.cx(mad, 'Cabeceira', la / 2, 0.04, la + 0.1, 0.08, 0, 0.95); k.cx(mad, 'Base da cama', la / 2, lb / 2 + 0.06, la, lb, 0, 0.26); k.cx('louca', 'Colchão', la / 2, lb / 2 + 0.06, la - 0.04, lb - 0.04, 0.26, 0.2); k.cx('tecido', 'Colcha', la / 2, lb * 0.66 + 0.06, la + 0.02, lb * 0.62, 0.3, 0.19); const t = la > 1.2 ? [0.27, 0.73] : [0.5]; for (const u of t) k.cx('louca', 'Travesseiro', la * u, 0.32, la * (t.length > 1 ? 0.4 : 0.7), 0.36, 0.46, 0.1); };
    const mesa = (k, la, lb, cad, mat = mad) => { const m = 0.5; k.cx(mat, 'Tampo da mesa', la / 2, lb / 2, la - 2 * m * (cad ? 1 : 0), lb - 2 * m * (cad ? 1 : 0), 0.7, 0.05); k.cx('grafite', 'Pé da mesa', la / 2, lb / 2, (la - (cad ? 1 : 0)) * 0.5, 0.12, 0, 0.7); };
    // mesa com cadeiras dos dois lados: la x lb já inclui as cadeiras
    const mesaPosta = (nC, larga = 0.85, ts = undefined) => { const la = nC * 0.62 + 0.2; const lb = larga + 0.9; const k = solto(la, lb, { folga: 0.3, ...(ts ? { ts } : {}) }); if (!k) return false; k.cx(mad, 'Tampo da mesa', la / 2, lb / 2, la, larga, 0.7, 0.05); k.cx('grafite', 'Pé da mesa', la / 2, lb / 2, la * 0.55, 0.14, 0, 0.7); for (let i = 0; i < nC; i += 1) for (const s of [0, 1]) { const a = 0.1 + 0.62 * (i + 0.5); const b = s ? lb - 0.24 : 0.24; k.cx('tecido', 'Cadeira', a, b, 0.42, 0.42, 0.38, 0.07); k.cx('tecido', 'Encosto', a, s ? lb - 0.04 : 0.04, 0.42, 0.06, 0.45, 0.42); } return true; };
    const estante = (k, la, lb, h, caixas) => { const ns = Math.max(2, Math.round(h / 0.5)); for (const a of [0.03, la - 0.03]) k.cx('grafite', 'Montante', a, lb / 2, 0.06, lb, 0, h); for (let i = 0; i < ns; i += 1) { const y = 0.12 + (i * (h - 0.16)) / (ns - 1); k.cx(caixas === 'livro' ? mad : 'neutro', 'Prateleira', la / 2, lb / 2, la, lb, y, 0.04); if (i < ns - 1 || caixas === 'caixa') { const q = Math.max(1, Math.floor(la / 0.6)); for (let j = 0; j < q; j += 1) if ((i * 3 + j * 2) % 4 !== 3) k.cx(caixas === 'livro' ? (j % 2 ? 'tecido' : 'neutro') : 'papelao', caixas === 'livro' ? 'Livros' : 'Caixa', (la / q) * (j + 0.5), lb / 2, (la / q) * 0.72, lb * 0.7, y + 0.04, Math.min(0.32, (h / ns) * 0.62)); } } };
    const escritorio = () => { const la = 1.4; const k = encosta(la, 1.35, { lados: fora.S || fora.N ? ['W', 'E', 'N', 'S'] : ['N', 'S', 'W', 'E'], ts: [0.3, 0.7, 0, 1, 0.5] }); if (k) { k.cx(mad, 'Mesa de trabalho', la / 2, 0.36, la, 0.66, 0.7, 0.04); for (const a of [0.05, la - 0.05]) k.cx('grafite', 'Pé da mesa', a, 0.36, 0.05, 0.6, 0, 0.7); k.cx('grafite', 'Monitor', la / 2, 0.16, 0.56, 0.04, 0.82, 0.34); k.cx('tecido', 'Cadeira', la / 2, 1.0, 0.46, 0.46, 0.4, 0.08); k.cx('tecido', 'Encosto', la / 2, 1.24, 0.44, 0.06, 0.48, 0.5); k.cx('grafite', 'Pé da cadeira', la / 2, 1.0, 0.08, 0.08, 0, 0.4); } return k; };
    const planta = () => { const k = encosta(0.5, 0.5, { ts: [0, 1] }); if (k) { k.cl('neutro', 'Vaso', 0.25, 0.25, 0.17, 0, 0.36); k.cl('folha', 'Planta', 0.25, 0.25, 0.27, 0.36, 0.5); k.cl('folha', 'Planta', 0.25, 0.25, 0.18, 0.86, 0.24); } };

    switch (r.tipo) {
      case 'quarto': case 'suite': {
        const casal = L * P > 7.4; const la = r.tipo === 'suite' && alto ? 1.8 : casal ? 1.4 : 0.92; const k = encosta(la + 0.9, 2.1, { ts: [0.5, 0.3, 0.7, 0, 1] }) ?? null;
        if (k) { const s = 0.45; const kk = { cx: (m, t, a, b, sa, sb, y, sy) => k.cx(m, t, a + s, b, sa, sb, y, sy) }; cama(kk, la); for (const a of [0.2, la + 0.7]) { k.cx(mad, 'Criado-mudo', a, 0.22, 0.38, 0.36, 0, 0.45); } } else { for (const m of [la, 1.4, 0.92]) { const q = m <= la ? encosta(m, 2.08, { ts: [0, 1, 0.5, 0.25, 0.75], folga: 0.02 }) : null; if (q) { cama(q, m); break; } } }
        const arm = Math.min(2.2, Math.max(1.2, Math.max(L, P) * 0.5)); const a = encosta(arm, 0.55, { alta: true, ts: [0, 1, 0.5] }) ?? encosta(1.0, 0.55, { alta: true, ts: [0, 1, 0.5] }); if (a) { const A = a.q; const l = Math.max(A.x1 - A.x0, A.z1 - A.z0); a.cx(eco ? 'louca' : mad, 'Guarda-roupa', l / 2, 0.28, l, 0.55, 0, 1.12); a.cx('grafite', 'Puxador', l / 2, 0.56, 0.03, 0.02, 0.3, 0.6); }
        break;
      }
      case 'sala': {
        if (r.escritorio) { escritorio(); if (L * P > 9.5) { const e = encosta(1.2, 0.36, { alta: true, ts: [0, 1, 0.5] }); if (e) estante(e, 1.2, 0.36, 1.1, 'livro'); } if (alto) planta(); break; }
        const la = Math.max(L, P) > 4.2 ? 2.1 : 1.7; let par = null;
        for (const lado of ['W', 'E', 'N', 'S']) { const k = encosta(la, 0.92, { lados: [lado], ts: [0.5, 0.75, 0.25, 1, 0] }); if (k) { par = k; break; } }
        if (par) {
          const k = par; k.cx('tecido', 'Sofá', la / 2, 0.48, la, 0.86, 0.08, 0.34); k.cx('tecido', 'Encosto do sofá', la / 2, 0.14, la, 0.22, 0.42, 0.38); for (const a of [0.1, la - 0.1]) k.cx('tecido', 'Braço do sofá', a, 0.48, 0.2, 0.86, 0.42, 0.16);
          if (alto) { k.cx('louca', 'Almofada', la * 0.25, 0.34, 0.42, 0.14, 0.42, 0.34); k.cx('louca', 'Almofada', la * 0.75, 0.34, 0.42, 0.14, 0.42, 0.34); }
          const livre = (par.lado === 'N' || par.lado === 'S' ? P : L); if (livre > 2.5) { const q = area(par.lado, par.a0 + la / 2 - 0.45, 0.9, 1.75); const mq = { ...q }; if (par.lado === 'N') mq.z0 = q.z1 - 0.5; if (par.lado === 'S') mq.z1 = q.z0 + 0.5; if (par.lado === 'W') mq.x0 = q.x1 - 0.5; if (par.lado === 'E') mq.x1 = q.x0 + 0.5; if (!ocupado.some((t) => bate(mq, t)) && !passagem.some((t) => bate(mq, t))) { k.cx('tapete', 'Tapete', la / 2, 1.5, la * 0.95, 1.5, -0.005, 0.02); k.cx(mad, 'Mesa de centro', la / 2, 1.5, 0.9, 0.5, 0.05, 0.3); ocupado.push(mq); } }
          const tv = encosta(1.6, 0.4, { lados: [OPOSTO[par.lado]], ts: [0.5, 0.25, 0.75, 0, 1] }); if (tv) { tv.cx(mad, 'Rack', 0.8, 0.2, 1.6, 0.38, 0.1, 0.36); tv.cx('grafite', 'Televisão', 0.8, 0.12, 1.15, 0.05, 0.52, 0.62); }
        }
        if (!r.apto || r.apto < 9) mesaPosta(L * P > 24 ? 3 : 2, 0.85); if (alto) planta();
        break;
      }
      case 'cozinha': { const g = encosta(0.72, 0.7, { ts: [0, 1, 0.5], folga: 0.02 }); if (g) { g.cx('inox', 'Geladeira', 0.36, 0.35, 0.68, 0.66, 0, 1.15); g.cx('grafite', 'Puxador', 0.12, 0.69, 0.03, 0.02, 0.3, 0.7); } if (L * P > 9 && !alto) mesaPosta(2, 0.75); break; }
      case 'gourmet': { mesaPosta(L * P > 13 ? 3 : 2, 0.85); if (alto) planta(); break; }
      case 'garagem': {
        const nv = r.vagas ?? Math.max(1, Math.floor((L + 0.3) / 2.6)); const emX = P >= 3.75; const comp = Math.min(4.1, (emX ? P : L) - 0.2); if (!emX && L < 3.75) break; const q = Math.min(nv, emX ? Math.floor(L / 2.2) : 1); let feito = 0;
        for (let i = 0; i < q && feito < (r.vagas ? 9 : 3); i += 1) {
          const c = emX ? { x: x0 + (L / q) * (i + 0.5), z: r.zCarro ?? z1 - Math.min(0.35, P - comp - 0.1) - comp / 2 } : { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }; const a = emX ? [1.72, comp] : [comp, 1.72]; const bx = { x0: c.x - a[0] / 2, x1: c.x + a[0] / 2, z0: c.z - a[1] / 2, z1: c.z + a[1] / 2 };
          if (bx.z0 < z0 || bx.z1 > z1 + 0.01 || (r.vagas && i % 2 === 1)) continue; feito += 1;
          const cor = ['carro', 'neutro', 'grafite'][feito % 3]; const k = (m, t, sx, sz, dz, y, sy) => (emX ? caixa(m, t, c.x - sx / 2, c.x + sx / 2, c.z + dz - sz / 2, c.z + dz + sz / 2, y, sy) : caixa(m, t, c.x + dz - sz / 2, c.x + dz + sz / 2, c.z - sx / 2, c.z + sx / 2, y, sy));
          k(cor, 'Carro', 1.72, comp, 0, 0.28, 0.5); k('grafite', 'Vidros do carro', 1.5, 2.1, -0.2, 0.78, 0.36); k(cor, 'Teto do carro', 1.42, 1.5, -0.25, 1.14, 0.06); for (const s of [-1.25, 1.25]) k('grafite', 'Rodas', 1.76, 0.6, s, 0, 0.5);
        }
        break;
      }
      case 'escritorio': { escritorio(); const e = encosta(1.2, 0.34, { alta: true, ts: [0, 1, 0.5] }); if (e) estante(e, 1.2, 0.34, 1.1, 'livro'); break; }
      case 'closet': case 'deposito': { const T = Math.max(L, P); const e = encosta(Math.max(0.8, T - 0.7), 0.4, { ts: [0, 1, 0.5], lados: L > P ? ['N', 'S', 'W', 'E'] : ['W', 'E', 'N', 'S'] }); if (e) estante(e, Math.max(0.8, T - 0.7), 0.4, 1.12, r.tipo === 'closet' ? 'livro' : 'caixa'); break; }
      case 'reuniao': { if (!mesaPosta(L > 4 || P > 4 ? 4 : 3, 1.0)) mesaPosta(2, 0.9); const t = encosta(1.2, 0.1, { alta: true, ts: [0.5] }); if (t) t.cx('grafite', 'Tela', 0.6, 0.04, 1.2, 0.05, 0.6, 0.55); break; }
      case 'copa': { if (!mesaPosta(2, 0.75)) { const m = encosta(0.8, 0.6, { ts: [1, 0, 0.5] }); if (m) m.cx(mad, 'Mesa', 0.4, 0.3, 0.8, 0.56, 0.7, 0.04); } break; }
      case 'estoque': case 'almoxarifado': { const T = Math.max(L, P); const lados = L > P ? ['N', 'S', 'W', 'E'] : ['W', 'E', 'N', 'S']; for (let i = 0; i < 3; i += 1) { const la = Math.min(T - 0.3, 3); const e = encosta(la, 0.5, { alta: false, lados, ts: [0, 1, 0.5] }) ?? encosta(1.2, 0.5, { lados, ts: [0, 1, 0.5] }); if (!e) break; const c = Math.max(e.q.x1 - e.q.x0, e.q.z1 - e.q.z0); estante(e, c, 0.5, 1.15, 'caixa'); } break; }
      case 'provador': { const lado = [['N', L], ['S', L], ['W', P], ['E', P]].filter(([k]) => !aberto[k]); for (const [k, T] of lado) { const c = Math.min(3, Math.floor((T - 0.05) / 0.95)); if (c < 1) continue; const e = encosta(c * 0.95, 1.0, { lados: [k], ts: [0, 1, 0.5] }); if (!e) continue; for (let i = 0; i < c; i += 1) { e.cx('neutro', 'Divisória do provador', 0.95 * (i + 1) - 0.03, 0.5, 0.05, 1.0, 0, 1.12); e.cx('inox', 'Espelho', 0.95 * i + 0.46, 0.03, 0.5, 0.03, 0.2, 0.85); e.cx(alto ? 'nogueira' : 'tecido', 'Cortina', 0.95 * i + 0.3, 0.98, 0.5, 0.04, 0.1, 1.0); } break; } break; }
      case 'refeitorio': { for (let i = 0; i < 3; i += 1) if (!mesaPosta(3, 0.8, [0.05, 0.95, 0.5]) && !mesaPosta(2, 0.8, [0.05, 0.95, 0.5])) break; break; }
      case 'salao': { for (let i = 0; i < 6; i += 1) if (!mesaPosta(2, 0.85, [0.04, 0.5, 0.96, 0.27, 0.73])) break; if (alto) planta(); break; }
      case 'academia': { for (let i = 0; i < 4; i += 1) { const e = encosta(0.8, 1.75, { ts: [0, 0.33, 0.66, 1], folga: 0.25 }); if (!e) break; if (i % 2 === 0) { e.cx('grafite', 'Esteira', 0.4, 0.9, 0.7, 1.6, 0, 0.16); e.cx('neutro', 'Painel da esteira', 0.4, 0.2, 0.66, 0.08, 0.16, 0.95); } else { e.cx('tecido', 'Banco', 0.4, 1.0, 0.34, 1.2, 0.3, 0.12); e.cx('grafite', 'Suporte', 0.4, 0.3, 0.8, 0.08, 0, 1.1); } } break; }
      case 'vestiario': break;
      default: break;
    }
  };
}

// Salão da loja: expositores conforme o padrão. Área livre do galpão: estantes e paletes, em quantidade que cresce com a área.
export function mobiliaDoSalao({ parts, w, d, WALL, padrao, kind, f, y0, o, comodos, portas, desde = 0 }) {
  const S = comodos.filter((r) => r.tipo === 'livre'); if (!S.length) return;
  const alto = padrao === 'Alto'; const eco = padrao === 'Econômico'; const Y = y0 + 0.03; let n = 0;
  const caixa = (mat, nome, x, z, sx, sz, y, sy) => { n += 1; parts.push({ shape: 'box', mat, layer: 'volume', floor: f, order: o + n * 0.004, anim: 'grow', name: nome, movel: true, p: [x, Y + y + sy / 2, z], s: [sx, sy, sz], id: `${f}/salao/mov${n}` }); };
  const cheio = [];                                                          // tudo o que não é área livre, mais o que já está no piso
  for (const r of comodos) if (r.tipo !== 'livre') cheio.push({ x0: r.x0 - 0.75, x1: r.x1 + 0.75, z0: r.z0 - 0.75, z1: r.z1 + 0.75 });
  for (const p of parts.slice(desde)) if (/Balcão/.test(p.name)) cheio.push({ x0: p.p[0] - p.s[0] / 2 - 0.9, x1: p.p[0] + p.s[0] / 2 + 0.9, z0: p.p[2] - p.s[2] / 2 - 0.9, z1: p.p[2] + p.s[2] / 2 + 0.9 });
  for (const p of portas ?? []) cheio.push(p);
  const X0 = -w / 2 + WALL; const X1 = w / 2 - WALL; const Z0 = -d / 2 + WALL; const Z1 = d / 2 - WALL;
  const livre = (q) => q.x0 > X0 && q.x1 < X1 && q.z0 > Z0 && q.z1 < Z1 && !cheio.some((k) => bate(q, k));
  const poe = (x, z, sx, sz, fn) => { const q = { x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2 }; if (!livre(q)) return false; const v = kind === 'COMERCIAL' ? 0.85 : 0.2; cheio.push({ x0: q.x0 - v, x1: q.x1 + v, z0: q.z0 - v * 0.85, z1: q.z1 + v * 0.85 }); fn(); return true; };
  if (kind === 'COMERCIAL') {
    // três desenhos: gôndola simples, arara com mesa e, no Alto, mesas baixas com área de estar
    const px = 0.45; const pz = 0.4; const sx = alto ? 1.6 : 1.5; const sz = alto ? 0.8 : 0.6; let k = 0;
    for (let z = Z1 - 0.95; z > Z0 + 0.5; z -= pz) for (let x = X0 + 1.05; x < X1 - 0.8 && k < 20; x += px) poe(x, z, sx, sz, () => {
      k += 1;
      if (eco) { caixa('neutro', 'Gôndola', x, z, sx, 0.08, 0, 1.0); for (const y of [0.1, 0.45, 0.8]) caixa('neutro', 'Prateleira', x, z, sx, sz, y, 0.04); caixa('papelao', 'Produtos', x - 0.3, z + 0.16, 0.5, 0.2, 0.49, 0.2); }
      else if (alto) { if (k % 4 === 0) { caixa('tecido', 'Sofá', x, z, 1.5, 0.74, 0.08, 0.34); caixa('tecido', 'Encosto do sofá', x, z - 0.28, 1.5, 0.18, 0.42, 0.34); } else { caixa('nogueira', 'Mesa expositora', x, z, sx, sz, 0.62, 0.06); caixa('grafite', 'Base da mesa', x, z, sx * 0.7, sz * 0.4, 0, 0.62); caixa('tecido', 'Produtos', x - 0.4, z, 0.34, 0.34, 0.68, 0.16); caixa('louca', 'Produtos', x + 0.35, z, 0.42, 0.3, 0.68, 0.1); } }
      else if (k % 2) { caixa('grafite', 'Arara', x, z, sx, 0.05, 1.08, 0.04); for (const s of [-0.7, 0.7]) caixa('grafite', 'Pé da arara', x + s, z, 0.04, 0.44, 0, 1.08); for (let i = 0; i < 6; i += 1) caixa(i % 2 ? 'tecido' : 'neutro', 'Roupa', x - 0.55 + i * 0.22, z, 0.06, 0.4, 0.4, 0.66); }
      else { caixa('carvalho', 'Mesa expositora', x, z, sx, sz, 0.66, 0.05); caixa('neutro', 'Base da mesa', x, z, sx * 0.8, sz * 0.5, 0, 0.66); caixa('tecido', 'Produtos', x - 0.3, z, 0.4, 0.34, 0.71, 0.14); }
    });
    return;
  }
  // galpão: porta-paletes em fileiras no fundo, paletes perto das docas e, no Alto, faixas de circulação pintadas no piso
  const nivel = eco ? 1 : alto ? 3 : 2; const comp = 5.4; const fundo = 1.1; const passoZ = alto ? 3.6 : 4.2; const passoX = comp + 1.6; let e = 0; const max = eco ? 6 : 18; const largura = X1 - X0;
  const nx = Math.max(1, Math.floor((largura - 1.4) / passoX)); const sobra = (largura - nx * passoX + 1.6) / 2;
  for (let z = Z0 + 1.1; z < Z1 - 5.6 && e < max; z += passoZ) for (let i = 0; i < nx && e < max; i += 1) {
    const x = X0 + sobra + comp / 2 + i * passoX; if (eco && (i + Math.round(z)) % 2) continue;
    poe(x, z, comp, fundo, () => {
      e += 1; const H = 0.12 + nivel * 0.62;
      if (nivel > 1) { for (const s of [-1, 0, 1]) caixa(alto ? 'carro' : 'grafite', 'Montante do porta-palete', x + s * (comp / 2 - 0.05), z, 0.1, fundo, 0, H); for (let l = 1; l < nivel; l += 1) { for (const s of [-1, 1]) caixa('amarelo', 'Longarina', x, z + s * (fundo / 2 - 0.05), comp, 0.09, l * 0.62, 0.07); }; }
      for (let l = 0; l < nivel; l += 1) for (const s of [-1.75, -0.6, 0.6, 1.75]) if ((l + e + Math.round(s * 2)) % 4) caixa('papelao', 'Palete com carga', x + s * 1.05, z, 0.95, 0.9, l * 0.62 + (l ? 0.08 : 0.02), 0.44);
    });
  }
  if (alto) { const z = Z1 - 4.4; const xs = S.reduce((m, r) => Math.max(m, r.x1), -99); const xi = S.reduce((m, r) => Math.min(m, r.x0), 99); caixa('faixa', 'Faixa de circulação', (Math.max(X0, xi) + Math.min(X1, xs)) / 2, z, Math.min(X1, xs) - Math.max(X0, xi) - 0.6, 0.14, 0, 0.012); caixa('faixa', 'Faixa de circulação', (Math.max(X0, xi) + Math.min(X1, xs)) / 2, z + 1.9, Math.min(X1, xs) - Math.max(X0, xi) - 0.6, 0.14, 0, 0.012); }
  // empilhadeira na circulação
  poe(X0 + largura * 0.34, Z1 - 3.4, 2.6, 1.3, () => { const x = X0 + largura * 0.34; const z = Z1 - 3.4; caixa('amarelo', 'Empilhadeira', x, z, 1.7, 1.0, 0.2, 0.6); caixa('grafite', 'Rodas', x, z, 1.4, 1.1, 0, 0.36); caixa('grafite', 'Cabine', x - 0.2, z, 0.9, 0.9, 0.8, 0.75); caixa('grafite', 'Torre', x + 0.95, z, 0.12, 0.8, 0, 1.6); caixa('neutro', 'Garfos', x + 1.45, z, 0.95, 0.6, 0.06, 0.05); });
}
