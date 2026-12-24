// Hero da Home: a Chácara Primavera se monta uma vez e para na obra pronta.
// O pôster é o último quadro do vídeo, então quem não vê o vídeo vê a mesma cena.
const figure = document.querySelector('[data-hero-chacara]');
const video = figure.querySelector('video');
const button = figure.querySelector('button');
const label = button.querySelector('.gvl-motion-label');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const local = location.hostname === '127.0.0.1';
const testing = local ? new URLSearchParams(location.search).get('hero') : null;
let enabled = !reduced.matches && navigator.connection?.saveData !== true;
let explicit = false;
let inView = false;
let loaded = false;
let ended = false;

function load() {
  if (loaded) return;
  loaded = true;
  for (const source of video.querySelectorAll('source')) source.src = source.dataset.src;
  video.load();
}

function update() {
  const moving = enabled && inView && !document.hidden && !ended;
  button.dataset.enabled = String(moving);
  label.textContent = ended ? 'Ver de novo' : enabled ? 'Pausar' : explicit ? 'Retomar' : 'Mostrar montagem';
  if (moving) {
    load();
    if (video.paused) video.play().catch(error => {
      if (error.name === 'AbortError' || !enabled) return;
      enabled = false;
      update();
    });
  } else if (loaded) video.pause();
}

function ready() {
  if (testing === 'poster') return;
  button.hidden = false;
  video.addEventListener('playing', () => {
    video.hidden = false;
    figure.dataset.mode = 'video';
  });
  video.addEventListener('ended', () => {
    ended = true;
    update();
  });
  video.addEventListener('error', () => {
    video.hidden = true;
    button.hidden = true;
    figure.dataset.mode = 'poster';
  }, { once: true });
  button.addEventListener('click', () => {
    if (ended) {
      ended = false;
      enabled = true;
      video.currentTime = 0;
    } else enabled = !enabled;
    explicit = true;
    const bounds = figure.parentElement.getBoundingClientRect();
    inView = bounds.bottom > 0 && bounds.top < innerHeight;
    update();
  });
  reduced.addEventListener('change', () => {
    explicit = false;
    enabled = !reduced.matches;
    if (!enabled && loaded) {
      video.pause();
      video.hidden = true;
      figure.dataset.mode = 'poster';
    }
    update();
  });
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    update();
  }).observe(figure.querySelector('.hero-maquetes-stage'));
  update();
}
if (document.readyState === 'complete') setTimeout(ready, 0);
else window.addEventListener('load', () => setTimeout(ready, 0), { once: true });
