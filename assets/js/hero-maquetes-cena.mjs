import * as THREE from '../vendor/three/build/three.module.js';
import { MAT, PIPE_VIS, withEdges, boxGeometry, gableGeometry, treeGeometry } from '../../orcamento-src/src/maquete5_scene.mjs';
import { modelos, DURACAO, MEIO } from './hero-maquetes-modelos.mjs';
import { computeLayouts, modelLayout, transitionDelays, elementProgress } from './vendor/craftbot/knolling.mjs';
import { patchAnimation, STAGGER, LIFT } from './vendor/craftbot/animations.mjs';
import { bandLabels } from './vendor/craftbot/band-labels.mjs';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const axes = {
  x: new THREE.Quaternion().setFromAxisAngle(vec(0, 0, 1), -Math.PI / 2),
  y: new THREE.Quaternion(),
  z: new THREE.Quaternion().setFromAxisAngle(vec(1, 0, 0), Math.PI / 2),
};
const siteCoords = ([x, y, z]) => [x, z, -y];
const craftCoords = ([x, y, z]) => [x, -z, y];
const craftToSite = new THREE.Quaternion().setFromAxisAngle(vec(1, 0, 0), -Math.PI / 2);
const siteToCraft = craftToSite.clone().invert();

function layer(part) {
  if (part.floor < 0) return 0;
  if (part.name === 'Pilar') return 1;
  if (part.name === 'Viga') return 2;
  if (part.mat === 'laje') return 3;
  if (part.order >= 55) return 6;
  return part.order >= 50 ? 5 : 4;
}

function sizeOf(part) {
  const [x, y, z] = part.s;
  return part.shape === 'cyl' ? [x * PIPE_VIS, y, z * PIPE_VIS] : part.s;
}

function arrange(parts) {
  const count = parts.length;
  const centers = new Float32Array(count * 3);
  const dims = new Float32Array(count * 3);
  const frames = new Float32Array(count * 9);
  const layers = new Uint8Array(count);
  parts.forEach((part, i) => {
    const rotation = axes[part.axis ?? 'y'];
    const center = part.shape === 'gable' ? [part.p[0], part.p[1] + part.s[1] / 2, part.p[2]] : part.p;
    const size = sizeOf(part);
    const widths = part.shape === 'cyl' ? [2 * size[0], size[1], 2 * size[2]] : size;
    const basis = [vec(1, 0, 0), vec(0, 1, 0), vec(0, 0, 1)]
      .map((axis, k) => ({ axis: axis.applyQuaternion(rotation), width: widths[k] }))
      .sort((a, b) => b.width - a.width);
    basis[2].axis.crossVectors(basis[0].axis, basis[1].axis);
    centers.set(craftCoords(center), i * 3);
    dims.set(basis.map(({ width }) => width), i * 3);
    frames.set(basis.flatMap(({ axis }) => craftCoords(axis.toArray())), i * 9);
    layers[i] = layer(part);
  });
  const model = { count, centers, dims, frames, layer: layers };
  const { model: assembled, stacked } = computeLayouts(model, modelLayout(model).bounds);
  return {
    stacked,
    out: transitionDelays(model, 'model', 'stacked', assembled, stacked),
    back: transitionDelays(model, 'stacked', 'model', stacked, assembled),
  };
}

function makeModel(spec, uniforms, cpu) {
  const root = new THREE.Group();
  const parts = spec.parts.filter(({ shape, layer }) => shape !== 'arvore' && layer !== 'terreno');
  const extra = spec.parts.filter(part => !parts.includes(part));
  const { stacked, out, back } = arrange(parts);
  const ordered = parts.map(p => p.order);
  const minOrder = Math.min(...ordered);
  const orderRange = Math.max(...ordered) - minOrder;
  const groups = new Map();
  const plant = new THREE.Group();
  const geometry = {
    box: boxGeometry(THREE),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
    gable: gableGeometry(THREE).translate(0, -0.5, 0),
    arvore: treeGeometry(THREE),
  };
  parts.forEach((part, i) => {
    const key = part.shape + '/' + part.mat;
    if (!groups.has(key)) groups.set(key, []);
    const from = new THREE.Vector3(...part.p);
    if (part.shape === 'gable') from.y += part.s[1] / 2;
    const qFrom = axes[part.axis ?? 'y'];
    const qStack = new THREE.Quaternion().fromArray(stacked.quats, 4 * i);
    const to = vec(...siteCoords(stacked.positions.subarray(3 * i, 3 * i + 3)));
    const qTo = craftToSite.clone().multiply(qStack).multiply(siteToCraft).multiply(qFrom);
    groups.get(key).push({
      part, from, to, qFrom, qTo, size: vec(...sizeOf(part)), out: out[i], back: back[i],
      spawn: 2.55 * (part.order - minOrder) / orderRange,
    });
  });
  for (const part of extra) {
    const mesh = new THREE.Mesh(geometry[part.shape], new THREE.MeshStandardMaterial(MAT[part.mat]));
    mesh.position.fromArray(part.p);
    mesh.scale.fromArray(part.s);
    plant.add(mesh);
  }
  root.add(plant);
  const batches = [];
  for (const list of groups.values()) {
    const { part } = list[0];
    const def = MAT[part.mat];
    const material = new THREE.MeshStandardMaterial({
      color: def.color, roughness: def.roughness, metalness: def.metalness ?? 0,
      emissive: def.emissive ?? 0, emissiveIntensity: def.emissiveIntensity ?? 1,
      transparent: !!def.glass, opacity: def.opacity ?? 1, depthWrite: !def.glass,
      side: part.shape === 'gable' ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (part.shape === 'box') withEdges(material, def.skipY ? 0.48 : 0.5, !!def.skipY);
    const geo = geometry[part.shape].clone();
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    mesh.frustumCulled = false;
    const matrix = new THREE.Matrix4();
    if (!cpu) {
      const attr = (name, size, values) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values.flat()), size));
      attr('aSpawn', 1, list.map(p => p.spawn));
      attr('aFromP', 3, list.map(p => p.from.toArray()));
      attr('aToP', 3, list.map(p => p.to.toArray()));
      attr('aFromQ', 4, list.map(p => p.qFrom.toArray()));
      attr('aToQ', 4, list.map(p => p.qTo.toArray()));
      attr('aDelay', 2, list.map(p => [p.out, p.back]));
      list.forEach((p, i) => mesh.setMatrixAt(i, matrix.makeScale(...p.size.toArray())));
      patchAnimation(material, uniforms);
    }
    root.add(mesh);
    batches.push({ mesh, list });
  }

  const { w, d } = spec.dims;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w + 5, 0.28, d + 5),
    new THREE.MeshStandardMaterial({ color: 0x425361, roughness: 0.95 }));
  pad.position.y = -1.36;
  plant.add(pad);
  return { root, plant, batches, stacked, spec };
}

// Comparator only. The live path never visits the batches after initialization.
function renderCpu(model, spawn, knoll) {
  const object = new THREE.Object3D();
  for (const { mesh, list } of model.batches) {
    list.forEach((piece, i) => {
      const returning = knoll < 0;
      let u = elementProgress(Math.abs(knoll), returning ? piece.back : piece.out, STAGGER);
      if (returning) u = 1 - u;
      object.position.copy(piece.from).lerp(piece.to, u);
      object.position.y += LIFT * Math.sin(Math.PI * u);
      object.quaternion.copy(piece.qFrom).slerp(piece.qTo, u);
      object.scale.copy(piece.size).multiplyScalar(Math.max(0.00001, THREE.MathUtils.smoothstep(spawn - piece.spawn, 0, 0.52)));
      object.updateMatrix();
      mesh.setMatrixAt(i, object.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
}

export function createScene(host, { cpu = false, capture = false, onFrame, onFailure } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: capture });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x172332, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xe8eef5, 0x55606b, 1));
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.6);
  sun.position.set(6, 11, 9);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xd4dde8, 0.45);
  rim.position.set(-6, 7, -8);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 550);
  const uniforms = { uSpawn: { value: 0 }, uKnoll: { value: 0 } };
  const gallery = modelos().map(spec => makeModel(spec, uniforms, cpu));
  gallery.forEach(model => scene.add(model.root));
  const labels = host.querySelector('.hero-maquetes-bands');
  const canvas = renderer.domElement;
  canvas.className = 'hero-maquetes-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); onFailure?.(); });
  let elapsed = 0;
  let angle = 0;
  let elevation = 0;
  let dragging = null;
  let labelModel = null;
  let aspect = 1;
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    if (w / h !== aspect) labelModel = null;
    aspect = w / h;
    renderer.setSize(w, h, false);
    render(elapsed);
  });
  resize.observe(host);
  function render(time) {
    elapsed = time;
    const t = ((time % DURACAO) + DURACAO) % DURACAO;
    const index = t < MEIO ? 0 : 1;
    const phase = t % MEIO;
    const model = gallery[index];
    const { w, d, height } = model.spec.dims;
    const { min, max } = model.stacked.bounds;
    const k = phase < 5.1 ? 0 : phase < 7.1 ? (phase - 5.1) / 2
      : phase < 8.6 ? 1 : -clamp((phase - 8.6) / 1.95, 0.00001, 1);
    const stacked = phase >= 7.1 && phase < 8.6;
    const towardStack = THREE.MathUtils.smoothstep(k < 0 ? 1 + k : k, 0, 1);
    gallery[0].root.visible = index === 0;
    gallery[1].root.visible = index === 1;
    model.plant.visible = towardStack < 0.23;
    uniforms.uSpawn.value = Math.min(phase - 0.33, 4);
    uniforms.uKnoll.value = k;
    if (cpu) renderCpu(model, uniforms.uSpawn.value, k);
    const az = mix(0.75 + clamp((phase - 3.1) / 2, 0, 1) * 0.42 + angle, 0.08, towardStack);
    const el = mix(0.42 + elevation, 1.13, towardStack);
    const radius = mix(Math.hypot(w + 4, d + 4, height) * (index ? 0.59 : 0.54), Math.hypot(max[0] - min[0], max[1] - min[1]) * 0.52, towardStack);
    const target = vec(0, mix(height * (index ? 0.36 : 0.44), 0.3, towardStack), 0);
    const distance = radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(aspect, 1.16);
    camera.aspect = aspect;
    camera.position.copy(target).addScaledVector(vec(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const opacity = Math.min(clamp(phase / 0.32, 0, 1), clamp((MEIO - phase) / 0.4, 0, 1));
    canvas.style.opacity = String(opacity);
    labels.hidden = !stacked;
    if (stacked && labelModel !== model) {
      bandLabels(labels, model.stacked.bands, vec, camera);
      labelModel = model;
    }
    renderer.render(scene, camera);
    onFrame?.({ index, phase, stacked, opacity });
  }
  const rotate = (dx, dy) => {
    angle -= dx * 0.008;
    elevation = clamp(elevation + dy * 0.005, -0.31, 0.68);
    render(elapsed);
  };
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    dragging = [event.clientX, event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!dragging) return;
    rotate(event.clientX - dragging[0], event.clientY - dragging[1]);
    dragging = [event.clientX, event.clientY];
  });
  canvas.addEventListener('lostpointercapture', () => { dragging = null; });
  return {
    render, rotate,
    dispose() {
      resize.disconnect();
      scene.traverse(node => { node.geometry?.dispose(); node.material?.dispose(); });
      renderer.dispose();
      canvas.remove();
      labels.hidden = true;
    },
  };
}
