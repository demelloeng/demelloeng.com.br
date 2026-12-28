// Aparência da maquete: relevo e mancha por material, luz de fim de tarde, jardim e brilho dos tubos.
// Tudo sai de conta no shader e de uma textura de ruído feita na hora: nenhum arquivo novo para baixar.

// Tipo de superfície de cada peça (vai por instância no atributo `aK`)
const KIND = {
  parede: 1, tinta_areia: 1, tinta_palha: 1, tinta_fendi: 1, tinta_gelo: 1, tinta_terracota: 1, tinta_salvia: 1, tinta_azul: 1, tinta_petroleo: 1, neutro: 1, louca: 0, tampo: 0,
  concreto: 2, fundacao: 2, laje: 12, escada: 12, madeira: 3, nogueira: 3, carvalho: 3, pedra: 4, deck: 5, assoalho: 5, ceramica: 6, porcelanato: 6, piso: 6, porta: 8, telhado: 7, fundo: 11,
};
export function surfaceKind(p) {
  if (p.name === 'Portão de doca') return 9;
  if (p.name === 'Letreiro') return 10;
  if (p.name === 'Vaga') return 0;
  return KIND[p.mat] ?? 0;
}

// Devolve a vez ao navegador entre um preparo e outro: o formulário responde enquanto a cena se monta (Modern Web Guidance, break-up-long-tasks).
export const breathe = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((ok) => { setTimeout(ok, 0); }));

// Trava para aparelho lento: diz "sim" uma vez, quando a maioria dos quadros de um trecho contínuo passou do limite.
// 42 ms fica acima dos 33 ms do modo de economia do iPhone, que limita a 30 quadros sem que o aparelho esteja sofrendo.
export function slowWatch({ limit = 42, span = 1500, min = 8, warm = 500, share = 0.6 } = {}) {
  let skip = warm; let n = 0; let slow = 0; let sum = 0;
  const reset = () => { skip = warm; n = 0; slow = 0; sum = 0; };
  return {
    reset,
    push(ms) {
      if (!(ms > 0)) return false;
      if (skip > 0) { skip -= ms; return false; }           // os primeiros quadros ainda compilam o desenho
      n += 1; sum += ms; if (ms > limit) slow += 1;
      if (n < min || sum < span) return false;
      const yes = slow / n >= share; n = 0; slow = 0; sum = 0;
      return yes;
    },
  };
}

// Ruído em azulejo: r = manchas largas, g = manchas médias, b = grão fino, a = sorteio por texel. Com mipmap: não pisca de longe.
export function noiseTexture(T, aniso = 4, N = 128) {
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const layer = (cells) => {
    const g = Float32Array.from({ length: cells * cells }, rnd); const o = new Float32Array(N * N);
    const i0 = new Uint16Array(N); const i1 = new Uint16Array(N); const k = new Float32Array(N);
    for (let x = 0; x < N; x += 1) { const f = (x / N) * cells; const i = Math.floor(f); const t = f - i; i0[x] = i; i1[x] = (i + 1) % cells; k[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < N; y += 1) {
      const a = i0[y] * cells; const b = i1[y] * cells; const v = k[y];
      for (let x = 0; x < N; x += 1) {
        const u = k[x]; const p = g[a + i0[x]]; const q = g[b + i0[x]];
        const top = p + (g[a + i1[x]] - p) * u; o[y * N + x] = top + (q + (g[b + i1[x]] - q) * u - top) * v;
      }
    }
    return o;
  };
  const L = [4, 8, 16, 32, 64].map(layer); const d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i += 1) {
    d[i * 4] = 255 * (L[0][i] * 0.5 + L[1][i] * 0.28 + L[2][i] * 0.14 + L[3][i] * 0.08);
    d[i * 4 + 1] = 255 * (L[1][i] * 0.45 + L[2][i] * 0.3 + L[3][i] * 0.25);
    d[i * 4 + 2] = 255 * (L[3][i] * 0.4 + L[4][i] * 0.6);
    d[i * 4 + 3] = 255 * rnd();
  }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

// Céu de fim de tarde desenhado por conta (no lugar da sala de estúdio): é ele que colore a sombra e o vidro.
export function duskEnvironment(T, renderer) {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d); float h = n.y; float s = max(0.0, dot(normalize(vec3(n.x, 0.0, n.z) + 1e-4), normalize(vec3(1.0, 0.0, 0.45))));
      vec3 c = mix(vec3(0.66, 0.74, 0.84), vec3(0.34, 0.44, 0.60), smoothstep(0.0, 0.7, h));
      c = mix(c, vec3(2.2, 1.55, 1.0), pow(s, 3.0) * exp(-max(h, 0.0) * 5.0));
      c = mix(c, vec3(0.13, 0.14, 0.16), smoothstep(0.02, -0.12, h));
      gl_FragColor = vec4(c, 1.0); }`,
  });
  const g = new T.SphereGeometry(50, 32, 16); const s = new T.Scene(); s.add(new T.Mesh(g, m));
  const p = new T.PMREMGenerator(renderer); const rt = p.fromScene(s, 0.02); p.dispose(); g.dispose(); m.dispose();
  return rt;
}

export function visualUniforms(T) {
  return {
    uNz: { value: null }, uBox: { value: new T.Vector4(5, 4, 0.15, 6) }, uFl: { value: new T.Vector3(3, 1, 3) },  // uFl: piso a piso (já aberto), pavimentos, vãos
    uInt: { value: 0 }, uLit: { value: 1 }, uLot: { value: new T.Vector4(0, 0, 10, 8) }, uKindB: { value: 0 }, uRel: { value: 1 }, uMob: { value: 0 }, uSpill: { value: 1 },
  };
}

const COMMON = /* glsl */`
uniform sampler2D uNz; uniform vec4 uBox; uniform vec3 uFl; uniform float uInt; uniform float uLit; uniform vec4 uLot; uniform float uKindB; uniform float uRel; uniform float uMob; uniform float uSpill;
varying vec3 vW; varying vec3 vWN;
float hh = 0.0; float hR = 0.0;           // altura da superfície (m) e ajuste do brilho
float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float groove(float d, float w, float f){ return 1.0 - smoothstep(w, w + max(f, 0.002), d); }
float cellLit(vec3 p){                    // cada ambiente acende ou não, sempre o mesmo para a mesma obra
  vec2 c = vec2(floor((p.x + uBox.x) / (2.0 * uBox.x) * uFl.z), floor((p.y - uBox.z) / uFl.x));
  float s = h1(c + 3.7 + step(0.0, p.z) * 11.0);
  return step(1.0 - uLit, s) * (0.65 + 0.35 * fract(s * 7.3));
}
vec3 indoor(vec3 p, vec3 n){              // luz do teto dentro dos ambientes: só onde a face olha para dentro da caixa
  vec3 q = p + n * 0.12;
  if (abs(q.x) > uBox.x - 0.1 || abs(q.z) > uBox.y - 0.1 || q.y < uBox.z - 0.02 || q.y > uBox.w) return vec3(0.0);
  float bay = 2.0 * uBox.x / uFl.z; float hF = min(uFl.x, 3.0);
  vec3 L = vec3((floor((q.x + uBox.x) / bay) + 0.5) * bay - uBox.x, uBox.z + floor((q.y - uBox.z) / uFl.x) * uFl.x + hF - 0.35, clamp(q.z, -uBox.y * 0.55, uBox.y * 0.55));
  vec3 d = L - q; float r2 = dot(d, d);
  return vec3(1.0, 0.52, 0.17) * cellLit(q) * (0.30 + 0.70 * max(0.0, dot(n, d * inversesqrt(r2 + 1e-3)))) / (0.45 + r2 * 0.16);
}`;

// Relevo, mancha e junta por tipo de superfície. `alb` entra e sai; `hh` guarda a altura para inclinar a normal.
const SURFACE = /* glsl */`
void surface(float k, vec3 wp, vec3 wn, vec2 uvm, vec2 sz, inout vec3 alb){
  vec3 a = abs(wn);
  vec2 q = a.x > 0.6 ? wp.zy : (a.z > 0.6 ? wp.xy : wp.xz);
  float fw = length(fwidth(wp)) * 0.7;
  float near = 1.0 - smoothstep(0.05, 0.16, fw);
  vec4 big = texture2D(uNz, q * 0.045 + 0.13); vec4 mid = texture2D(uNz, q * 0.31); vec4 fine = texture2D(uNz, q * 1.7);
  bool lng = sz.y > sz.x; vec2 g = lng ? uvm.yx : uvm;          // g.x ao longo da peça, g.y na largura
  float seed = h1(sz);
  if (k < 0.5) return;
  if (k < 1.5) {                                                // reboco pintado
    float m = big.r * 0.65 + mid.g * 0.35;
    alb *= 0.90 + 0.20 * m; alb *= 0.965 + 0.07 * fine.b;
    if (a.y < 0.6) alb *= mix(vec3(0.74, 0.71, 0.68), vec3(1.0), smoothstep(0.05, 0.75, wp.y + 0.35 * mid.g));
    hh = 0.004 * fine.b;
  } else if (k < 2.5) {                                         // concreto: mancha, junta de forma e furo do tirante
    float m = big.r * 0.5 + mid.g * 0.5;
    alb *= 0.80 + 0.36 * m; alb *= 0.95 + 0.10 * fine.b;
    vec2 pn = vec2(2.44, 1.22); vec2 c = abs(fract(q / pn) - 0.5) * pn; float j = min(pn.x * 0.5 - c.x, pn.y * 0.5 - c.y);
    float gr = groove(j, 0.008, fw) * near; alb *= 1.0 - 0.28 * gr;
    float hole = groove(length(vec2(abs(c.x - 0.75), c.y - 0.30)), 0.022, fw) * near; alb *= 1.0 - 0.45 * hole;
    hh = 0.006 * fine.b - 0.006 * gr - 0.01 * hole;
  } else if (k < 3.5) {                                         // madeira: veio ao longo da peça
    vec4 v = texture2D(uNz, vec2(g.x * 0.10, g.y * 1.9) + seed);
    alb *= 0.62 + 0.72 * v.g; alb = mix(alb, alb * vec3(1.06, 0.98, 0.88), v.r);
    hh = 0.004 * v.g; hR = -0.12;
  } else if (k < 4.5) {                                         // pedra em filetes
    float rh = 0.17; float row = floor(q.y / rh); float ln = 0.42 + 0.5 * h1(vec2(row, 2.0)); float cx = q.x / ln + h1(vec2(row, 5.0)) * 9.0;
    vec2 id = vec2(floor(cx), row); float r = h1(id);
    float jy = min(fract(q.y / rh), 1.0 - fract(q.y / rh)) * rh; float jx = min(fract(cx), 1.0 - fract(cx)) * ln;
    float gr = groove(min(jx, jy), 0.007, fw);
    vec3 st = mix(alb * 0.72, alb * vec3(1.42, 1.36, 1.26), r); st = mix(st, vec3(dot(st, vec3(0.333))), 0.35 * h1(id + 9.0));
    st *= 0.86 + 0.28 * mid.g; st *= 0.92 + 0.16 * fine.b;
    alb = mix(st, st * 0.30, gr * 0.85);
    hh = near * (0.030 * r * (1.0 - gr) + 0.010 * fine.b);
  } else if (k < 5.5) {                                         // deck em réguas
    float bw = 0.14; float b = floor(g.y / bw); float r = h1(vec2(b, 3.0) + sz); vec4 v = texture2D(uNz, vec2(g.x * 0.12 + r, g.y * 2.1));
    float jn = min(fract(g.y / bw), 1.0 - fract(g.y / bw)) * bw; float gr = groove(jn, 0.006, fw);
    vec3 wd = alb * vec3(0.96, 0.80, 0.62); alb = wd * (0.72 + 0.34 * r) * (0.80 + 0.42 * v.g); alb *= 1.0 - 0.62 * gr;
    hh = near * (-0.010 * gr + 0.003 * v.g); hR = -0.15;
  } else if (k < 6.5) {                                         // placa de piso com junta
    vec2 pn = vec2(0.9); vec2 id = floor(q / pn); vec2 c = min(fract(q / pn), 1.0 - fract(q / pn)) * pn; float gr = groove(min(c.x, c.y), 0.010, fw);
    alb *= 0.88 + 0.20 * h1(id); alb *= 0.86 + 0.28 * mid.g; alb *= 0.94 + 0.12 * fine.b; alb *= 1.0 - 0.45 * gr;
    hh = near * (0.004 * fine.b - 0.008 * gr);
  } else if (k < 7.5) {                                         // cobertura
    if (a.y > 0.3) {
      if (uKindB > 2.5) {                                       // telha metálica trapezoidal
        float t = abs(fract(wp.x / 0.42) - 0.5) * 2.0; float tr = smoothstep(0.52, 0.80, t);
        float far = 1.0 - smoothstep(0.10, 0.30, fw);
        alb *= 0.90 + 0.18 * big.r; alb *= mix(1.0, 0.82 + 0.26 * tr, far); hh = 0.045 * tr * far; hR = -0.35;
      } else {                                                  // telha em fiadas
        float sl = length(vec2(wp.z, wp.y)) ; float s = abs(wp.z) / 0.36; float co = floor(s); float ct = wp.x / 0.24 + 0.5 * mod(co, 2.0);
        float w = 0.5 + 0.5 * cos(6.2832 * ct); float st = 1.0 - fract(s); float r = h1(vec2(floor(ct + 0.5), co) + step(0.0, wp.z) * 40.0);
        alb *= 0.74 + 0.40 * r; alb *= 0.84 + 0.30 * big.r; float gr = groove(fract(s) * 0.36, 0.018, fw);
        alb *= 1.0 - 0.45 * gr * near; alb *= mix(1.0, 0.72 + 0.36 * w, near); hh = near * (0.035 * w + 0.020 * st);
      }
    } else { alb *= 0.90 + 0.20 * big.r; }
  } else if (k < 8.5) {                                         // porta: ripas na vertical e puxador
    float f = fract(uvm.x / 0.15); float gr = groove(min(f, 1.0 - f) * 0.15, 0.006, fw); alb *= 1.25 - 0.6 * gr; hh = -0.008 * gr * near;
    float pux = step(abs(uvm.x - sz.x + 0.16), 0.02) * step(abs(uvm.y - 1.15), 0.42) * step(0.8, sz.x); alb = mix(alb, vec3(0.62, 0.60, 0.56), pux);
  } else if (k < 9.5) {                                         // portão seccionado
    float f = fract(uvm.y / 0.28); float gr = groove(min(f, 1.0 - f) * 0.28, 0.012, fw); alb = mix(vec3(0.30, 0.34, 0.38), vec3(0.10), gr * 0.8); alb *= 0.90 + 0.20 * mid.g; hh = -0.012 * gr;
  } else if (k > 11.5) {                                        // laje e piso interno: mancha larga e junta fina
    vec2 pn = vec2(1.2); vec2 c = min(fract(q / pn), 1.0 - fract(q / pn)) * pn; float gr = groove(min(c.x, c.y), 0.006, fw) * step(0.6, a.y) * near;
    alb *= 0.84 + 0.26 * (big.r * 0.6 + mid.g * 0.4); alb *= 0.97 + 0.06 * fine.b; alb *= 1.0 - 0.20 * gr; hh = near * 0.002 * fine.b;
  } else if (k > 10.5) {                                        // pastilha do fundo da piscina
    vec2 c = fract(q / 0.22); float gr = groove(min(min(c.x, 1.0 - c.x), min(c.y, 1.0 - c.y)) * 0.22, 0.010, fw); alb = mix(vec3(0.10, 0.44, 0.56) * (0.80 + 0.4 * h1(floor(q / 0.22))), vec3(0.45, 0.70, 0.76), gr * 0.7);
  }
}
vec3 bumped(vec3 wp, vec3 wn){                                  // Mikkelsen, por derivada de tela: uma leitura só por pixel
  vec3 sx = dFdx(wp); vec3 sy = dFdy(wp); vec3 r1 = cross(sy, wn); vec3 r2 = cross(wn, sx); float det = dot(sx, r1);
  vec3 gr = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2);
  return normalize(abs(det) * wn - gr);
}`;

const VERT_W = `vec4 wV = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
wV = instanceMatrix * wV;
#endif
vW = (modelMatrix * wV).xyz;`;
const VERT_N = '#include <defaultnormal_vertex>\nvWN = inverseTransformDirection(transformedNormal, viewMatrix);';

// Material das peças. `o`: { edge, skipY, box, glass, water, roof, uGhost }
export function dress(material, U, o) {
  const ghost = { value: 0 };
  material.userData.uGhost = ghost;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uGhost: ghost });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vW; varying vec3 vWN; varying vec2 vUvE; varying vec2 vSzE; varying float vSkE; varying float vK;
${o.box ? 'attribute vec2 fax; attribute float aK;' : ''}`)
      .replace('#include <defaultnormal_vertex>', VERT_N)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
${VERT_W}
${o.box ? `vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vK = aK; vSkE = (fax.x < 0.5 && fax.y > 1.5) ? 1.0 : 0.0;
vSzE = vec2(fax.x < 0.5 ? sc.x : (fax.x < 1.5 ? sc.y : sc.z), fax.y < 0.5 ? sc.x : (fax.y < 1.5 ? sc.y : sc.z)); vUvE = uv;`
    : `vK = ${o.roof ? '7.0' : '0.0'}; vSkE = 0.0; vSzE = vec2(1.0); vUvE = vec2(0.5);`}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${SURFACE}\nvarying vec2 vUvE; varying vec2 vSzE; varying float vSkE; varying float vK; uniform float uGhost;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 wN0 = normalize(vWN);
if (uRel > 0.001) { vec3 flat0 = diffuseColor.rgb; surface(floor(vK + 0.5), vW, wN0, vUvE * vSzE, vSzE, diffuseColor.rgb); diffuseColor.rgb = mix(flat0, diffuseColor.rgb, uRel); hh *= uRel; hR *= uRel; }
vec3 alb0 = diffuseColor.rgb; vec3 inL = indoor(vW, wN0) * uInt;
{ vec3 q = abs(vW + wN0 * 0.12); if (q.x < uBox.x - 0.1 && q.z < uBox.y - 0.1 && vW.y + wN0.y * 0.12 > uBox.z - 0.02 && vW.y + wN0.y * 0.12 < uBox.w) diffuseColor.rgb *= 1.0 - 0.68 * uInt; }   // por dentro, o sol pesa menos que a lâmpada
float eE = 0.0;
${o.box ? `vec2 ddE = min(vUvE, 1.0 - vUvE) * vSzE; float dE = min(ddE.x, ddE.y); float wE = max(fwidth(dE), 1e-5);
eE = (1.0 - smoothstep(wE * 0.7, wE * 1.7, dE)) * (1.0 - vSkE * ${o.skipY ? '1.0' : '0.0'});
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.22, eE * ${o.edge.toFixed(2)} * (1.0 - uGhost));` : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + hR, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 wN = wN0;
${o.water ? `{ vec2 p = vW.xz; float e = 0.05; vec2 s = vec2(0.33, 0.27); float a0 = texture2D(uNz, p * s).g + 0.5 * texture2D(uNz, p * s * 2.3 + 0.4).g;
float ax = texture2D(uNz, (p + vec2(e, 0.0)) * s).g + 0.5 * texture2D(uNz, (p + vec2(e, 0.0)) * s * 2.3 + 0.4).g; float az = texture2D(uNz, (p + vec2(0.0, e)) * s).g + 0.5 * texture2D(uNz, (p + vec2(0.0, e)) * s * 2.3 + 0.4).g;
if (wN0.y > 0.5) wN = normalize(vec3((a0 - ax) * 2.2, 1.0, (a0 - az) * 2.2)); }`
    : 'if (uRel > 0.001) wN = bumped(vW, wN0);'}
normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz) ${o.double ? '* faceDirection * (gl_FrontFacing ? 1.0 : -1.0)' : ''};`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
vec3 vV = normalize(cameraPosition - vW); float fr = pow(1.0 - abs(dot(vV, wN0)), 3.0);
${o.glass ? `{ float on = cellLit(vW - wN0 * 0.3) * uInt; float cur = 0.75 + 0.25 * sin(vW.x * 21.0 + vW.z * 21.0);
  bool out_ = abs(vW.x) > uBox.x + 0.05 || abs(vW.z) > uBox.y + 0.05;
  if (!out_ && vW.y > uBox.z) { totalEmissiveRadiance += vec3(1.0, 0.52, 0.17) * on * (0.10 + 0.18 * vUvE.y) * cur; diffuseColor.a *= mix(1.0, 0.50, on); }
  diffuseColor.a = clamp(diffuseColor.a + fr * 0.45, 0.0, 1.0); }` : o.water ? 'totalEmissiveRadiance *= 0.35; totalEmissiveRadiance += vec3(0.02, 0.16, 0.20) * uInt; diffuseColor.a = mix(0.42, 0.85, fr);'
    : `totalEmissiveRadiance += alb0 * inL * (1.0 - 0.6 * eE * (1.0 - uGhost)) * 1.25;
if (vK > 9.5 && vK < 10.5) totalEmissiveRadiance += vec3(1.0, 0.82, 0.58) * uInt * 0.9 * step(0.07, min(vUvE.y, 1.0 - vUvE.y) * vSzE.y) * step(0.07, min(vUvE.x, 1.0 - vUvE.x) * vSzE.x) * (0.8 + 0.2 * vUvE.y);`}
if (uGhost > 0.01) { totalEmissiveRadiance += vec3(0.42, 0.62, 0.85) * uGhost * (eE * 0.55 + fr * 0.35); diffuseColor.a = clamp(diffuseColor.a * (1.0 + uGhost * (2.0 * fr + 3.0 * eE)), 0.0, 1.0); }`);
  };
  material.customProgramCacheKey = () => `v6${JSON.stringify(o)}`;
  return material;
}

// Base: jardim dentro do lote, pedra escura fora, sombra de contato e a luz das janelas caindo no chão.
export function dressGround(material, U) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace('#include <defaultnormal_vertex>', VERT_N).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_W}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}\n${SURFACE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float fwG = length(fwidth(vW)) * 0.7; vec4 bG = texture2D(uNz, vW.xz * 0.04); vec4 mG = texture2D(uNz, vW.xz * 0.29); vec4 fG = texture2D(uNz, vW.xz * 2.3);
vec2 qL = abs(vW.xz - uLot.xy) - uLot.zw + 1.0; float sdL = length(max(qL, 0.0)) + min(max(qL.x, qL.y), 0.0) - 1.0;
float grass = (1.0 - smoothstep(-fwG, fwG, sdL)); float curb = (1.0 - smoothstep(0.11, 0.11 + fwG, abs(sdL - 0.09)));
vec3 dk = diffuseColor.rgb * (0.80 + 0.35 * bG.r);
vec3 gr = mix(vec3(0.034, 0.078, 0.028), vec3(0.105, 0.165, 0.056), clamp(bG.r * 0.55 + mG.g * 0.45, 0.0, 1.0)) * (0.60 + 0.80 * fG.b);
if (uKindB > 1.5) { vec2 pn = vec2(2.5); vec2 c = min(fract(vW.xz / pn), 1.0 - fract(vW.xz / pn)) * pn; gr = vec3(0.150, 0.158, 0.165) * (0.75 + 0.5 * (bG.r * 0.5 + mG.g * 0.5)) * (0.9 + 0.2 * fG.b); gr *= 1.0 - 0.4 * groove(min(c.x, c.y), 0.012, fwG); }   // loja e galpão: pátio de concreto
diffuseColor.rgb = mix(dk, gr, grass); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.42, 0.41) * (0.85 + 0.3 * mG.g), curb);
hh = grass * (uKindB > 1.5 ? 0.006 : 0.05) * fG.b * (1.0 - smoothstep(0.04, 0.14, fwG)); hh *= uRel;
vec2 qB = abs(vW.xz) - uBox.xy; float sdB = length(max(qB, 0.0)) + min(max(qB.x, qB.y), 0.0);
diffuseColor.rgb *= 1.0 - 0.50 * exp(-max(sdB, 0.0) / 0.55) * mix(0.5, 1.0, uMob);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(bumped(vW, normalize(vWN)), 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float ins = 1.0 - smoothstep(-0.8, 0.9, abs(vW.x) - uBox.x); float dz = vW.z - uBox.y; vec3 pc = vec3(clamp(vW.x, -uBox.x + 0.1, uBox.x - 0.1), uBox.z + 0.2, uBox.y - 0.4);
  if (dz > 0.0 && uKindB < 2.5) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.52, 0.18) * uInt * uSpill * ins * cellLit(pc) * 2.6 * exp(-dz / 1.1); }`);
  };
  material.customProgramCacheKey = () => 'v6ground';
  return material;
}

// Árvore com folhas: miolo escuro e folhas em losango espalhadas na copa, normais para fora (luz macia). Centrada em y, de -0,5 a 0,5.
export function leafTree(T, leaves = 900) {
  let s = 91; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const pos = []; const nor = []; const col = [];
  const put = (g, hex) => { const h = g.index ? g.toNonIndexed() : g; h.computeVertexNormals(); const c = new T.Color(hex); pos.push(...h.attributes.position.array); nor.push(...h.attributes.normal.array); for (let i = 0; i < h.attributes.position.count; i += 1) col.push(c.r, c.g, c.b); g.dispose(); };
  const trunk = new T.CylinderGeometry(0.035, 0.06, 0.5, 6); trunk.translate(0, -0.25, 0); put(trunk, 0x5a4433);
  const Q = 0.60;                                                // a peça é esticada na altura: a copa nasce achatada para ficar redonda
  const blobs = [[0, 0.20, 0, 0.36], [0.22, 0.12, 0.10, 0.25], [-0.22, 0.13, 0.08, 0.26], [0.03, 0.11, -0.24, 0.25], [-0.05, 0.10, 0.23, 0.25], [0.10, 0.27, -0.08, 0.27], [-0.10, 0.27, 0.06, 0.25]];
  for (const [x, y, z, r] of blobs) { const g = new T.IcosahedronGeometry(r * 0.86, 1); g.scale(1, Q, 1); g.translate(x, y, z); put(g, 0x3d6b3c); }
  const n = new T.Vector3(); const t = new T.Vector3(); const b = new T.Vector3(); const p = new T.Vector3(); const c = new T.Color(); const ax = new T.Vector3();
  for (let i = 0; i < leaves; i += 1) {
    const [x, y, z, r] = blobs[Math.floor(rnd() * blobs.length)];
    const u = rnd() * 2 - 1; const a = rnd() * Math.PI * 2; const q = Math.sqrt(1 - u * u); n.set(q * Math.cos(a), u, q * Math.sin(a));
    p.copy(n).multiplyScalar(r * (0.84 + 0.18 * rnd())); p.y *= Q; p.add(ax.set(x, y, z));
    ax.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.5).add(n).normalize();
    t.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(ax).normalize(); b.crossVectors(ax, t);
    const L = 0.032 + 0.022 * rnd(); const W = L * 0.7;
    const P = [[-L, 0], [0, -W], [L, 0], [0, W]].map(([m, k]) => [p.x + t.x * m + b.x * k, p.y + (t.y * m + b.y * k) * Q, p.z + t.z * m + b.z * k]);
    c.setHSL(0.255 + 0.07 * rnd(), 0.40, 0.20 + 0.10 * rnd() + 0.12 * Math.max(0, p.y));
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...P[k]); nor.push(n.x * 0.75, n.y * 0.75 + 0.25, n.z * 0.75); col.push(c.r, c.g, c.b); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}

// Halo dos tubos e pontos de luz: casca maior, somada à imagem. Faz o papel do brilho largo sem passe de tela.
export function haloMaterial(T, planes) {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, clipping: true, clippingPlanes: planes, uniforms: { uA: { value: 1 }, uC: { value: new T.Color(1, 1, 1) } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
#include <clipping_planes_pars_vertex>
void main(){ mat3 m = mat3(instanceMatrix); vec3 n = m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))); vN = normalize(normalMatrix * n);
vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vV = -mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
#include <clipping_planes_vertex>
}`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; uniform float uA; uniform vec3 uC;
#include <clipping_planes_pars_fragment>
void main(){
#include <clipping_planes_fragment>
float k = max(0.0, dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC * uA * k * k * k, 1.0);
#include <colorspace_fragment>
}`,
  });
}
