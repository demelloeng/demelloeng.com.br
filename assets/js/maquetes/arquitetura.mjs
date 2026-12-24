// Maquete V03 da página de projeto de arquitetura: configuração e a extensão própria do motor.
// Modelo: Chácara Primavera, obra modelada em BIM pela DEMELLO e a mesma cena do topo da Home. O GLB traz uma malha por
// camada; o JSON traz a ficha de cada peça, a cor do material de cada trecho de faces e a receita das árvores.
// O que a extensão faz, só com esses dois arquivos:
// - monta as árvores no navegador (arvores.mjs): galhos e copas das famílias do modelo, sem pesar no download;
// - dois estilos: Realista (a cor do material de cada peça) e Projeto (uma cor por camada, com contorno forte);
// - o vidro acompanha o botão das janelas e fica translúcido.
// Chegada pela Home: o endereço com #caixa abre a maquete em tela cheia assim que ela fica pronta.
import { maquete } from './motor.mjs?v=8';
import { plantar } from './arvores.mjs?v=1';

const caixa = document.getElementById('caixa');
const movel = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

const CORES = { terreno: 0x2b3b4b, entorno: 0x4c6177, piscina: 0x4fa3e0, pisos: 0xaebfcf, estrutura: 0xd3dde8, paredes: 0xe9eef3, escadas: 0x86a0ba, portas: 0x9db2c7, janelas: 0x56789a, vidros: 0x8ec9f5, cobertura: 0x3a72ad, mobiliario: 0x7f97b0, arvores: 0x5f8fae };
const PALCO = {
  projeto: { fundo: 0x1b242d, hemi: [0xe8eef5, 0x55606b], sol: [0xfff4e6, 2.6], contra: 0.35, forca: 0.55, exposicao: 1.05, tampa: 0x23507d, grade: true },
  realista: { fundo: 0x1b242d, hemi: [0xfff1de, 0x5d6a4c], sol: [0xffe2b8, 3.3], contra: 0.4, forca: 0.22, exposicao: 1.12, tampa: 0x3d2f22, grade: false },
};
const E = { estilo: 'realista', grade: null };

const extensao = {
  // antes de o motor montar as camadas: as árvores viram uma malha a mais, com um trecho de faces por árvore
  antesDeMontar({ THREE, raiz, meta }) {
    const { pos, cor, pecas } = plantar(meta.arvores, movel);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), 1));   // o motor desfaz o índice de toda camada
    const m = new THREE.Mesh(g); m.name = 'arvores'; raiz.add(m); meta.grupos.arvores = pecas; E.corArvores = cor;
  },

  aposMontar(ctx) {
    const { THREE, G, meta } = ctx;
    for (const [id, g] of Object.entries(G)) {   // cor do material por vértice, em linear (é como o three.js a lê)
      const n = g.malha.geometry.attributes.position.count; const c = new Float32Array(n * 3);
      if (id === 'arvores') for (let i = 0; i < c.length; i += 1) c[i] = linear(E.corArvores[i]);
      else { let o = 0; for (const [faces, h] of meta.cores[id]) { const k = [0, 2, 4].map((j) => linear(parseInt(h.slice(j, j + 2), 16) / 255)); for (let v = 0; v < faces * 3; v += 1, o += 3) c.set(k, o); } }
      g.malha.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    E.corArvores = null; if (G.arvores) G.arvores.mat.side = THREE.DoubleSide;   // folha de palmeira é uma lâmina
    const [laje, borda, grade] = ctx.base.children; laje.visible = false; borda.visible = false; E.grade = grade;   // o terreno do modelo já é a base
    const chips = [...document.querySelectorAll('#camadas .chip')];
    chips.find((b) => b.textContent === 'Vidros')?.remove();   // um botão só para a esquadria
    chips.find((b) => b.textContent === 'Janelas')?.addEventListener('click', () => { if (G.vidros) { G.vidros.ligada = G.janelas.ligada; ctx.aplicar(); } });
    document.querySelectorAll('#ui [data-estilo]').forEach((x) => x.addEventListener('click', () => {
      document.querySelectorAll('#ui [data-estilo]').forEach((y) => y.setAttribute('aria-checked', String(y === x)));
      aplicarEstilo(ctx, x.dataset.estilo);
    }));
    aplicarEstilo(ctx, E.estilo, false);
  },

  aplicar({ G, raioX }) {
    const v = G.vidros; if (!v || raioX) return;
    v.mat.transparent = true; v.mat.opacity = 0.4; v.mat.depthWrite = false; v.malha.castShadow = false; v.malha.userData.semAO = true;
  },
};

function aplicarEstilo(ctx, nome, refazer = true) {
  const { G, scene, luzes, renderer, tampa } = ctx; E.estilo = nome; const P = PALCO[nome]; const real = nome === 'realista';
  scene.background.set(P.fundo); luzes.hemi.color.set(P.hemi[0]); luzes.hemi.groundColor.set(P.hemi[1]);
  luzes.sol.color.set(P.sol[0]); luzes.sol.intensity = P.sol[1]; luzes.contra.intensity = P.contra;
  renderer.toneMappingExposure = P.exposicao; ctx.forcaAresta.value = P.forca; tampa.material.color.set(P.tampa);
  if (E.grade) E.grade.visible = P.grade;
  for (const [id, g] of Object.entries(G)) { g.mat.vertexColors = real; g.mat.color.set(real ? 0xffffff : CORES[id]); g.mat.needsUpdate = true; }
  if (refazer) ctx.aplicar();
}

const camada = (id, nome, janela, desloca, extra) => ({ id, nome, um: '', cor: CORES[id], janela, desloca, ...extra });

// quem chega da Home quer girar a obra: abre a maquete quando ela fica pronta
function abrirNaChegada() {
  if (location.hash !== '#caixa') return;
  const abrir = () => { if (!caixa.classList.contains('aberta')) caixa.click(); };
  if (caixa.dataset.pronto) { abrir(); return; }
  const mo = new MutationObserver(() => { if (caixa.dataset.pronto) { mo.disconnect(); abrir(); } });
  mo.observe(caixa, { attributes: true, attributeFilter: ['data-pronto'] });
}
abrirNaChegada();

maquete({
  principal: 'chacara',
  textoCarregando: 'Carregando a Chácara Primavera…',
  rotuloDialogo: 'Maquete 3D da Chácara Primavera',
  chao: 'min',
  corteInicial: 0.74,          // o plano do corte passa pelo salão
  arestaVariavel: true,        // o contorno é forte no Projeto e suave no Realista
  oclusao: { raio: 1.2 },
  montagemAbertaMs: 9000,      // aberta, a primeira vez conta a obra inteira, devagar
  vistas: {
    '3d': { dir: [0.62, 0.42, 1], fov: 30, margem: 1.06 },
    frente: { dir: [0, 0.24, 1], fov: 30, margem: 1.05 },
    planta: { dir: [0, 1, 0.0001], fov: 7, margem: 0.58 },
  },
  // na ordem da obra: o pilar antes do piso elevado, a parede antes do telhado, as árvores por último
  camadas: [
    camada('terreno', 'Terreno', [-0.1, 0], 0, { semRealce: true }),
    camada('entorno', 'Entorno', [0.0, 0.14], 0),
    camada('estrutura', 'Estrutura', [0.0, 0.42], 0.25),
    camada('pisos', 'Pisos', [0.08, 0.34], 0.05),
    camada('escadas', 'Escadas e guarda-corpos', [0.24, 0.5], 0.12),
    camada('paredes', 'Paredes', [0.3, 0.62], 0.35),
    camada('portas', 'Portas', [0.5, 0.66], 0.45),
    camada('janelas', 'Janelas', [0.5, 0.68], 0.45),
    camada('vidros', 'Vidros', [0.52, 0.7], 0.45),
    camada('piscina', 'Piscina', [0.36, 0.42], 0),
    camada('mobiliario', 'Mobiliário', [0.6, 0.7], 0.2),
    camada('cobertura', 'Cobertura', [0.6, 0.78], 0.9),
    camada('arvores', 'Árvores', [0.74, 1], 0, { semContorno: true }),
  ],
  extensao,
  modelos: {
    chacara: {
      glb: caixa.dataset.glb, meta: caixa.dataset.meta,
      // abre no salão, na piscina, nos chalés e na casa da árvore; em pé, no celular, só da piscina à casa da árvore
      foco: () => (movel && innerHeight > innerWidth ? [3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8]),
      sub: 'Chácara Primavera, obra modelada em BIM',
      dica: 'Chácara Primavera, obra real modelada em BIM pela DEMELLO. Passe o mouse ou toque nas peças.',
    },
  },
});
