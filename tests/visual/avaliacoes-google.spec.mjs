import { expect, test } from '@playwright/test';
import { bloquearExterno } from './comum.mjs';

for (const largura of [390, 1440]) {
  test(`avaliações editoriais, teclado e movimento reduzido a ${largura}px`, async ({ page }) => {
    const consultasPlaces = [];
    page.on('request', (request) => {
      if (new URL(request.url()).hostname === 'demello-avaliacoes-google.ma-demello.workers.dev') {
        consultasPlaces.push(request.url());
      }
    });
    await bloquearExterno(page);
    await page.setViewportSize({ width: largura, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/index.html');
    const bloco = page.getByRole('region', { name: 'Avaliações no Google' });
    const faixa = bloco.locator('#avaliacoes-google-cartoes');
    await expect(faixa.getByRole('article')).toHaveCount(6);
    await expect(bloco.getByRole('button', { name: 'Pausar rotação' })).toBeHidden();

    const proximo = bloco.getByRole('button', { name: 'Próximo' });
    await proximo.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => faixa.evaluate((elemento) => elemento.scrollLeft)).toBeGreaterThan(0);
    await expect(proximo).toBeFocused();
    await bloco.getByRole('button', { name: 'Anterior' }).click();
    await expect.poll(() => faixa.evaluate((elemento) => elemento.scrollLeft)).toBe(0);

    await expect(bloco.getByRole('link', { name: 'Ver todas as avaliações no Google' }))
      .toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps\/place\//);
    expect(consultasPlaces).toEqual([]);
  });
}

// Sem JavaScript (crawler, agente de IA, leitor em texto puro): o bloco estático do HTML aparece inteiro.
test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const largura of [390, 1440]) {
    test(`avaliações legíveis sem JavaScript a ${largura}px`, async ({ page }) => {
      await bloquearExterno(page);
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto('/index.html');
      const bloco = page.getByRole('region', { name: 'Avaliações no Google' });
      const faixa = bloco.locator('#avaliacoes-google-cartoes');
      await expect(faixa).toBeVisible();
      await expect(faixa.getByRole('article')).toHaveCount(6);
      await expect(bloco.getByText('5,0 de 5')).toBeVisible();
      await expect(bloco.getByText('10 avaliações no Google')).toBeVisible();
      await expect(faixa.getByRole('article').first()).toContainText('André Casarin');
      await expect(bloco.getByRole('group', { name: 'Navegação dos depoimentos' })).toBeHidden();
      await expect(bloco.getByRole('link', { name: 'Ver todas as avaliações no Google' }))
        .toHaveAttribute('href', 'https://www.google.com/maps/place/?q=place_id:ChIJcxQHw0vl3JQRnwC8YeftM30');
      // a faixa rola na horizontal sem quebrar a página
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if (process.env.CAPTURA_DIR) {
        await bloco.screenshot({ path: `${process.env.CAPTURA_DIR}/avaliacoes-sem-js-${largura}.png` });
      }
    });
  }
});
