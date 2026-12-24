// Árvores da maquete de arquitetura, montadas no navegador a partir da receita do JSON (galhos, cachos e folhas em
// centímetros, tirados das famílias do modelo). Funções puras, sem three.js, testadas em orcamento-src/tests.
const T = (1 + Math.sqrt(5)) / 2;
const ICO_V = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map((v) => v.map((c) => c / Math.hypot(1, T)));
const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
const OCT_V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const OCT_F = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]];
const LADOS = 5;

export function inteiros(b64) {
  if (!b64) return new Int16Array(0);
  const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i += 1) u[i] = s.charCodeAt(i);
  return new Int16Array(u.buffer);
}
// variação de tom por cacho, sempre a mesma (nada de Math.random: a maquete é igual em toda visita)
const ruido = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
const rgb = (h) => [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);

// Malha de uma espécie, na origem e com Z para cima, em metros: { pos, cor } sem índice, cor em sRGB (0 a 1).
export function malhaArvore(e, simples = false) {
  const pos = []; const cor = [];
  const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); cor.push(...k, ...k, ...k); };
  const g = inteiros(e.galhos); const lenho = e.nome.startsWith('Palmeira') ? [0.6, 0.57, 0.52] : [0.36, 0.3, 0.25];
  for (let i = 0; i < g.length; i += 8) {
    const a = [g[i] / 100, g[i + 1] / 100, g[i + 2] / 100]; const b = [g[i + 3] / 100, g[i + 4] / 100, g[i + 5] / 100];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const L = Math.hypot(...d) || 1; const z = d.map((v) => v / L);
    const w = Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let x = [w[1] * z[2] - w[2] * z[1], w[2] * z[0] - w[0] * z[2], w[0] * z[1] - w[1] * z[0]]; const lx = Math.hypot(...x); x = x.map((v) => v / lx);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const anel = (c, r) => Array.from({ length: LADOS }, (_, k) => { const t = (k / LADOS) * 2 * Math.PI; return c.map((v, j) => v + r * (Math.cos(t) * x[j] + Math.sin(t) * y[j])); });
    const A = anel(a, g[i + 6] / 100); const B = anel(b, g[i + 7] / 100);
    for (let k = 0; k < LADOS; k += 1) { const n = (k + 1) % LADOS; tri(A[k], A[n], B[n], lenho); tri(A[k], B[n], B[k], lenho); }
  }
  const tons = []; for (const [h, n] of e.cores) for (let i = 0; i < n; i += 1) tons.push(h);
  const c = inteiros(e.cachos); const [V, F] = simples ? [OCT_V, OCT_F] : [ICO_V, ICO_F];
  for (let i = 0, q = 0; i < c.length; i += 5, q += 1) {
    const t = ruido(q) * 2 * Math.PI; const co = Math.cos(t); const si = Math.sin(t); const f = 0.86 + 0.28 * ruido(q + 0.5); const k = rgb(tons[q]).map((v) => Math.min(1, v * f));
    const P = V.map(([a, b, h], j) => { const s = 0.84 + 0.32 * ruido(q * 13 + j); return [c[i] / 100 + s * (c[i + 3] / 100) * (a * co - b * si), c[i + 1] / 100 + s * (c[i + 3] / 100) * (a * si + b * co), c[i + 2] / 100 + s * (c[i + 4] / 100) * h]; });
    for (const [a, b, d] of F) tri(P[a], P[b], P[d], k);
  }
  // palmeira: cada folha é a sua nervura (5 pontos) com folíolos dos dois lados
  const l = inteiros(e.folhas);
  for (let i = 0, q = 0; i < l.length; i += 15, q += 1) {
    const N = Array.from({ length: 5 }, (_, j) => [l[i + j * 3] / 100, l[i + j * 3 + 1] / 100, l[i + j * 3 + 2] / 100]); const k = rgb(tons[q]);
    for (let j = 0; j < 4; j += 1) for (const m of [0, 0.5]) {
      const a = N[j].map((v, e2) => v + (N[j + 1][e2] - v) * m); const b = N[j].map((v, e2) => v + (N[j + 1][e2] - v) * (m + 0.42));
      const dx = N[j + 1][0] - N[j][0]; const dy = N[j + 1][1] - N[j][1]; const L = Math.hypot(dx, dy) || 1; const larg = 0.42 * Math.sin(Math.PI * Math.min(0.94, (j + m + 0.7) / 5));
      for (const s of [1, -1]) tri(a, b, [b[0] - (s * dy / L) * larg + (dx / L) * 0.12, b[1] + (s * dx / L) * larg + (dy / L) * 0.12, b[2] - larg * 0.45], k);
    }
  }
  return { pos: new Float32Array(pos), cor: new Float32Array(cor) };
}

// Todas as árvores do lote numa malha só, já nos eixos da cena (Y para cima), com um trecho de faces por árvore.
export function plantar({ especies, onde }, simples = false) {
  const M = especies.map((e) => malhaArvore(e, simples)); const n = onde.reduce((a, [k]) => a + M[k].pos.length, 0);
  const pos = new Float32Array(n); const cor = new Float32Array(n); const pecas = []; let o = 0;
  for (const [k, x, y, z, giro, edificacao = 0] of onde) {
    const { pos: P, cor: C } = M[k]; const a = (giro * Math.PI) / 180; const co = Math.cos(a); const si = Math.sin(a);
    for (let i = 0; i < P.length; i += 3) {
      const u = P[i] * co - P[i + 1] * si + x; const v = P[i] * si + P[i + 1] * co + y;
      pos[o + i] = u; pos[o + i + 1] = P[i + 2] + z; pos[o + i + 2] = -v;
    }
    cor.set(C, o); pecas.push([especies[k].nome, edificacao, o / 9, P.length / 9, '']); o += P.length;
  }
  return { pos, cor, pecas };
}
