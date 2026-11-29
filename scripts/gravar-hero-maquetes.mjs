// CraftBot (E:/craftbot), tools/capture_knoll.mjs @ 2d52c09, MIT technique.
// Adapted: local DEMELLO hero, fixed frame clock, two encodes and matching poster.
import './build-hero-maquetes.mjs';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../tests/visual/node_modules/playwright/index.mjs';
import { DURACAO, INICIO_VIDEO } from '../assets/js/hero-maquetes-modelos.mjs';

const destination = resolve(process.argv[3] ?? fileURLToPath(new URL('../assets/images/', import.meta.url)));
const url = new URL(process.argv[2] ?? 'http://127.0.0.1:8791/');
if (url.hostname !== '127.0.0.1') throw new Error('A gravação usa apenas a prévia em 127.0.0.1.');
url.searchParams.set('hero-maquetes', 'capture');
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const fps = 20;
const frames = await mkdtemp(join(tmpdir(), 'hero-maquetes-'));
const movie = process.argv[4] ? resolve(process.argv[4]) : null;
function encode(args) {
  const result = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (result.status !== 0) throw result.error ?? new Error('ffmpeg: ' + result.status);
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  await mkdir(destination, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1660, height: 1000 }, deviceScaleFactor: 1 });
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.addInitScript(() => { performance.now = () => window.heroClock ?? 0; });
  await page.goto(url.href);
  const stage = page.locator('.hero-maquetes-stage');
  await page.waitForFunction(() => !!window.heroMaquetes);
  await page.evaluate(() => document.fonts.ready);
  await stage.evaluate(el => { el.style.width = '720px'; el.style.height = '494px'; });
  await page.locator('[data-hero-maquetes] button').evaluate(el => { el.hidden = true; });
  await stage.scrollIntoViewIfNeeded();
  const errors = [];
  page.on('console', message => {
    if (message.type() === 'error' && /shader|WebGL/i.test(message.text())) errors.push(message.text());
  });
  const shot = async (t, path) => {
    const png = await stage.evaluate((host, time) => {
      window.heroClock = time * 1000;
      window.heroMaquetes.seek(time);
      const source = host.querySelector('canvas');
      const output = document.createElement('canvas');
      output.width = 720;
      output.height = 494;
      const ctx = output.getContext('2d');
      const bg = ctx.createRadialGradient(360, 286, 0, 360, 286, 440);
      bg.addColorStop(0, '#2d4255');
      bg.addColorStop(0.76, '#151d27');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 720, 494);
      ctx.globalAlpha = Number(source.style.opacity);
      ctx.drawImage(source, 0, 0, 720, 494);
      ctx.globalAlpha = 1;
      const { x, y } = host.getBoundingClientRect();
      for (const label of host.querySelectorAll('.hero-maquetes-bands:not([hidden]) span')) {
        const rect = label.getBoundingClientRect();
        const style = getComputedStyle(label);
        ctx.beginPath();
        ctx.roundRect(rect.x - x, rect.y - y, rect.width, rect.height, 8);
        ctx.fillStyle = style.backgroundColor;
        ctx.fill();
        ctx.strokeStyle = style.borderTopColor;
        ctx.stroke();
        ctx.fillStyle = style.color;
        ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label.textContent, rect.x - x + rect.width / 2, rect.y - y + rect.height / 2);
      }
      return output.toDataURL().split(',')[1];
    }, t);
    await writeFile(path, Buffer.from(png, 'base64'));
    if (errors.length) throw new Error(errors.join('\n'));
  };
  for (let i = 0; i < DURACAO * fps; i += 1) {
    const t = (INICIO_VIDEO + i / fps) % DURACAO;
    await shot(t, join(frames, String(i).padStart(4, '0') + '.png'));
  }
  const input = ['-framerate', String(fps), '-i', join(frames, '%04d.png'), '-an'];
  encode(['-i', join(frames, '0000.png'), '-vf', 'scale=1513:1039:flags=lanczos', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '83', join(destination, 'hero-maquetes.webp')]);
  const sizes = {};
  for (const [ext, codec] of [
    ['webm', ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-row-mt', '1']],
    ['mp4', ['-c:v', 'libx264', '-crf', '25', '-preset', 'slow', '-movflags', '+faststart']],
  ]) {
    const output = join(destination, 'hero-maquetes.' + ext);
    encode([...input, ...codec, '-pix_fmt', 'yuv420p', output]);
    sizes[ext] = (await stat(output)).size;
    if (sizes[ext] > 1500000) {
      const cappedCodec = ext === 'webm' ? ['-c:v', 'libvpx-vp9', '-row-mt', '1'] : ['-c:v', 'libx264', '-preset', 'slow', '-movflags', '+faststart'];
      encode([...input, ...cappedCodec, '-b:v', '380k', '-maxrate', '420k', '-bufsize', '500k', '-pix_fmt', 'yuv420p', output]);
      sizes[ext] = (await stat(output)).size;
    }
    if (sizes[ext] > 1500000) throw new Error(output + ' excedeu 1,5 MB.');
  }
  if (movie) encode([...input, '-c:v', 'libx264', '-crf', '19', '-pix_fmt', 'yuv420p', movie]);
  console.log(JSON.stringify(sizes));
} finally {
  await browser.close();
  await rm(frames, { recursive: true, force: true });
}
