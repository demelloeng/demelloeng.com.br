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

// Maquetes do topo da Home em modo vídeo (sem WebGL, celular, avaliador headless):
// a legenda acompanha a maquete que está na tela e o poster do sobrado não fica exposto.
test('maquetes do topo em vídeo: legenda acompanha a imagem', async ({ page }) => {
  await bloquearExterno(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/index.html?hero-maquetes=video');
  const figura = page.locator('[data-hero-maquetes]');
  const legenda = figura.locator('.hero-maquetes-title');
  const video = figura.locator('video');
  await expect(figura).toHaveAttribute('data-mode', 'video', { timeout: 30_000 });
  await expect(video).toBeVisible({ timeout: 30_000 });
  await expect(figura.getByRole('img', { name: /Sobrado/ })).toHaveCount(0);
  // o vídeo começa no fim do ciclo do sobrado; o prédio entra a 0,46 s (o servidor local não aceita salto)
  await video.evaluate((v) => new Promise((ok) => {
    const ver = () => (v.currentTime > 0.9 ? ok() : requestAnimationFrame(ver));
    ver();
  }));
  await expect(legenda).toHaveText('Prédio · 8 pavimentos');
  await expect(figura.getByRole('img', { name: 'Maquetes de prédio e sobrado em montagem.' })).toHaveCount(1);
});
