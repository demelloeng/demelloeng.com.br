// Maquetes V03 sem WebGL: a caixa vira capa com aviso, sem botão que não responde.
import { test, expect } from '@playwright/test';
import { bloquearExterno } from './comum.mjs';

const V03 = ['servicos/projeto-estrutural/index.html', 'servicos/projeto-hidrossanitario/index.html', 'servicos/projeto-prevencao-incendio/index.html', 'servicos/projeto-terraplanagem/index.html', 'servicos/projeto-arquitetura/index.html'];

test.describe('sem WebGL', () => {
  for (const pagina of V03) {
    test(`sem 3D: ${pagina}`, async ({ page }) => {
      await bloquearExterno(page);
      // navegador sem WebGL, de forma determinística: getContext devolve null para webgl e webgl2
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (tipo, ...r) { return /webgl/i.test(tipo) ? null : original.call(this, tipo, ...r); };
      });
      await page.goto(`/${pagina}`);
      const caixa = page.locator('#caixa');
      await caixa.scrollIntoViewIfNeeded();
      await expect(caixa).toHaveClass(/sem-3d/, { timeout: 30_000 });
      for (const a of ['role', 'tabindex', 'aria-label']) {
        expect(await caixa.getAttribute(a), `${a} deve sair sem 3D`).toBeNull();
      }
      await expect(page.locator('#carregando')).toContainText('não abre a maquete 3D');
    });
  }
});

// Hero da Home: a cena da Chácara Primavera toca uma vez; a legenda é fixa e o pôster segue como a imagem acessível.
test('hero da Home: a montagem toca e o pôster continua acessível', async ({ page }) => {
  await bloquearExterno(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/index.html');
  const figura = page.locator('[data-hero-chacara]');
  await expect(figura).toHaveAttribute('data-mode', 'video', { timeout: 30_000 });
  await expect(figura.locator('video')).toBeVisible({ timeout: 30_000 });
  await expect(figura.locator('.hero-maquetes-title')).toHaveText('Chácara Primavera');
  await expect(figura.getByRole('img', { name: /Chácara Primavera/ })).toHaveCount(1);
  await expect(figura.getByRole('button')).toBeVisible();
  await expect(figura.getByRole('link', { name: 'Gerar a maquete da minha obra' })).toBeVisible();
});

// Quem pede menos movimento vê só o pôster, e o vídeo nem é baixado.
test('hero da Home com menos movimento: só o pôster', async ({ page }) => {
  await bloquearExterno(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  const midias = [];
  page.on('request', (r) => { if (/hero-chacara\.(webm|mp4)/.test(r.url())) midias.push(r.url()); });
  await page.goto('/index.html');
  const figura = page.locator('[data-hero-chacara]');
  await expect(figura.getByRole('button', { name: 'Mostrar montagem' })).toBeVisible({ timeout: 30_000 });
  await expect(figura).toHaveAttribute('data-mode', 'poster');
  await expect(figura.locator('video')).toBeHidden();
  expect(midias).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
