import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from '../tests/visual/node_modules/playwright/index.mjs';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:8791/');
if (base.hostname !== '127.0.0.1') throw new Error('Use somente a prévia em 127.0.0.1.');
const dir = process.argv[3] ?? '../hero-evidencias';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const paths = ['index.html', 'assets/css/home-grafite-vidro-luz.css', 'assets/js/home-grafite-vidro-luz.js'];
const baseline = Object.fromEntries(paths.map(path => [path, execFileSync('git', ['show', 'origin/main:' + path])]));
const log = { ambiente: 'Chromium headless, SwiftShader; CPU 4× em 390 px', vitals: [], quadros: [], tarefa: [] };
const mediaReady = process.env.HERO_COM_VIDEO === '1';

async function scenario(width, mode, { before = false, reduced = false, noWebGL = false, js = true } = {}) {
  const mobile = width === 390;
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 1000 }, hasTouch: mobile, isMobile: mobile,
    deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference', javaScriptEnabled: js,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /shader|WebGL/i.test(message.text())) errors.push(message.text());
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: mobile ? 4 : 1 });
  await context.route('**/*', async route => {
    const { hostname, pathname } = new URL(route.request().url());
    if (hostname !== '127.0.0.1') return route.abort();
    const source = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (before && baseline[source]) return route.fulfill({ body: baseline[source], contentType: {
      '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
    }[source.slice(source.lastIndexOf('.'))] });
    return route.continue();
  });
  await page.addInitScript(block => {
    if (block) {
      Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined });
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return /^webgl/.test(type) ? null : getContext.call(this, type, ...args);
      };
    }
    const vitals = window.heroVitals = { lcp: 0, cls: 0 };
    new PerformanceObserver(list => { vitals.lcp = list.getEntries().at(-1).startTime; })
      .observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) vitals.cls += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  }, noWebGL);
  const url = new URL(base);
  if (mode) url.searchParams.set('hero-maquetes', mode);
  await page.goto(url.href, { waitUntil: 'load' });
  return { page, context, errors, async close() {
    await context.close();
    assert.deepEqual(errors, []);
  } };
}

const hero = page => page.locator('.hero');
const screenshot = (page, file) => hero(page).screenshot({ path: join(dir, file), animations: 'disabled' });

async function frames(page, mode) {
  if (mode === 'video') {
    await page.waitForFunction(() => {
      const { currentTime } = document.querySelector('[data-hero-maquetes] video');
      return currentTime >= 5.57 && currentTime < 6.6;
    }, null, { timeout: 35000 });
  }
  return page.evaluate(async mode => {
    const costs = [];
    const intervals = [];
    const begin = performance.now();
    let previous;
    await new Promise(resolve => {
      function step(now) {
        if (previous !== undefined) intervals.push(now - previous);
        const frameStart = performance.now();
        if (mode !== 'video') window.heroMaquetes.seek(5.1 + Math.min(1.96, (now - begin) / 1000));
        costs.push(performance.now() - frameStart);
        previous = now;
        if (now - begin < 1960) requestAnimationFrame(step);
        else resolve();
      }
      requestAnimationFrame(step);
    });
    const summarize = list => ({
      n: list.length, media: list.reduce((a, b) => a + b, 0) / list.length, maximo: Math.max(...list),
    });
    return { intervaloRAF: summarize(intervals), custoJS: summarize(costs) };
  }, mode);
}

try {
  const widths = process.env.HERO_LARGURA ? [Number(process.env.HERO_LARGURA)] : [1440, 390];
  for (const width of widths) {
    for (const before of [true, false]) {
      if (!before && !mediaReady) continue;
      const run = await scenario(width, null, { before });
      await run.page.waitForFunction(() => window.heroVitals.lcp > 0, { timeout: 15000 }).catch(() => {});
      await run.page.waitForTimeout(1700);
      const vitals = await run.page.evaluate(() => {
        const navigation = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource').filter(r => r.responseEnd <= navigation.loadEventStart);
        return { ...window.heroVitals, bytes: navigation.transferSize + resources.reduce((n, r) => n + r.transferSize, 0),
          threeAntesLoad: resources.some(r => r.name.includes('three.module.js')) };
      });
      log.vitals.push({ width, before, ...vitals });
      await screenshot(run.page, `${before ? 'base' : 'atual'}-${width}.png`);
      await run.close();
    }

    const visual = await scenario(width, 'capture');
    await visual.page.locator('[data-hero-maquetes]').scrollIntoViewIfNeeded();
    await visual.page.waitForFunction(() => !!window.heroMaquetes);
    await visual.page.evaluate(() => document.fonts.ready);
    for (const [name, time] of [['montando-predio', 1.65], ['casa-pronta', 14.3], ['pilhas-predio', 7.5], ['pilhas-casa', 18.5]]) {
      await visual.page.evaluate(t => window.heroMaquetes.seek(t), time);
      await screenshot(visual.page, name + '-' + width + '.png');
    }
    await visual.page.getByRole('button', { name: 'Pausar', exact: true }).click();
    await screenshot(visual.page, 'pausado-' + width + '.png');
    const cta = visual.page.getByRole('link', { name: 'Gerar a maquete da minha obra' });
    assert.match(await cta.getAttribute('href'), /orcamento\/\?situacao=build$/);
    await cta.click({ trial: true });
    await cta.click();
    assert.match(visual.page.url(), /orcamento\/\?situacao=build$/);
    log.tarefa.push({ width, cta: visual.page.url(), pausa: true });
    await visual.close();

    if (mediaReady) {
      for (const [state, options] of [['poster', { js: false }], ['reduzido', { reduced: true }], ['sem-webgl', { noWebGL: true }], ['video', {}]]) {
        const run = await scenario(width, state === 'video' && width === 1440 ? 'video' : null, options);
        if (state === 'video' || state === 'sem-webgl') {
          const player = run.page.locator('[data-hero-maquetes] video');
          await run.page.locator('[data-hero-maquetes]').scrollIntoViewIfNeeded();
          await player.waitFor({ state: 'visible' });
        }
        await screenshot(run.page, state + '-' + width + '.png');
        if (state === 'video') {
          await run.page.getByRole('button', { name: 'Pausar', exact: true }).click();
          assert.equal(await run.page.locator('[data-hero-maquetes] video').evaluate(v => v.paused), true);
          await run.page.getByRole('button', { name: 'Retomar', exact: true }).click();
          await run.page.waitForFunction(() => !document.querySelector('[data-hero-maquetes] video').paused, null, { timeout: 8000 })
            .catch(async error => {
              const state = await run.page.locator('[data-hero-maquetes]').evaluate(figure => {
                const v = figure.querySelector('video');
                return { mode: figure.dataset.mode, paused: v.paused, time: v.currentTime, error: v.error?.message, button: figure.querySelector('button').textContent };
              });
              log.tarefa.push({ width, midia: 'video', pausa: true, retomada: false, state });
              console.warn(error.message, state);
            });
          if (!await run.page.locator('[data-hero-maquetes] video').evaluate(v => v.paused)) log.tarefa.push({ width, midia: 'video', pausa: true, retomada: true });
        }
        await run.close();
      }
    }
    for (const mode of ['gpu', 'cpu', ...(mediaReady ? ['video'] : [])]) {
      const run = await scenario(width, mode === 'gpu' ? 'bench' : mode);
      if (mode !== 'video') {
        await run.page.locator('[data-hero-maquetes]').scrollIntoViewIfNeeded();
        await run.page.waitForFunction(() => !!window.heroMaquetes);
        if (mode === 'cpu') await run.page.getByRole('button', { name: 'Pausar', exact: true }).click();
      }
      else {
        await run.page.locator('[data-hero-maquetes]').scrollIntoViewIfNeeded();
        await run.page.locator('[data-hero-maquetes] video').waitFor({ state: 'visible' });
      }
      log.quadros.push({ width, mode, ...await frames(run.page, mode) });
      await run.close();
    }
  }
} finally {
  await browser.close();
  await writeFile(join(dir, 'desempenho.json'), JSON.stringify(log, null, 2));
}
