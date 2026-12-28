// Põe os ambientes no prédio, na loja e no galpão da maquete: divisórias, portas, pisos, louças, escada e elevador, e a parte
// nova da ampliação. A fachada continua a do gerador (maquete5_building.mjs), que lê os eixos desta planta. PURO e ilustrativo.
import { criaFixos, pisoDe } from './comodos_casa.mjs';
import { mudaNaReforma } from './ambientes_planta.mjs';
import { criaMobilia, mobiliaDoSalao } from './mobilia.mjs';

const DIV = 0.1;
const PORTA_H = 2.15;
const PISO = { livre: 'piso', hall: 'ceramica', escada: 'ceramica', elevador: 'piso', garagem: 'piso', estoque: 'piso', almoxarifado: 'piso', academia: 'assoalho', salao: 'assoalho', reuniao: 'assoalho', provador: 'assoalho' };
const pisoDo = (r, spec) => (r.apto ? pisoDe(r.tipo === 'corredor' ? 'sala' : r.tipo, spec.standard)
  : r.tipo === 'livre' ? (spec.kind === 'COMERCIAL' ? (spec.standard === 'Alto' ? 'porcelanato' : 'ceramica') : spec.standard === 'Alto' ? 'epoxi' : spec.standard === 'Econômico' ? 'piso' : 'concreto')
    : r.tipo === 'sala' ? (spec.standard === 'Econômico' ? 'ceramica' : 'assoalho') : PISO[r.tipo] ?? 'ceramica');

// Paredes entre vizinhos: cada trecho em que os dois lados são ambientes diferentes (e não são do mesmo grupo) vira divisória.
export function paredes(comodos, { w, d }) {
  const E = 0.012; const dentro = (x, z) => comodos.find((r) => x > r.x0 - E && x < r.x1 + E && z > r.z0 - E && z < r.z1 + E);
  const out = [];
  for (const eixo of ['z', 'x']) {
    // eixo 'z': a parede corre ao longo de z, em x fixo
    const a = eixo === 'z' ? ['x0', 'x1', 'z0', 'z1'] : ['z0', 'z1', 'x0', 'x1'];
    const linhas = [...new Set(comodos.flatMap((r) => [r[a[0]], r[a[1]]]).map((v) => Math.round(v * 100) / 100))].filter((v) => Math.abs(v) < (eixo === 'z' ? w : d) / 2 - 0.05);
    for (const v of linhas) {
      const toca = comodos.filter((r) => Math.abs(r[a[0]] - v) < 0.02 || Math.abs(r[a[1]] - v) < 0.02);
      const cortes = [...new Set(toca.flatMap((r) => [r[a[2]], r[a[3]]]))].sort((p, q) => p - q);
      let ult = null;
      for (let i = 0; i < cortes.length - 1; i += 1) {
        const m = (cortes[i] + cortes[i + 1]) / 2; if (cortes[i + 1] - cortes[i] < 0.03) continue;
        const p = eixo === 'z' ? dentro(v - 0.05, m) : dentro(m, v - 0.05); const q = eixo === 'z' ? dentro(v + 0.05, m) : dentro(m, v + 0.05);
        if (!p || !q || p === q || (p.grupo && p.grupo === q.grupo)) { ult = null; continue; }
        const id = `${p.key}|${q.key}`;
        if (ult && ult.id === id && Math.abs(ult.b - cortes[i]) < 0.02) ult.b = cortes[i + 1]; else { ult = { id, eixo, fixo: v, a: cortes[i], b: cortes[i + 1], p, q }; out.push(ult); }
      }
    }
  }
  const vistos = {}; for (const t of out) { const n = (vistos[t.id] = (vistos[t.id] ?? 0) + 1); if (n > 1) t.id += `@${n}`; }   // o mesmo par pode ter mais de um trecho
  return out;
}

function divisorias({ lista, portas, f, y0, o, box, w, d, WALL, hW, mat = 'parede', layer = 'volume' }) {
  for (const t of lista) {
    const L = (t.eixo === 'z' ? d : w) / 2 - WALL; const a = Math.max(-L, t.a); const b = Math.min(L, t.b); let at = a; let n = 0;
    const peca = (b0, b1, h0, h1) => { if (b1 - b0 < 0.03 || h1 - h0 < 0.03) return; const c = (b0 + b1) / 2; n += 1; box(mat, layer, f, o + 0.3, 'Divisória', t.eixo === 'x' ? [c, y0 + (h0 + h1) / 2, t.fixo] : [t.fixo, y0 + (h0 + h1) / 2, c], t.eixo === 'x' ? [b1 - b0, h1 - h0, DIV] : [DIV, h1 - h0, b1 - b0]).id = `${f}/${t.id}/${n}`; };
    for (const p of portas.filter((x) => x.eixo === t.eixo && Math.abs(x.fixo - t.fixo) < 0.03 && x.c > t.a && x.c < t.b).sort((x, y) => x.c - y.c)) {
      const l = Math.min(p.larg, b - a - 0.16); if (l < 0.5) continue; const c = Math.max(a + l / 2 + 0.06, Math.min(b - l / 2 - 0.06, p.c)); if (c - l / 2 < at) continue;
      peca(at, c - l / 2, 0, hW); peca(c - l / 2, c + l / 2, p.alto ?? PORTA_H, hW); at = c + l / 2;
    }
    peca(at, b, 0, hW);
  }
}

export function ambientesNoEdificio({ spec, pl, parts, box, w, d, hW, oWall, BASE_Y, FH, WALL, hole, entrada = 0 }) {
  const fixos = criaFixos({ box, parts, w, d, WALL, alto: spec.standard === 'Alto' }); const mobilia = criaMobilia({ parts, w, d, WALL, padrao: spec.standard });
  const ref = spec.programa.reforma; const porAndar = pl.resposta.qtd.apto ?? 2; const cx = (v) => Math.max(-w / 2 + WALL, Math.min(w / 2 - WALL, v)); const cz = (v) => Math.max(-d / 2 + WALL, Math.min(d / 2 - WALL, v));
  pl.pavimentos.forEach((pv, f) => {
    if (f >= spec.floors) return;
    const y0 = BASE_Y + f * FH; const o = oWall(f); const perto = f <= 1;                 // andares de cima repetem o tipo: só as paredes
    divisorias({ lista: paredes(pv.comodos, { w, d }), portas: pv.portas, f, y0, o, box, w, d, WALL, hW });
    if (perto) for (const r of pv.comodos) {
      if (r.tipo === 'escada' && hole && f > 0) continue;
      const muda = mudaNaReforma(ref, r, f, porAndar); const m = r.grupo ? 0 : DIV / 2;
      const p = box(muda ? 'novo' : pisoDo(r, spec), muda ? 'reforma' : 'volume', f, o + 0.1, r.nome || (r.tipo === 'corredor' ? 'Circulação' : r.tipo === 'elevador' ? 'Elevador' : r.tipo === 'garagem' ? 'Vagas cobertas' : 'Circulação'), [(cx(r.x0 + m) + cx(r.x1 - m)) / 2, y0 + 0.012, (cz(r.z0 + m) + cz(r.z1 - m)) / 2], [cx(r.x1 - m) - cx(r.x0 + m), 0.024, cz(r.z1 - m) - cz(r.z0 + m)]);
      p.id = `${f}/${r.key}/chao`; if (!r.grupo || r.nome) p.comodo = r.key;
      const desde = parts.length; fixos(r, f, y0, o + 0.6);
      if (!['livre', 'hall', 'escada', 'elevador', 'corredor'].includes(r.tipo)) mobilia({ ...r, escritorio: r.tipo === 'sala' && !r.apto, ...(r.tipo === 'garagem' ? { vagas: Math.floor((r.x1 - r.x0) / 2.5), zCarro: (r.z0 < -d / 2 + 0.1 ? r.z0 + WALL + 2.4 : r.z0 + 2.4) } : {}) }, { f, y0, o: o + 0.8, todos: pv.comodos, portas: pv.portas, desde });
      if (r.tipo === 'elevador') { const e = box('esquadria', 'volume', f, o + 0.7, 'Cabine do elevador', [(r.x0 + r.x1) / 2, y0 + 1.1, (r.z0 + r.z1) / 2 - 0.05], [r.x1 - r.x0 - 0.4, 2.1, r.z1 - r.z0 - 0.45]); e.id = `${f}/cabine`; }
      if (r.tipo === 'garagem' && r.x1 - r.x0 > 2.3) {                                        // faixas das vagas no piso, como no estacionamento da loja
        const n = Math.floor((r.x1 - r.x0) / 2.5); const zf = r.z0 < -d / 2 + 0.1 ? r.z0 + WALL + 2.4 : r.z0 + 2.4; const x0 = (r.x0 + r.x1) / 2 - (n * 2.5) / 2;
        for (let i = 0; i <= n; i += 1) { const v = box('parede', 'volume', f, o + 0.4 + i * 0.02, 'Vaga', [x0 + i * 2.5, y0 + 0.034, zf], [0.09, 0.02, Math.min(4.8, r.z1 - r.z0 - 0.4)], 'drop'); v.id = `${f}/${r.key}/vaga${i}`; }
      }
    }
    // loja: balcão de atendimento perto do fundo do salão
    const S = spec.kind === 'COMERCIAL' && f === 0 ? pv.comodos.find((r) => r.key === 'livre') : null;
    if (S && S.x1 - S.x0 > 4) { const L = Math.min(3.2, (S.x1 - S.x0) * 0.34); const x = S.x0 + WALL + 1.2 + L / 2; const z = S.z0 + 2.0; box(spec.standard === 'Alto' ? 'pedra' : 'neutro', 'volume', f, o + 0.8, 'Balcão', [x, y0 + 0.52, z], [L, 1.0, 0.6]).id = `${f}/balcao`; box('tampo', 'volume', f, o + 0.82, 'Tampo do balcão', [x, y0 + 1.045, z], [L + 0.1, 0.05, 0.7]).id = `${f}/balcao-t`; }
    if (spec.kind !== 'PREDIO' && perto) { const vao = [...pv.portas.map((p) => (p.eixo === 'x' ? { x0: p.c - 0.8, x1: p.c + 0.8, z0: p.fixo - 1, z1: p.fixo + 1 } : { x0: p.fixo - 1, x1: p.fixo + 1, z0: p.c - 0.8, z1: p.c + 0.8 })), ...(f === 0 ? [{ x0: entrada - 1.1, x1: entrada + 1.1, z0: d / 2 - 2.6, z1: d / 2 }] : [])]; mobiliaDoSalao({ parts, w, d, WALL, padrao: spec.standard, kind: spec.kind, f, y0, o: o + 1, comodos: pv.comodos, portas: vao }); }
  });
}

// Ampliação: divisórias, pisos e louças dentro do volume novo que a maquete já encosta ao lado.
export function ambientesNovos({ spec, novo, parts, box, x0, x1, z0, z1, BASE_Y, hW, o, layer }) {
  const w = 1e3; const d = 1e3; const fixos = criaFixos({ box, parts, w, d, WALL: 0, alto: spec.standard === 'Alto' }); const mobilia = criaMobilia({ parts, w, d, WALL: 0, padrao: spec.standard });
  divisorias({ lista: paredes(novo.comodos, { w, d }), portas: novo.portas, f: 0, y0: BASE_Y, o, box, w, d, WALL: 0, hW, mat: 'novo', layer });
  for (const r of novo.comodos) {
    const m = 0.05; const p = box(pisoDo({ ...r, apto: ['quarto', 'suite', 'sala', 'cozinha', 'banheiro', 'gourmet', 'lavanderia', 'closet'].includes(r.tipo) && spec.kind === 'CASA' ? 1 : 0 }, spec), layer, 0, o + 0.1, r.nome, [(r.x0 + r.x1) / 2, BASE_Y + 0.012, (r.z0 + r.z1) / 2], [r.x1 - r.x0 - 2 * m, 0.024, r.z1 - r.z0 - 2 * m]);
    p.id = `0/${r.key}/chao`; p.comodo = r.key;
    // passagem para a obra que já existe
    if (Math.abs(r.x1 - x1) < 0.03) box('porta', layer, 0, o + 0.5, 'Porta para a parte nova', [x1 - 0.03, BASE_Y + PORTA_H / 2, (r.z0 + r.z1) / 2], [0.06, PORTA_H, Math.min(0.9, r.z1 - r.z0 - 0.3)]).id = `0/${r.key}/porta`;
    const n = parts.length; fixos(r, 0, BASE_Y, o + 0.6); mobilia({ ...r, escritorio: r.tipo === 'sala' && spec.kind !== 'CASA' }, { f: 0, y0: BASE_Y, o: o + 0.8, todos: novo.comodos, portas: [...novo.portas, ...(Math.abs(r.x1 - x1) < 0.03 ? [{ eixo: 'z', fixo: x1, c: (r.z0 + r.z1) / 2, larg: 0.9 }] : [])], desde: n }); for (let i = n; i < parts.length; i += 1) parts[i].layer = layer;
  }
}
