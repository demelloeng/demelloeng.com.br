import { ROTULOS, MEIO, DURACAO, INICIO_VIDEO } from './hero-maquetes-config.mjs';

const figure = document.querySelector('[data-hero-maquetes]');
const stage = figure.querySelector('.hero-maquetes-stage');
const readout = figure.querySelector('.hero-maquetes-title');
const button = figure.querySelector('button');
const buttonLabel = button.querySelector('.gvl-motion-label');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrowTouch = matchMedia('(hover: none) and (max-width: 767px)');
const poster = stage.querySelector('img');
const video = stage.querySelector('video');
const local = location.hostname === '127.0.0.1';
const testing = local ? new URLSearchParams(location.search).get('hero-maquetes') : null;
let mode = 'poster';
let enabled = !reduced.matches;
let explicit = false;
let inView = false;
let elapsed = INICIO_VIDEO;
let start = null;
let raf = 0;
let activeScene;
let initialising;
let displayed = 1;
let sampled = 0;
let slow = 0;

function announce(index) {
  if (displayed === index) return;
  displayed = index;
  readout.textContent = ROTULOS[index];
}

// Qual maquete o vídeo mostra num instante (o vídeo começa em INICIO_VIDEO do ciclo).
const indiceDoVideo = tempo => (tempo + INICIO_VIDEO) % DURACAO < MEIO ? 0 : 1;

// Poster do sobrado fora da tela e da leitura enquanto o vídeo toca; a figura descreve as duas maquetes.
function posterOculto(oculto) {
  if (oculto) {
    poster.setAttribute('aria-hidden', 'true');
    stage.setAttribute('role', 'img');
    stage.setAttribute('aria-label', 'Maquetes de prédio e sobrado em montagem.');
  } else {
    poster.removeAttribute('aria-hidden');
    stage.removeAttribute('role');
    stage.removeAttribute('aria-label');
  }
}

function seguirVideo() {
  video.ontimeupdate = () => announce(indiceDoVideo(video.currentTime));
  if (!('requestVideoFrameCallback' in video)) return;
  const quadro = (_, meta) => {
    if (mode !== 'video') return;
    announce(indiceDoVideo(meta.mediaTime));
    video.requestVideoFrameCallback(quadro);
  };
  video.requestVideoFrameCallback(quadro);
}

function tick(now) {
  const interval = start === null ? 0 : Math.max(0, now - start);
  elapsed += interval / 1000;
  start = now;
  const before = performance.now();
  activeScene.render(elapsed);
  const phase = elapsed % MEIO;
  if (!testing && ((phase >= 0.6 && phase < 3) || (phase >= 5.15 && phase < 7.1) || (phase >= 8.7 && phase < 10.55))) {
    sampled += 1;
    if (interval > 26 || performance.now() - before >= 16) slow += 1;
    if (sampled >= 24) {
      if (slow >= 8) {
        showVideo();
        return;
      }
      sampled = 0;
      slow = 0;
    }
  }
  raf = requestAnimationFrame(tick);
}

function update() {
  const moving = enabled && inView && !document.hidden && testing !== 'capture' && testing !== 'bench';
  button.dataset.enabled = String(enabled);
  buttonLabel.textContent = enabled ? 'Pausar' : explicit ? 'Retomar' : 'Mostrar montagem';
  if (mode === 'video') {
    if (moving && video.paused) video.play().catch(error => {
      if (error.name !== 'AbortError' && enabled && video.paused && !document.hidden && inView) {
        enabled = false;
        update();
      }
    });
    else if (!moving) video.pause();
  }
  if (mode === 'live' && moving && !raf) raf = requestAnimationFrame(tick);
  if (!moving) {
    cancelAnimationFrame(raf);
    raf = 0;
    start = null;
  }
}

function showVideo() {
  const handoff = mode === 'live' && elapsed > 0;
  cancelAnimationFrame(raf);
  raf = 0;
  start = null;
  activeScene?.dispose();
  activeScene = null;
  stage.tabIndex = -1;
  stage.removeAttribute('aria-label');
  mode = 'video';
  video.muted = true;
  figure.dataset.mode = mode;
  announce(1); // até o vídeo tocar, a tela mostra o poster do sobrado
  video.addEventListener('playing', () => {
    video.hidden = false;
    posterOculto(true);
    announce(indiceDoVideo(video.currentTime));
  }, { once: true });
  video.addEventListener('error', () => {
    video.hidden = true;
    button.hidden = true;
    posterOculto(false);
    announce(1);
    mode = 'poster';
    figure.dataset.mode = mode;
  }, { once: true });
  seguirVideo();
  for (const source of video.querySelectorAll('source')) source.src = source.dataset.src;
  if (handoff) video.addEventListener('loadedmetadata', () => {
    video.currentTime = ((elapsed - INICIO_VIDEO) % DURACAO + DURACAO) % DURACAO;
  }, { once: true });
  video.load();
  update();
}

async function initialize() {
  if (mode !== 'poster' || initialising || (!enabled && testing !== 'capture')) return;
  const lowMemory = navigator.deviceMemory > 0 && navigator.deviceMemory <= 4;
  const forceLive = ['capture', 'bench', 'gpu', 'cpu'].includes(testing);
  if (!forceLive && !window.WebGL2RenderingContext) {
    showVideo();
    return;
  }
  if (!forceLive && (testing === 'video' || narrowTouch.matches || lowMemory)) {
    showVideo();
    return;
  }
  initialising = true;
  try {
    await poster.decode().catch(() => {});
    const { createScene } = await import('./hero-maquetes-cena.bundle.mjs');
    activeScene = createScene(stage, {
      cpu: testing === 'cpu',
      capture: testing === 'capture',
      onFrame: ({ index, opacity }) => announce(opacity === 0 ? 1 : index),
      onFailure: showVideo,
    });
    mode = 'live';
    figure.dataset.mode = mode;
    stage.tabIndex = 0;
    stage.setAttribute('aria-label', 'Maquetes de prédio e sobrado. Arraste ou use as setas para girar.');
    stage.addEventListener('keydown', event => {
      const movement = { ArrowLeft: [15, 0], ArrowRight: [-15, 0], ArrowUp: [0, -15], ArrowDown: [0, 15] };
      if (!movement[event.key] || !activeScene) return;
      event.preventDefault();
      activeScene.rotate(...movement[event.key]);
    });
    activeScene.render(elapsed);
    if (forceLive) window.heroMaquetes = { seek: activeScene.render };
    update();
  } catch (error) {
    if (local) console.warn('Maquetes do hero:', error);
    showVideo();
  } finally {
    initialising = false;
  }
}

function ready() {
  if (testing === 'poster') return;
  button.hidden = false;
  button.addEventListener('click', () => {
    enabled = !enabled;
    explicit = true;
    const bounds = figure.getBoundingClientRect();
    inView = bounds.bottom > 0 && bounds.top < innerHeight;
    initialize();
    update();
  });
  reduced.addEventListener('change', () => {
    explicit = false;
    enabled = !reduced.matches;
    if (!enabled) {
      activeScene?.dispose();
      activeScene = null;
      video.pause();
      video.hidden = true;
      posterOculto(false);
      elapsed = INICIO_VIDEO;
      stage.tabIndex = -1;
      stage.removeAttribute('aria-label');
      mode = 'poster';
      figure.dataset.mode = mode;
      announce(1);
    } else if (inView) initialize();
    update();
  });
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) initialize();
    update();
  }).observe(figure);
  update();
}
if (document.readyState === 'complete') setTimeout(ready, 0);
else window.addEventListener('load', () => setTimeout(ready, 0), { once: true });
