import * as C from "../vendor/three/build/three.module.js";
const k = 3, X = 0.14, Mo = 0.45, _o = 0.16, to = 0.25, W = 0.15, Q = 0.15, Eo = 8, ut = 200, ft = 1.5, jo = 4.5, Go = 8, mt = {
  ARQUITETURA: "arquitetura",
  ESTRUTURAL: "estrutura",
  HIDROSSANITARIO: "hidrossanitario",
  ELETRICA: "eletrica",
  INCENDIO: "incendio",
  GAS_GLP: "gas",
  TERRAPLENAGEM: "terreno"
}, So = ["Alto", "amplo"], ht = ["Econômico", "compacto"], pt = ["Médio", "confortavel"], xo = (o) => Math.round(o * 100) / 100, Uo = (o, l, n) => Array.from({ length: n + 1 }, (t, r) => o + (l - o) * r / n);
function xt(o = {}) {
  const l = (E) => Number.isFinite(Number(E)) && Number(E) > 0 ? Number(E) : null, n = Number.isInteger(o.floors) && o.floors > 0 && o.floors <= ut ? o.floors : null, t = Math.min(Eo, n ?? 2), r = l(o.areaTotal), d = l(o.areaProj), c = d ?? (r ? r / (n ?? t) : null), h = [...new Set((o.services ?? []).map((E) => mt[E]).filter(Boolean))], i = h.includes("terreno"), u = c !== null || h.some((E) => E !== "terreno") || !i, v = (E) => {
    const g = Math.sqrt(E * ft), q = xo(g) > 0 ? xo(g) : g, R = E / q, w = xo(R) > 0 ? xo(R) : R;
    return [q, w].every((A) => Number.isFinite(A) && A > 0) ? { w: q, d: w } : null;
  }, D = c !== null ? v(c) : null, { w: y, d: s } = D ?? v(96);
  return {
    w: y,
    d: s,
    floors: t,
    floorsDeclared: n,
    floorsKnown: n !== null,
    floorsExtra: n !== null && n > Eo ? n - Eo : 0,
    hasArea: D !== null,
    areaProj: c,
    areaTotal: r,
    areaTerreno: l(o.areaTerreno),
    areaProjSource: d !== null ? "informada" : c !== null ? "media" : null,
    typology: o.typology ?? null,
    standard: o.standard ?? null,
    // faixa de desenho (só casa): 'eco', 'medio', 'alto' ou null quando a pessoa não declarou o padrão
    tier: (o.typology ?? "CASA") !== "CASA" ? null : So.includes(o.standard) ? "alto" : pt.includes(o.standard) ? "medio" : ht.includes(o.standard) ? "eco" : null,
    modern: (o.typology ?? "CASA") === "CASA" && So.includes(o.standard),
    layers: h.filter((E) => E !== "terreno"),
    terrain: i,
    hasBuilding: u,
    pitched: (o.typology ?? "CASA") === "CASA" && t <= 3 && !So.includes(o.standard)
  };
}
function yt(o) {
  const l = [], { w: n, d: t, floors: r } = o, d = new Set(o.layers), c = Math.max(1, Math.min(Go, Math.round(n / jo))), h = Math.max(1, Math.min(Go, Math.round(t / jo))), i = Uo(-n / 2 + to / 2, n / 2 - to / 2, c), u = Uo(-t / 2 + to / 2, t / 2 - to / 2, h), v = Q + r * k, D = (e) => e.s.every((a) => Number.isFinite(a) && a > 0) && e.p.every(Number.isFinite), y = (e) => (D(e) && l.push(e), e), s = (e, a, m, x, f, b, M, L = "grow") => y({ shape: "box", mat: e, layer: a, floor: m, order: x, anim: L, name: f, p: b, s: M }), E = (e) => (e.keep = !0, e), g = (e, a, m, x, f, b, M, L, T = "y", I = "grow") => y({ shape: "cyl", mat: e, layer: a, floor: m, order: x, anim: I, name: f, p: b, s: [M, L, M], axis: T }), q = { w: n, d: t, top: v, height: v, nx: c, nz: h, xs: i, zs: u };
  if (!o.hasBuilding) return { parts: l, dims: { ...q, height: 0.5 }, stages: [] };
  const R = 1.5, w = 2.7, A = 8 * 0.28 + 1.15, S = i[c] - i[c - 1], $ = !(u[1] - u[0] >= A + 0.4) || S < w + 0.5 || S >= w + 0.5 + R, z = i[c] - R - W, F = i[c - 1] + (z - i[c - 1]) * 0.62, _ = o.typology === "CASA" && o.modern && o.floorsKnown && r === 2 && c >= 3 && S >= 2 * R && $ && z - F - 0.9 > 0 ? R : 0;
  let p = null;
  if (r > 1 && i[c] - i[c - 1] >= w + 0.5 + _ && u[1] - u[0] >= A + 0.4) {
    const e = i[c] - 0.35 - _, a = u[0] + 0.35;
    p = { x0: e - w, x1: e, z0: a, z1: a + A };
  }
  const O = (e) => 10 + 3 * e, uo = (e) => 11 + 3 * e, yo = (e) => 9 + 3 * e, Y = (e) => 40 + e, N = 50, fo = { hidrossanitario: 55, eletrica: 57, incendio: 59, gas: 61 };
  for (let e = 0; e <= r; e += 1) {
    const a = Q + e * k - X / 2, m = e === 0 ? "Piso térreo" : e === r ? "Laje de cobertura" : "Laje";
    if (p && e > 0 && e < r) {
      const x = yo(e);
      s("laje", "volume", e, x, m, [(-n / 2 + p.x0) / 2, a, 0], [p.x0 + n / 2, X, t], "drop"), s("laje", "volume", e, x, m, [(p.x1 + n / 2) / 2, a, 0], [n / 2 - p.x1, X, t], "drop"), s("laje", "volume", e, x, m, [(p.x0 + p.x1) / 2, a, (-t / 2 + p.z0) / 2], [p.x1 - p.x0, X, p.z0 + t / 2], "drop"), s("laje", "volume", e, x, m, [(p.x0 + p.x1) / 2, a, (p.z1 + t / 2) / 2], [p.x1 - p.x0, X, t / 2 - p.z1], "drop");
    } else s("laje", "volume", e, yo(e), m, [0, a, 0], [n, X, t], "drop");
  }
  if (d.has("estrutura")) {
    for (const e of i) for (const a of u)
      s("fundacao", "estrutura", -1, 0, "Sapata", [e, -1, a], [1.1, 0.4, 1.1], "drop"), s("concreto", "estrutura", -1, 1, "Arranque do pilar", [e, (-0.8 + Q - X) / 2, a], [to, Q - X + 0.8, to]);
    for (const e of u) s("fundacao", "estrutura", -1, 2, "Viga baldrame", [0, -0.2, e], [n - to, 0.4, 0.2], "drop");
    for (const e of i) s("fundacao", "estrutura", -1, 2, "Viga baldrame", [e, -0.2, 0], [0.2, 0.4, t - to], "drop");
    for (let e = 0; e < r; e += 1) {
      const a = Q + e * k, m = k - X;
      i.forEach((f, b) => u.forEach((M, L) => s("concreto", "estrutura", e, O(e) + (b + L) * 0.03, "Pilar", [f, a + m / 2, M], [to, m, to])));
      const x = a + k - X - (Mo - X) / 2;
      for (const f of u) s("concreto", "estrutura", e, uo(e), "Viga", [0, x, f], [n - to, Mo - X, _o], "drop");
      for (const f of i) s("concreto", "estrutura", e, uo(e) + 0.3, "Viga", [f, x, 0], [_o, Mo - X, t - to], "drop");
    }
  }
  const U = k - X, ao = d.has("arquitetura"), co = (e, a, m, x, f, b, M, L = !1) => {
    const T = Q + e * k, I = x - m, G = (m + x) / 2, j = (ho, go, po, Lo, Do = "parede", Fo = "Parede", ko = W, Oo = "volume", No = Y(e)) => f ? s(Do, Oo, e, No, Fo, [ho, go, a], [po, Lo, ko]) : s(Do, Oo, e, No, Fo, [a, go, ho], [ko, Lo, po]);
    if (!b || I < 1.6) {
      j(G, T + U / 2, I, U);
      return;
    }
    const K = L === "curtain", eo = L === "wide", io = o.tier === "eco", no = M ? o.modern ? 1.2 : 0.95 : K ? I - 0.5 : eo ? Math.min(2.8, I * 0.65) : L ? Math.min(3.8, I * 0.8) : io ? Math.min(1.2, I * 0.4) : Math.min(2, I * 0.5), so = M ? 0 : K ? 0.06 : eo ? 0.9 : L ? 0.25 : io ? 1.1 : 1, V = M ? o.modern ? 2.6 : 2.15 : K ? U - 0.06 : eo ? 2.15 : L ? 2.45 : 2.15, lo = (I - no) / 2;
    if (j(m + lo / 2, T + U / 2, lo, U), j(x - lo / 2, T + U / 2, lo, U), so > 0 && j(G, T + so / 2, no, so), j(G, T + (V + U) / 2, no, U - V), M ? E(j(G, T + V / 2, no, V, ao ? "porta" : "neutro", "Porta", 0.05, ao ? "arquitetura" : "volume", Y(e) + 0.5)) : j(G, T + (so + V) / 2, no, V - so, "vidro", K ? "Pele de vidro" : "Janela", 0.04, "volume", Y(e) + 0.5), K) for (const ho of [-1, 1]) j(G + ho * no / 6, T + (so + V) / 2, 0.06, V - so, "esquadria", "Esquadria", 0.09, "volume", Y(e) + 0.6);
  }, Z = Math.floor(c / 2), mo = Z + 1 < c ? Z + 1 : -1;
  for (let e = 0; e < r; e += 1) {
    for (let a = 0; a < c; a += 1) {
      const m = a === Z, x = !o.modern || !m || e === 0, f = o.modern ? a === mo && e < 2 ? "curtain" : !0 : o.tier === "medio" ? "wide" : !1, b = e === 0 && _ && a === c - 1 ? i[c] - _ : i[a + 1];
      co(e, t / 2 - W / 2, i[a], b, !0, x, e === 0 && m, f), co(e, -t / 2 + W / 2, i[a], b, !0, !0, !1, o.modern);
    }
    for (let a = 0; a < h; a += 1)
      co(e, -n / 2 + W / 2, u[a], u[a + 1], !1, a % 2 === 0, !1), co(e, n / 2 - W / 2 - (e === 0 ? _ : 0), u[a], u[a + 1], !1, a % 2 === 1 || h === 1, !1);
  }
  if (d.has("arquitetura")) {
    const e = h >= 2 ? u[Math.round(h / 2)] : xo(t * 0.12);
    for (let a = 0; a < r; a += 1) {
      const m = Q + a * k;
      for (let x = 0; x < c; x += 1) {
        const f = i[x], b = a === 0 && _ && x === c - 1 ? i[c] - _ - W : i[x + 1];
        if (p && x === c - 1 && e < p.z1 + 0.2) continue;
        const M = f + (b - f) * 0.62;
        s("parede", "arquitetura", a, Y(a) + 0.2, "Divisória", [(f + M) / 2, m + U / 2, e], [M - f, U, 0.1]), s("parede", "arquitetura", a, Y(a) + 0.2, "Divisória", [(M + 0.9 + b) / 2, m + U / 2, e], [b - M - 0.9, U, 0.1]), s("parede", "arquitetura", a, Y(a) + 0.2, "Divisória", [M + 0.45, m + (2.15 + U) / 2, e], [0.9, U - 2.15, 0.1]);
      }
      for (let x = 1; x < c; x += 1) {
        if (p && x === c - 1) continue;
        const f = -t / 2 + W;
        s("parede", "arquitetura", a, Y(a) + 0.3, "Divisória", [i[x], m + U / 2, (f + e) / 2], [0.1, U, e - f]);
      }
    }
    if (p) {
      const a = k / 16;
      for (let m = 0; m < r - 1; m += 1) {
        const x = Q + m * k;
        for (let f = 0; f < 8; f += 1)
          s("escada", "arquitetura", m, Y(m) + 0.6 + f * 0.02, "Escada", [p.x0 + 0.65, x + (f + 1) * a - 0.09, p.z0 + (f + 0.5) * 0.28], [1.2, 0.18, 0.28], "drop"), s("escada", "arquitetura", m, Y(m) + 0.8 + f * 0.02, "Escada", [p.x1 - 0.65, x + (9 + f) * a - 0.09, p.z0 + 8 * 0.28 - (f + 0.5) * 0.28], [1.2, 0.18, 0.28], "drop");
        s("escada", "arquitetura", m, Y(m) + 0.78, "Patamar", [(p.x0 + p.x1) / 2, x + 8.5 * a - 0.09, p.z0 + 8 * 0.28 + 0.55], [p.x1 - p.x0 - 0.1, 0.18, 1.1], "drop");
      }
    }
  }
  let J = 0;
  if (o.pitched) {
    const e = o.tier === "eco" ? 0.35 : 0.6;
    J = xo(Math.min(3.5, (t / 2 + e) * (o.tier === "eco" ? 0.28 : 0.36))), y({ shape: "gable", mat: "telhado", layer: "volume", floor: r, order: N, anim: "drop", name: "Telhado", p: [0, v, 0], s: [n + 2 * e, J, t + 2 * e] });
  } else if (o.modern && r === 1)
    J = 0.28, s("concreto", "volume", r, N, "Laje em balanço", [0, v + J / 2, 0.45], [n + 1.2, J, t + 1.9], "drop");
  else {
    J = o.modern ? 0.6 : 1.1;
    const e = v + J / 2;
    s("parede", "volume", r, N, "Platibanda", [0, e, t / 2 - W / 2], [n, J, W]), s("parede", "volume", r, N, "Platibanda", [0, e, -t / 2 + W / 2], [n, J, W]), s("parede", "volume", r, N, "Platibanda", [-n / 2 + W / 2, e, 0], [W, J, t - 2 * W]), s("parede", "volume", r, N, "Platibanda", [n / 2 - W / 2, e, 0], [W, J, t - 2 * W]);
  }
  if (o.tier === "medio") {
    const e = t / 2, a = 1.8, m = i[Z] - 0.2, x = i[Z + 1] + 0.2, f = (m + x) / 2, b = x - m, M = Q + k, L = ao ? "madeira" : "neutro", T = ao ? "arquitetura" : "volume";
    s("piso", "volume", -1, N + 0.2, "Piso da varanda", [f, 0.075, e + a / 2], [b, 0.15, a], "drop"), s("laje", "volume", 0, N - 0.5, "Cobertura da varanda", [f, M - 0.08, e + a / 2], [b, 0.16, a], "drop");
    for (const I of [m + 0.1, x - 0.1]) E(s(L, T, 0, N - 0.55, "Pilar da varanda", [I, (0.15 + M - 0.16) / 2, e + a - 0.1], [0.16, M - 0.16 - 0.15, 0.16]));
    if (r >= 2) {
      s("parede", "volume", 1, N - 0.2, "Guarda-corpo", [f, M + 0.5, e + a - 0.05], [b, 1, 0.1]);
      for (const I of [m + 0.05, x - 0.05]) s("parede", "volume", 1, N - 0.2, "Guarda-corpo", [I, M + 0.5, e + (a - 0.1) / 2], [0.1, 1, a - 0.1]);
    }
  }
  let B = null;
  if (o.modern) {
    const e = Math.min(r, 2), a = e * k - X, m = t / 2, x = ao ? "madeira" : "neutro", f = ao ? "arquitetura" : "volume";
    {
      const L = i[Z] + to / 2, T = i[Z + 1] - to / 2, I = (L + T) / 2, G = 1.2, j = 2.6, K = ao ? "pedra" : "neutro", eo = Math.min(T - L, G + 1.8), io = (eo - G) / 2;
      E(s(K, f, 0, Y(0) + 0.7, "Revestimento", [I - eo / 2 + io / 2, Q + a / 2, m + 0.04], [io, a, 0.08])), E(s(K, f, 0, Y(0) + 0.7, "Revestimento", [I + eo / 2 - io / 2, Q + a / 2, m + 0.04], [io, a, 0.08])), E(s(K, f, 0, Y(0) + 0.7, "Revestimento", [I, Q + (j + a) / 2, m + 0.04], [G, a - j, 0.08])), s("piso", "volume", -1, N + 0.2, "Caminho de entrada", [I, 0.02, m + 2.3], [1.8, 0.04, 2.8], "drop");
    }
    if (r >= 2) {
      const L = mo >= 0 ? mo : Z, T = i[Z] - 0.2, I = i[L + 1] + 0.2, G = Q + e * k + (r === 2 ? 0.6 : 0), j = 0.9, K = 0.32;
      if (s("parede", "volume", 0, N - 0.6, "Pórtico", [T + K / 2, G / 2, m + j / 2], [K, G, j]), s("parede", "volume", 0, N - 0.6, "Pórtico", [I - K / 2, G / 2, m + j / 2], [K, G, j]), s("parede", "volume", 0, N - 0.4, "Pórtico", [(T + I) / 2, G - K / 2, m + j / 2], [I - T - 2 * K, K, j], "drop"), E(s(x, f, 0, N - 0.3, "Forro do pórtico", [(T + I) / 2, G - K - 0.03, m + j / 2], [I - T - 2 * K, 0.06, j - 0.06], "drop")), Z >= 1) {
        const eo = -n / 2, io = T, no = io - eo, so = (eo + io) / 2, V = 2.6, lo = Q + k;
        s("laje", "volume", 0, N - 0.5, "Marquise da garagem", [so, lo - 0.1, m + V / 2], [no, 0.2, V], "drop"), s("parede", "volume", 0, N - 0.55, "Parede da garagem", [eo + 0.12, (lo - 0.2) / 2, m + V / 2], [0.24, lo - 0.2, V]), s("vidro", "volume", 1, N - 0.2, "Guarda-corpo", [so, lo + 0.5, m + V - 0.04], [no - 0.1, 1, 0.04]);
        const ho = Q + 2 * k - 0.09, go = Math.max(3, Math.round(no / 0.55));
        E(s(x, f, 1, N - 0.15, "Pergolado", [eo + 0.09, lo + (k - 0.34) / 2, m + V - 0.09], [0.18, k - 0.34, 0.18])), E(s(x, f, 1, N - 0.12, "Pergolado", [so, ho - 0.17, m + V - 0.09], [no, 0.16, 0.14], "drop"));
        for (let po = 0; po < go; po += 1) E(s(x, f, 1, N - 0.1 + po * 0.02, "Pergolado", [eo + no * (po + 0.5) / go, ho, m + V / 2], [0.09, 0.16, V], "drop"));
        s("piso", "volume", -1, N + 0.2, "Piso da garagem", [so, 0.02, m + (V + 1.6) / 2], [no - 0.3, 0.04, V + 1.6], "drop");
      }
    }
    const b = xo(Math.min(7, Math.max(3.5, t * 0.55))), M = 3.4;
    if (B = { x: n / 2 + 2 + M / 2, z: -t / 2 + b / 2 + 0.4, w: M, d: b }, d.has("hidrossanitario")) {
      const L = fo.hidrossanitario + 1.5, T = 0.4, I = 0.8;
      s("deck", "hidrossanitario", -1, L, "Deck da piscina", [B.x, T / 2, B.z - b / 2 - I / 2], [M + 2 * I, T, I], "drop"), s("deck", "hidrossanitario", -1, L, "Deck da piscina", [B.x, T / 2, B.z + b / 2 + I / 2], [M + 2 * I, T, I], "drop"), s("deck", "hidrossanitario", -1, L, "Deck da piscina", [B.x - M / 2 - I / 2, T / 2, B.z], [I, T, b], "drop"), s("deck", "hidrossanitario", -1, L, "Deck da piscina", [B.x + M / 2 + I / 2, T / 2, B.z], [I, T, b], "drop"), s("fundo", "hidrossanitario", -1, L + 0.2, "Fundo da piscina", [B.x, 0.03, B.z], [M, 0.06, b], "drop"), s("agua", "hidrossanitario", -1, L + 0.3, "Piscina", [B.x, T - 0.12, B.z], [M, 0.04, b], "drop"), g("reservatorio", "hidrossanitario", -1, L + 0.5, "Filtro da piscina", [n / 2 + 0.7, 0.45, B.z - b / 2 - 0.1], 0.26, 0.7, "y", "pop"), g("af", "hidrossanitario", -1, L + 0.6, "Tubulação da piscina", [(n / 2 + 0.7 + B.x - M / 2) / 2, 0.16, B.z - b / 2 - 0.1], 0.05, B.x - M / 2 - (n / 2 + 0.7) + 0.6, "x");
    } else
      y({ shape: "box", mat: "fantasma", layer: "volume", floor: -1, order: N, anim: "drop", name: "Piscina", p: [B.x, 0.06, B.z], s: [M, 0.08, b] });
  }
  const bo = (o.typology ?? "CASA") === "CASA" && !o.terrain;
  if (bo) {
    const e = (a, m, x, f, b) => y({ shape: "arvore", mat: "arvore", layer: "volume", floor: -1, order: N + 0.6, anim: "pop", name: a, p: [m, b / 2, x], s: [f, b, f] });
    e("Árvore", -n / 2 - 2, -t / 2 + 0.9, 2.4, 4.4), e("Árvore", -n / 2 + 1.4, -t / 2 - 2, 2.8, 5), e("Árvore", Math.min(n / 2 - 1.5, 2.5), -t / 2 - 2.1, 2.2, 3.8), e("Arbusto", n / 2 + 1.1, t / 2 + 1, 1.2, 1), e("Arbusto", n / 2 + 2.3, t / 2 + 0.6, 0.9, 0.8);
  }
  const H = i[0] + 0.7, oo = u[0] + 0.55, lt = i[1] - i[0];
  if (d.has("hidrossanitario")) {
    const e = fo.hidrossanitario, a = "hidrossanitario", m = Math.max(1.2, Math.min(3.2, lt - 1.4));
    if (o.modern && r === 1) g("reservatorio", a, r, e, "Reservatório", [H + 0.9, v + 0.28 + 0.22, oo + 0.9], 0.6, 0.44);
    else if (o.modern) g("reservatorio", a, r, e, "Reservatório", [H + 0.9, v + 0.22, oo + 0.9], 0.75, 0.44);
    else if (o.pitched) {
      const f = Math.max(0.4, Math.min(1.3, J - 0.5));
      g("reservatorio", a, r, e, "Reservatório", [H + 0.9, v + f / 2, 0], 0.7, f);
    } else g("reservatorio", a, r, e, "Reservatório", [H + 0.9, v + 0.75, oo + 0.9], 0.8, 1.3);
    for (let f = 0; f < r; f += 1) {
      const b = Q + f * k;
      g("af", a, f, e + 0.2, "Coluna de água fria", [H, b + k / 2, oo], 0.055, k), g("af", a, f, e + 0.4, "Ramal de água fria", [H + m / 2, b + 2.55, oo], 0.045, m, "x"), g("af", a, f, e + 0.5, "Ponto de água", [H + m * 0.5, b + 1.85, oo], 0.045, 1.4), g("af", a, f, e + 0.5, "Ponto de água", [H + m, b + 1.55, oo], 0.045, 2), g("es", a, f, e + 0.6, "Tubo de queda (esgoto)", [H + 0.35, b + k / 2, oo + 0.35], 0.085, k), g("es", a, f, e + 0.8, "Ramal de esgoto", [H + 0.35 + m / 2, b - X - 0.22, oo + 0.35], 0.07, m, "x"), g("es", a, f, e + 0.9, "Ponto de esgoto", [H + 0.35 + m * 0.5, b - 0.14, oo + 0.35], 0.06, 0.44), g("es", a, f, e + 0.9, "Ponto de esgoto", [H + 0.35 + m, b - 0.14, oo + 0.35], 0.06, 0.44);
    }
    g("es", a, r, e + 1, "Ventilação", [H + 0.35, v + 0.5, oo + 0.35], 0.05, 1);
    const x = t / 2 + 1.6;
    g("es", a, -1, e + 1.2, "Subcoletor", [H + 0.35, -0.55, (oo + 0.35 + x) / 2], 0.09, x - oo - 0.35, "z"), g("es", a, -1, e + 1.1, "Tubo de queda (esgoto)", [H + 0.35, (Q - 0.55) / 2, oo + 0.35], 0.085, Q + 0.55), s("fundacao", a, -1, e + 1.3, "Caixa de inspeção", [H + 0.35, -0.45, x], [0.7, 0.7, 0.7]);
  }
  if (d.has("eletrica")) {
    const e = fo.eletrica, a = "eletrica", m = i[Z] + 0.5, x = t / 2 - W - 0.08, f = i.slice(0, -1).map((M, L) => (M + i[L + 1]) / 2), b = u.slice(0, -1).map((M, L) => (M + u[L + 1]) / 2);
    for (let M = 0; M < r; M += 1) {
      const L = Q + M * k, T = L + k - X - 0.06;
      s("eletrica", a, M, e, "Quadro de distribuição", [m, L + 1.5, x], [0.42, 0.6, 0.12]), g("eletrica", a, M, e + 0.1, "Prumada elétrica", [m, L + k / 2, x], 0.035, k), g("eletrica", a, M, e + 0.3, "Eletroduto", [m, T, (x + b[0]) / 2], 0.028, x - b[0], "z");
      for (const G of b) f.length > 1 && g("eletrica", a, M, e + 0.5, "Eletroduto", [(f[0] + f[f.length - 1]) / 2, T, G], 0.028, f[f.length - 1] - f[0], "x");
      const I = f.reduce((G, j) => Math.abs(j - m) < Math.abs(G - m) ? j : G);
      g("eletrica", a, M, e + 0.4, "Eletroduto", [(m + I) / 2, T, b[0]], 0.028, Math.abs(m - I) || 0.01, "x");
      for (const G of b) for (const j of f) g("luz", a, M, e + 0.7, "Ponto de luz", [j, T, G], 0.16, 0.07, "y", "pop");
    }
  }
  if (d.has("incendio")) {
    const e = fo.incendio, a = "incendio", m = p ? p.x0 - 0.4 : i[c] - 0.6, x = u[0] + 0.3;
    for (let f = 0; f < r; f += 1) {
      const b = Q + f * k;
      g("incendio", a, f, e, "Coluna de incêndio", [m, b + k / 2, x], 0.075, k), s("incendio", a, f, e + 0.3, "Abrigo de hidrante", [m - 0.55, b + 1.25, x - 0.02], [0.65, 0.9, 0.22]), g("incendio", a, f, e + 0.5, "Extintor", [i[Z] + 1.9, b + 0.45, t / 2 - W - 0.2], 0.1, 0.5, "y", "pop"), g("incendio", a, f, e + 0.5, "Extintor", [i[0] + 0.5, b + 0.45, u[h] - 0.6], 0.1, 0.5, "y", "pop");
    }
  }
  if (d.has("gas")) {
    const e = fo.gas, a = "gas", m = n / 2 + 0.12, x = u[h] - Math.min(2.2, t * 0.3);
    s("fundacao", a, -1, e, "Abrigo da central de GLP", [n / 2 + 0.75, 0.05, x], [1.2, 0.1, 1.1], "drop"), g("gas", a, -1, e + 0.1, "Central de GLP", [n / 2 + 0.55, 0.55, x - 0.22], 0.19, 0.9, "y", "pop"), g("gas", a, -1, e + 0.1, "Central de GLP", [n / 2 + 0.95, 0.55, x + 0.22], 0.19, 0.9, "y", "pop");
    for (let f = 0; f < r; f += 1) {
      const b = Q + f * k;
      g("gas", a, f, e + 0.3, "Prumada de gás", [m, b + k / 2, x], 0.04, k), g("gas", a, f, e + 0.5, "Ramal de gás", [m - 0.75, b + 0.55, x], 0.035, 1.5, "x"), g("gas", a, f, e + 0.6, "Ponto de gás", [m - 1.5, b + 0.55, x], 0.08, 0.12, "x", "pop");
    }
  }
  const dt = [
    { id: "fundacao", label: "Fundação", at: 0 },
    { id: "estrutura", label: "Estrutura e lajes", at: 9 },
    { id: "vedacoes", label: "Vedações", at: 40 },
    { id: "cobertura", label: "Cobertura", at: N },
    { id: "instalacoes", label: "Instalações", at: 55 }
  ].filter((e) => l.some((a) => a.order >= e.at && a.order < e.at + (e.id === "estrutura" ? 31 : e.id === "instalacoes" ? 10 : 9.99)));
  return { parts: l, dims: { ...q, height: v + J, roofH: J, hole: p, pool: B, flora: bo, recess: _, front: o.modern ? 3 : o.tier === "medio" ? 2 : 0 }, stages: dt };
}
let Io = null;
const Bo = {
  fosco: { color: 16777215, roughness: 0.9 },
  laje: { color: 15131613, roughness: 0.9, skipY: !0 },
  parede: { color: 15987180, roughness: 0.92 },
  concreto: { color: 11844547, roughness: 0.85 },
  fundacao: { color: 9279135, roughness: 0.95 },
  telhado: { color: 11121856, roughness: 0.8 },
  porta: { color: 3815734, roughness: 0.7 },
  // R2: grafite, distinta do revestimento (antes 0x8a6f57, quase o tom da pedra)
  neutro: { color: 13817303, roughness: 0.9 },
  piso: { color: 10130828, roughness: 0.95 },
  // R2: caminho, garagem e varanda no tom do chão (antes, placas claras soltas)
  esquadria: { color: 2896960, roughness: 0.5, metalness: 0.3 },
  pedra: { color: 10124124, roughness: 0.95 },
  madeira: { color: 11102268, roughness: 0.7 },
  deck: { color: 13482393, roughness: 0.85 },
  fundo: { color: 2056061, roughness: 0.9 },
  // R2 (B2): fundo da piscina, visto através da água
  agua: { color: 3121112, roughness: 0.08, metalness: 0.1, opacity: 0.78, glass: !0, emissive: 1802176, emissiveIntensity: 0.25 },
  fantasma: { color: 11123919, roughness: 0.6, opacity: 0.26, glass: !0 },
  escada: { color: 14078408, roughness: 0.9 },
  vidro: { color: 3493996, roughness: 0.12, metalness: 0.2, opacity: 0.62, glass: !0 },
  reservatorio: { color: 8373486, roughness: 0.5, emissive: 8373486, emissiveIntensity: 0.12 },
  af: { color: 3516648, roughness: 0.45, emissive: 3516648, emissiveIntensity: 0.3 },
  es: { color: 10514762, roughness: 0.6, emissive: 10514762, emissiveIntensity: 0.18 },
  eletrica: { color: 15905076, roughness: 0.5, emissive: 15905076, emissiveIntensity: 0.35 },
  arvore: { color: 16777215, roughness: 0.95, vertexColors: !0 },
  // R2 (B3): cor vem da geometria (tronco e copa)
  luz: { color: 16769162, roughness: 0.4, emissive: 16765286, emissiveIntensity: 0.9 },
  incendio: { color: 15026250, roughness: 0.5, emissive: 15026250, emissiveIntensity: 0.3 },
  gas: { color: 10980346, roughness: 0.5, emissive: 10980346, emissiveIntensity: 0.3 }
}, Qo = 2.2;
function gt(o, l = 0.55, n = !1) {
  return o.onBeforeCompile = (t) => {
    t.vertexShader = t.vertexShader.replace("#include <common>", `#include <common>
attribute vec2 fax;
varying vec2 vUvE;
varying vec2 vSzE;
varying float vSkE;`).replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #else
          vec3 sc = vec3(1.0);
        #endif
        vUvE = uv;
        vSkE = (fax.x < 0.5 && fax.y > 1.5) ? 1.0 : 0.0;
        vSzE = vec2(fax.x < 0.5 ? sc.x : (fax.x < 1.5 ? sc.y : sc.z), fax.y < 0.5 ? sc.x : (fax.y < 1.5 ? sc.y : sc.z));`), t.fragmentShader = t.fragmentShader.replace("#include <common>", `#include <common>
varying vec2 vUvE;
varying vec2 vSzE;
varying float vSkE;`).replace("#include <color_fragment>", `#include <color_fragment>
        vec2 ddE = min(vUvE, 1.0 - vUvE) * vSzE;
        float dE = min(ddE.x, ddE.y);
        float wE = max(fwidth(dE), 1e-5);
        float eE = (1.0 - smoothstep(wE * 0.7, wE * 1.7, dE)) * (1.0 - vSkE * ${n ? "1.0" : "0.0"});
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.22, eE * ${l.toFixed(2)});`);
  }, o.customProgramCacheKey = () => `edges${l}${n}`, o;
}
function vt(o = Io) {
  const l = new o.BoxGeometry(1, 1, 1), n = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]], t = new Float32Array(48);
  for (let r = 0; r < 6; r += 1) for (let d = 0; d < 4; d += 1) t.set(n[r], (r * 4 + d) * 2);
  return l.setAttribute("fax", new o.BufferAttribute(t, 2)), l;
}
function bt(o = Io) {
  const l = [-0.5, 0, 0.5], n = [0.5, 0, 0.5], t = [0.5, 0, -0.5], r = [-0.5, 0, -0.5], d = [-0.5, 1, 0], c = [0.5, 1, 0], h = [l, n, c, l, c, d, t, r, d, t, d, c, r, l, d, n, t, c, l, r, t, l, t, n], i = new o.BufferGeometry();
  return i.setAttribute("position", new o.BufferAttribute(new Float32Array(h.flat()), 3)), i.computeVertexNormals(), i;
}
function wt(o = Io) {
  const l = new o.CylinderGeometry(0.06, 0.08, 0.42, 6).toNonIndexed();
  l.translate(0, -0.29, 0);
  const n = new o.IcosahedronGeometry(0.5, 1);
  n.scale(1, 0.72, 1), n.translate(0, 0.14, 0);
  const t = [], r = [], d = [];
  for (const [h, i] of [[l, 7033408], [n, 5999202]]) {
    h.computeVertexNormals();
    const u = new o.Color(i);
    t.push(...h.attributes.position.array), r.push(...h.attributes.normal.array);
    for (let v = 0; v < h.attributes.position.count; v += 1) d.push(u.r, u.g, u.b);
    h.dispose();
  }
  const c = new o.BufferGeometry();
  return c.setAttribute("position", new o.Float32BufferAttribute(t, 3)), c.setAttribute("normal", new o.Float32BufferAttribute(r, 3)), c.setAttribute("color", new o.Float32BufferAttribute(d, 3)), c;
}
const Vo = ["Prédio · 8 pavimentos", "Casa · sobrado · padrão alto"], Ao = 22, Po = Ao / 2, Wo = Object.freeze(["ARQUITETURA", "ESTRUTURAL", "HIDROSSANITARIO", "ELETRICA"]), At = [
  { label: Vo[0], input: { typology: "PREDIO", floors: 8, areaTotal: 1728, standard: null, services: Wo } },
  { label: Vo[1], input: { typology: "CASA", floors: 2, areaTotal: 320, standard: "Alto", services: Wo } }
];
function Mt() {
  return At.map(({ label: o, input: l }) => ({ label: o, ...yt(xt(l)) }));
}
const To = ["foundations", "columns", "beams", "floors", "enclosures", "roof", "services"], Et = To, Co = Et.map((o) => To.indexOf(o)), St = 256;
function Ho(o) {
  if (!o.length) return 0;
  const l = Float64Array.from(o).sort();
  return l[l.length >> 1];
}
function Pt(o, l, n) {
  const t = o[0], r = o[1], d = o[2], c = l[0], h = l[1], i = l[2], u = n[0], v = n[1], D = n[2], y = t + h + D;
  let s, E, g, q;
  if (y > 0) {
    const w = 0.5 / Math.sqrt(y + 1);
    q = 0.25 / w, s = (v - i) * w, E = (d - u) * w, g = (c - r) * w;
  } else if (t > h && t > D) {
    const w = 2 * Math.sqrt(1 + t - h - D);
    q = (v - i) / w, s = 0.25 * w, E = (r + c) / w, g = (d + u) / w;
  } else if (h > D) {
    const w = 2 * Math.sqrt(1 + h - t - D);
    q = (d - u) / w, s = (r + c) / w, E = 0.25 * w, g = (i + v) / w;
  } else {
    const w = 2 * Math.sqrt(1 + D - t - h);
    q = (c - r) / w, s = (d + u) / w, E = (i + v) / w, g = 0.25 * w;
  }
  const R = Math.hypot(s, E, g, q) || 1;
  return [s / R, E / R, g / R, q / R];
}
const zt = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], Ko = (o) => [-o[0], -o[1], -o[2]];
function Rt(o, l) {
  const n = o.frames, t = l * 9, r = [n[t], n[t + 1], n[t + 2]], d = [n[t + 3], n[t + 4], n[t + 5]], c = [n[t + 6], n[t + 7], n[t + 8]], h = o.dims, i = (y, s) => Math.abs(h[l * 3 + y] - h[l * 3 + s]) <= 0.01 * h[l * 3 + y], u = [[r, d, c]];
  i(1, 2) && u.push([r, c, Ko(d)]), i(0, 1) && u.push([d, r, Ko(c)]);
  let v = null, D = -1 / 0;
  for (const y of u)
    for (const s of zt) {
      const E = s[0] * y[0][0] + s[1] * y[1][1] + s[2] * y[2][2];
      E > D && (D = E, v = y.map((g, q) => g.map((R) => R * s[q])));
    }
  return Pt(v[0], v[1], v[2]);
}
function nt() {
  return { min: [1 / 0, 1 / 0, 1 / 0], max: [-1 / 0, -1 / 0, -1 / 0] };
}
function qo(o, l, n) {
  for (let t = 0; t < 3; t++)
    l[t] < o.min[t] && (o.min[t] = l[t]), n[t] > o.max[t] && (o.max[t] = n[t]);
}
function zo(o) {
  const l = new Float32Array(o * 4);
  for (let n = 0; n < o; n++) l[n * 4 + 3] = 1;
  return { quats: l, positions: new Float32Array(o * 3), bounds: nt() };
}
function st(o) {
  const l = o.count, n = zo(l);
  n.positions.set(o.centers.subarray(0, l * 3));
  for (let t = 0; t < l; t++) {
    const r = [0, 0, 0];
    for (let c = 0; c < 3; c++) {
      const h = o.dims[t * 3 + c] / 2;
      for (let i = 0; i < 3; i++) r[i] += h * Math.abs(o.frames[t * 9 + c * 3 + i]);
    }
    const d = [o.centers[t * 3], o.centers[t * 3 + 1], o.centers[t * 3 + 2]];
    qo(n.bounds, d.map((c, h) => c - r[h]), d.map((c, h) => c + r[h]));
  }
  return n;
}
function $o(o, l, n, t, r) {
  let d = 0, c = t, h = 0, i = 0;
  for (const u of o)
    d > 0 && d + u.w > l && (c -= h + n + It * i, d = 0, h = 0, i = 0), r(u, d, c), d += u.w + n, u.h > h && (h = u.h), (u.z ?? 0) > i && (i = u.z);
  return c - h;
}
const It = 0.6;
function Yo(o, l) {
  const n = [];
  for (const t of Co) {
    const r = [];
    for (let i = 0; i < o.count; i++) o.layer[i] === t && r.push(i);
    if (!r.length) continue;
    const d = nt();
    let c = 1 / 0, h = 0;
    for (const i of r) {
      const u = l.positions, v = o.dims;
      qo(
        d,
        [u[i * 3] - v[i * 3] / 2, u[i * 3 + 1] - v[i * 3 + 1] / 2, u[i * 3 + 2] - v[i * 3 + 2] / 2],
        [u[i * 3] + v[i * 3] / 2, u[i * 3 + 1] + v[i * 3 + 1] / 2, u[i * 3 + 2] + v[i * 3 + 2] / 2]
      ), v[i * 3] < c && (c = v[i * 3]), v[i * 3] > h && (h = v[i * 3]);
    }
    n.push({ layer: t, ids: r, count: r.length, min: d.min, max: d.max, minLen: c, maxLen: h });
  }
  return n;
}
function Xo(o, l) {
  const n = To.map(() => []);
  for (const t of l) n[o.layer[t.e]].push(t);
  return Co.map((t) => n[t]).filter((t) => t.length);
}
function Jo(o, l) {
  let n = 0, t = 0;
  for (const r of o)
    n += (r.w + l) * (r.h + l), r.w > t && (t = r.w);
  return Math.max(Math.sqrt(n) * 1.3, t + l);
}
function Zo(o, l, n) {
  const t = o.bounds, r = l - (t.min[0] + t.max[0]) / 2, d = n - (t.min[1] + t.max[1]) / 2;
  for (let c = 0; c < o.positions.length / 3; c++)
    o.positions[c * 3] += r, o.positions[c * 3 + 1] += d;
  t.min[0] += r, t.max[0] += r, t.min[1] += d, t.max[1] += d;
}
function ot(o, l, n, t, r, d, c, h, i) {
  o.quats.set(n, l * 4), o.positions[l * 3] = t, o.positions[l * 3 + 1] = r, o.positions[l * 3 + 2] = d, qo(o.bounds, [t - c / 2, r - h / 2, d - i / 2], [t + c / 2, r + h / 2, d + i / 2]);
}
const Tt = (o, l) => [0, 1, 2].map((n) => Math.round(o.dims[l * 3 + n] * 200)).join("x");
function* Ct(o, l) {
  const n = o.count, t = new Array(n);
  for (let s = 0; s < n; s++)
    t[s] = Rt(o, s), (s + 1) % St === 0 && (yield 0.6 * (s + 1) / n);
  const r = new Float64Array(n);
  for (let s = 0; s < n; s++) r[s] = o.dims[s * 3];
  const d = Math.max(0.02, 0.04 * Ho(r)), c = d * 4, h = l.min[2], i = (l.min[0] + l.max[0]) / 2, u = (l.min[1] + l.max[1]) / 2, v = (s) => [o.dims[s * 3], o.dims[s * 3 + 1], o.dims[s * 3 + 2]], D = zo(n);
  {
    const s = [];
    for (let R = 0; R < n; R++) {
      const [w, A, S] = v(R);
      s.push({ e: R, w, h: A, t: S });
    }
    const E = (R, w) => w.w - R.w || w.h - R.h || R.e - w.e, g = Jo(s, d);
    let q = 0;
    for (const R of Xo(o, s))
      R.sort(E), q = $o(R, g, d, q, (w, A, S) => ot(D, w.e, t[w.e], A + w.w / 2, S - w.h / 2, h + w.t / 2, w.w, w.h, w.t)), q -= c;
    Zo(D, i, u), D.bands = Yo(o, D);
  }
  yield 0.8;
  const y = zo(n);
  {
    const s = /* @__PURE__ */ new Map();
    for (let S = 0; S < n; S++) {
      const P = `${o.layer[S]}|${Tt(o, S)}`;
      s.has(P) || s.set(P, []), s.get(P).push(S);
    }
    const E = Math.max(0.6 * Ho(r), 0.3), g = [];
    for (const S of s.values()) {
      const [P, $, z] = v(S[0]), F = S.length, _ = Math.max(1, Math.floor((E + d) / (z + d)));
      let p = Math.min(Math.ceil(Math.sqrt(F * $ / z)), _);
      const O = Math.ceil(F / p);
      p = Math.ceil(F / O), g.push({
        e: S[0],
        members: S,
        L: P,
        W: $,
        T: z,
        across: O,
        courses: p,
        w: P,
        h: O * $ + (O - 1) * d,
        z: p * z + (p - 1) * d
      });
    }
    const q = (S, P) => P.w - S.w || P.h - S.h || S.e - P.e, R = d * 2, w = Jo(g, R);
    let A = 0;
    for (const S of Xo(o, g))
      S.sort(q), A = $o(S, w, R, A, (P, $, z) => {
        for (let F = 0; F < P.members.length; F++) {
          const _ = Math.floor(F / P.across), p = F % P.across;
          ot(
            y,
            P.members[F],
            t[P.members[F]],
            $ + P.L / 2,
            z - p * (P.W + d) - P.W / 2,
            h + _ * (P.T + d) + P.T / 2,
            P.L,
            P.W,
            P.T
          );
        }
      }), A -= c;
    Zo(y, i, u), y.bands = Yo(o, y);
  }
  return yield 1, { model: st(o), flat: D, stacked: y };
}
function qt(o, l) {
  const n = Ct(o, l);
  for (; ; ) {
    const t = n.next();
    if (t.done) return t.value;
  }
}
function tt(o, l, n, t = null, r = null) {
  const d = o.count, c = new Int32Array(d);
  for (let y = 0; y < d; y++) c[y] = Co.indexOf(o.layer[y]);
  const h = (y, s) => Math.round(y.positions[s * 3 + 2] * 1e3);
  let i = () => 0;
  n === "stacked" && r ? i = (y, s) => h(r, y) - h(r, s) : l === "stacked" && t && (i = (y, s) => h(t, s) - h(t, y));
  let u;
  l === "model" ? u = (y, s) => c[s] - c[y] || s - y : n === "model" ? u = (y, s) => c[y] - c[s] || y - s : u = (y, s) => y - s;
  const v = Array.from({ length: d }, (y, s) => s);
  v.sort((y, s) => i(y, s) || u(y, s));
  const D = new Float32Array(d);
  for (let y = 0; y < d; y++) D[v[y]] = d > 1 ? y / (d - 1) : 0;
  return D;
}
function Lt(o, l, n) {
  const t = Math.min(1, Math.max(0, (o - l * n) / (1 - n)));
  return t * t * (3 - 2 * t);
}
const Ro = 0.6, at = 2.2;
function Dt(o, l) {
  const n = o.onBeforeCompile, t = o.customProgramCacheKey();
  o.customProgramCacheKey = () => t + ":hero", o.onBeforeCompile = function(r, d) {
    n.call(this, r, d), Object.assign(r.uniforms, l), r.vertexShader = r.vertexShader.replace("#include <common>", `#include <common>
uniform float uSpawn;
uniform float uKnoll;
attribute float aSpawn;
attribute vec3 aFromP;
attribute vec3 aToP;
attribute vec4 aFromQ;
attribute vec4 aToQ;
attribute vec2 aDelay;
vec3 cbRotate(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
float cbU() {
  bool returning = uKnoll < 0.0;
  float delay = returning ? aDelay.y : aDelay.x;
  float t = smoothstep(0.0, 1.0, (abs(uKnoll) - delay * ${Ro}) / ${1 - Ro});
  return returning ? 1.0 - t : t;
}
vec4 cbQ(float u) {
  return normalize(mix(aFromQ, dot(aFromQ, aToQ) < 0.0 ? -aToQ : aToQ, u));
}`).replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>
transformedNormal = normalMatrix * cbRotate(cbQ(cbU()), inverse(normalMatrix) * transformedNormal);`).replace("#include <project_vertex>", `
float cbT = cbU();
vec3 cbPosition = (instanceMatrix * vec4(transformed, 1.0)).xyz;
float cbScale = smoothstep(0.0, 0.52, uSpawn - aSpawn);
cbPosition = cbRotate(cbQ(cbT), cbPosition * cbScale);
cbPosition += mix(aFromP, aToP, cbT) + vec3(0.0, ${at} * sin(3.14159265 * cbT), 0.0);
vec4 mvPosition = modelViewMatrix * vec4(cbPosition, 1.0);
gl_Position = projectionMatrix * mvPosition;`);
  };
}
const Ft = ["Fundação", "Pilares", "Vigas", "Lajes", "Vedações", "Cobertura", "Instalações"];
function kt(o, l, n, t) {
  o.replaceChildren(...l.map(({ layer: r, min: d, max: c }) => {
    const h = document.createElement("span");
    h.textContent = Ft[r];
    const i = n((d[0] + c[0]) / 2, c[2], -(d[1] + c[1]) / 2).project(t);
    return h.style.left = `${(i.x + 1) * 50}%`, h.style.top = `${(1 - i.y) * 50}%`, h;
  }));
}
const ro = (o, l, n) => new C.Vector3(o, l, n), vo = C.MathUtils.clamp, wo = C.MathUtils.lerp, rt = {
  x: new C.Quaternion().setFromAxisAngle(ro(0, 0, 1), -Math.PI / 2),
  y: new C.Quaternion(),
  z: new C.Quaternion().setFromAxisAngle(ro(1, 0, 0), Math.PI / 2)
}, Ot = ([o, l, n]) => [o, n, -l], et = ([o, l, n]) => [o, -n, l], ct = new C.Quaternion().setFromAxisAngle(ro(1, 0, 0), -Math.PI / 2), Nt = ct.clone().invert();
function _t(o) {
  return o.floor < 0 ? 0 : o.name === "Pilar" ? 1 : o.name === "Viga" ? 2 : o.mat === "laje" ? 3 : o.order >= 55 ? 6 : o.order >= 50 ? 5 : 4;
}
function it(o) {
  const [l, n, t] = o.s;
  return o.shape === "cyl" ? [l * Qo, n, t * Qo] : o.s;
}
function jt(o) {
  const l = o.length, n = new Float32Array(l * 3), t = new Float32Array(l * 3), r = new Float32Array(l * 9), d = new Uint8Array(l);
  o.forEach((u, v) => {
    const D = rt[u.axis ?? "y"], y = u.shape === "gable" ? [u.p[0], u.p[1] + u.s[1] / 2, u.p[2]] : u.p, s = it(u), E = u.shape === "cyl" ? [2 * s[0], s[1], 2 * s[2]] : s, g = [ro(1, 0, 0), ro(0, 1, 0), ro(0, 0, 1)].map((q, R) => ({ axis: q.applyQuaternion(D), width: E[R] })).sort((q, R) => R.width - q.width);
    g[2].axis.crossVectors(g[0].axis, g[1].axis), n.set(et(y), v * 3), t.set(g.map(({ width: q }) => q), v * 3), r.set(g.flatMap(({ axis: q }) => et(q.toArray())), v * 9), d[v] = _t(u);
  });
  const c = { count: l, centers: n, dims: t, frames: r, layer: d }, { model: h, stacked: i } = qt(c, st(c).bounds);
  return {
    stacked: i,
    out: tt(c, "model", "stacked", h, i),
    back: tt(c, "stacked", "model", i, h)
  };
}
function Gt(o, l, n) {
  const t = new C.Group(), r = o.parts.filter(({ shape: A, layer: S }) => A !== "arvore" && S !== "terreno"), d = o.parts.filter((A) => !r.includes(A)), { stacked: c, out: h, back: i } = jt(r), u = r.map((A) => A.order), v = Math.min(...u), D = Math.max(...u) - v, y = /* @__PURE__ */ new Map(), s = new C.Group(), E = {
    box: vt(C),
    cyl: new C.CylinderGeometry(1, 1, 1, 8),
    gable: bt(C).translate(0, -0.5, 0),
    arvore: wt(C)
  };
  r.forEach((A, S) => {
    const P = A.shape + "/" + A.mat;
    y.has(P) || y.set(P, []);
    const $ = new C.Vector3(...A.p);
    A.shape === "gable" && ($.y += A.s[1] / 2);
    const z = rt[A.axis ?? "y"], F = new C.Quaternion().fromArray(c.quats, 4 * S), _ = ro(...Ot(c.positions.subarray(3 * S, 3 * S + 3))), p = ct.clone().multiply(F).multiply(Nt).multiply(z);
    y.get(P).push({
      part: A,
      from: $,
      to: _,
      qFrom: z,
      qTo: p,
      size: ro(...it(A)),
      out: h[S],
      back: i[S],
      spawn: 2.55 * (A.order - v) / D
    });
  });
  for (const A of d) {
    const S = new C.Mesh(E[A.shape], new C.MeshStandardMaterial(Bo[A.mat]));
    S.position.fromArray(A.p), S.scale.fromArray(A.s), s.add(S);
  }
  t.add(s);
  const g = [];
  for (const A of y.values()) {
    const { part: S } = A[0], P = Bo[S.mat], $ = new C.MeshStandardMaterial({
      color: P.color,
      roughness: P.roughness,
      metalness: P.metalness ?? 0,
      emissive: P.emissive ?? 0,
      emissiveIntensity: P.emissiveIntensity ?? 1,
      transparent: !!P.glass,
      opacity: P.opacity ?? 1,
      depthWrite: !P.glass,
      side: S.shape === "gable" ? C.DoubleSide : C.FrontSide
    });
    S.shape === "box" && gt($, P.skipY ? 0.48 : 0.5, !!P.skipY);
    const z = E[S.shape].clone(), F = new C.InstancedMesh(z, $, A.length);
    F.frustumCulled = !1;
    const _ = new C.Matrix4();
    if (!n) {
      const p = (O, uo, yo) => z.setAttribute(O, new C.InstancedBufferAttribute(new Float32Array(yo.flat()), uo));
      p("aSpawn", 1, A.map((O) => O.spawn)), p("aFromP", 3, A.map((O) => O.from.toArray())), p("aToP", 3, A.map((O) => O.to.toArray())), p("aFromQ", 4, A.map((O) => O.qFrom.toArray())), p("aToQ", 4, A.map((O) => O.qTo.toArray())), p("aDelay", 2, A.map((O) => [O.out, O.back])), A.forEach((O, uo) => F.setMatrixAt(uo, _.makeScale(...O.size.toArray()))), Dt($, l);
    }
    t.add(F), g.push({ mesh: F, list: A });
  }
  const { w: q, d: R } = o.dims, w = new C.Mesh(
    new C.BoxGeometry(q + 5, 0.28, R + 5),
    new C.MeshStandardMaterial({ color: 4346721, roughness: 0.95 })
  );
  return w.position.y = -1.36, s.add(w), { root: t, plant: s, batches: g, stacked: c, spec: o };
}
function Ut(o, l, n) {
  const t = new C.Object3D();
  for (const { mesh: r, list: d } of o.batches)
    d.forEach((c, h) => {
      const i = n < 0;
      let u = Lt(Math.abs(n), i ? c.back : c.out, Ro);
      i && (u = 1 - u), t.position.copy(c.from).lerp(c.to, u), t.position.y += at * Math.sin(Math.PI * u), t.quaternion.copy(c.qFrom).slerp(c.qTo, u), t.scale.copy(c.size).multiplyScalar(Math.max(1e-5, C.MathUtils.smoothstep(l - c.spawn, 0, 0.52))), t.updateMatrix(), r.setMatrixAt(h, t.matrix);
    }), r.instanceMatrix.needsUpdate = !0;
}
function Bt(o, { cpu: l = !1, capture: n = !1, onFrame: t, onFailure: r } = {}) {
  const d = new C.WebGLRenderer({ antialias: !0, alpha: !0, preserveDrawingBuffer: n });
  d.setPixelRatio(Math.min(devicePixelRatio, 1.5)), d.setClearColor(1516338, 0);
  const c = new C.Scene();
  c.add(new C.HemisphereLight(15265525, 5595243, 1));
  const h = new C.DirectionalLight(16774374, 2.6);
  h.position.set(6, 11, 9), c.add(h);
  const i = new C.DirectionalLight(13950440, 0.45);
  i.position.set(-6, 7, -8), c.add(i);
  const u = new C.PerspectiveCamera(32, 1, 0.1, 550), v = { uSpawn: { value: 0 }, uKnoll: { value: 0 } }, D = Mt().map((z) => Gt(z, v, l));
  D.forEach((z) => c.add(z.root));
  const y = o.querySelector(".hero-maquetes-bands"), s = d.domElement;
  s.className = "hero-maquetes-canvas", s.setAttribute("aria-hidden", "true"), o.prepend(s), s.addEventListener("webglcontextlost", (z) => {
    z.preventDefault(), r == null || r();
  });
  let E = 0, g = 0, q = 0, R = null, w = null, A = 1;
  const S = new ResizeObserver(() => {
    const { clientWidth: z, clientHeight: F } = o;
    !z || !F || (z / F !== A && (w = null), A = z / F, d.setSize(z, F, !1), P(E));
  });
  S.observe(o);
  function P(z) {
    E = z;
    const F = (z % Ao + Ao) % Ao, _ = F < Po ? 0 : 1, p = F % Po, O = D[_], { w: uo, d: yo, height: Y } = O.spec.dims, { min: N, max: fo } = O.stacked.bounds, U = p < 5.1 ? 0 : p < 7.1 ? (p - 5.1) / 2 : p < 8.6 ? 1 : -vo((p - 8.6) / 1.95, 1e-5, 1), ao = p >= 7.1 && p < 8.6, co = C.MathUtils.smoothstep(U < 0 ? 1 + U : U, 0, 1);
    D[0].root.visible = _ === 0, D[1].root.visible = _ === 1, O.plant.visible = co < 0.23, v.uSpawn.value = Math.min(p - 0.33, 4), v.uKnoll.value = U, l && Ut(O, v.uSpawn.value, U);
    const Z = wo(0.75 + vo((p - 3.1) / 2, 0, 1) * 0.42 + g, 0.08, co), mo = wo(0.42 + q, 1.13, co), J = wo(Math.hypot(uo + 4, yo + 4, Y) * (_ ? 0.59 : 0.54), Math.hypot(fo[0] - N[0], fo[1] - N[1]) * 0.52, co), B = ro(0, wo(Y * (_ ? 0.36 : 0.44), 0.3, co), 0), bo = J / Math.tan(C.MathUtils.degToRad(u.fov / 2)) / Math.min(A, 1.16);
    u.aspect = A, u.position.copy(B).addScaledVector(ro(Math.sin(Z) * Math.cos(mo), Math.sin(mo), Math.cos(Z) * Math.cos(mo)), bo), u.lookAt(B), u.updateProjectionMatrix(), u.updateMatrixWorld();
    const H = Math.min(vo(p / 0.32, 0, 1), vo((Po - p) / 0.4, 0, 1));
    s.style.opacity = String(H), y.hidden = !ao, ao && w !== O && (kt(y, O.stacked.bands, ro, u), w = O), d.render(c, u), t == null || t({ index: _, phase: p, stacked: ao, opacity: H });
  }
  const $ = (z, F) => {
    g -= z * 8e-3, q = vo(q + F * 5e-3, -0.31, 0.68), P(E);
  };
  return s.addEventListener("pointerdown", (z) => {
    z.button === 0 && (R = [z.clientX, z.clientY], s.setPointerCapture(z.pointerId));
  }), s.addEventListener("pointermove", (z) => {
    R && ($(z.clientX - R[0], z.clientY - R[1]), R = [z.clientX, z.clientY]);
  }), s.addEventListener("lostpointercapture", () => {
    R = null;
  }), {
    render: P,
    rotate: $,
    dispose() {
      S.disconnect(), c.traverse((z) => {
        var F, _;
        (F = z.geometry) == null || F.dispose(), (_ = z.material) == null || _.dispose();
      }), d.dispose(), s.remove(), y.hidden = !0;
    }
  };
}
export {
  Bt as createScene
};
