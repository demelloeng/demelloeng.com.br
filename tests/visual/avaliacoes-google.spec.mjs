import { expect, test } from '@playwright/test';
import { bloquearExterno } from './comum.mjs';
import { avaliacoesPerfil } from '../../assets/js/avaliacoes-google-perfil.mjs';

// Externos bloqueados: o Worker ao vivo não responde e o carrossel usa a foto estática.
const CARDS = avaliacoesPerfil.avaliacoes.length;
const NOTA = `${avaliacoesPerfil.nota.toFixed(1).replace('.', ',')} de 5`;
const TOTAL = `${avaliacoesPerfil.total} avaliações no Google`;

for (const largura of [390, 1440]) {
  test(`avaliações (foto do Perfil), teclado e movimento reduzido a ${largura}px`, async ({ page }) => {
    const consultasPlaces = [];
    const consultasPerfil = [];
    page.on('request', (request) => {
      const host = new URL(request.url()).hostname;
      if (host === 'demello-avaliacoes-google.ma-demello.workers.dev') consultasPlaces.push(request.url());
      if (host === 'demello-avaliacoes-perfil.ma-demello.workers.dev') consultasPerfil.push(request.url());
    });
    await bloquearExterno(page);
    await page.setViewportSize({ width: largura, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/index.html');
    const bloco = page.getByRole('region', { name: 'Avaliações no Google' });
    const faixa = bloco.locator('#avaliacoes-google-cartoes');
    await expect(faixa.getByRole('article')).toHaveCount(CARDS);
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
    expect(consultasPerfil.length).toBe(1);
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
      await expect(faixa.getByRole('article')).toHaveCount(CARDS);
      await expect(bloco.getByText(NOTA)).toBeVisible();
      await expect(bloco.getByText(TOTAL)).toBeVisible();
      await expect(faixa.getByRole('article').first()).toContainText(avaliacoesPerfil.avaliacoes[0].autor);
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

// Depoimento longo: corte em 8 linhas com "Ler tudo" acessível; o texto segue inteiro no HTML.
test('depoimento longo abre e fecha pelo teclado', async ({ page }) => {
  await bloquearExterno(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/index.html');
  const faixa = page.locator('#avaliacoes-google-cartoes');
  const longo = avaliacoesPerfil.avaliacoes.reduce((a, b) => (b.texto.length > a.texto.length ? b : a));
  const card = faixa.getByRole('article').filter({ hasText: longo.autor });
  const botao = card.getByRole('button', { name: 'Ler tudo' });
  await expect(botao).toHaveAttribute('aria-expanded', 'false');
  await expect(faixa.getByRole('button', { name: 'Ler tudo' })).toHaveCount(1);
  const texto = card.locator('.avaliacao-texto');
  const fechado = await texto.evaluate((el) => el.clientHeight);
  expect(await texto.evaluate((el) => el.textContent)).toBe(longo.texto);
  await botao.focus();
  await page.keyboard.press('Enter');
  const recolher = card.getByRole('button', { name: 'Recolher' });
  await expect(recolher).toHaveAttribute('aria-expanded', 'true');
  expect(await texto.evaluate((el) => el.clientHeight)).toBeGreaterThan(fechado * 2);
  await page.keyboard.press('Enter');
  await expect(card.getByRole('button', { name: 'Ler tudo' })).toHaveAttribute('aria-expanded', 'false');
  if (process.env.CAPTURA_DIR) {
    await page.locator('#avaliacoes-google').screenshot({ path: `${process.env.CAPTURA_DIR}/avaliacoes-ler-tudo-1440.png` });
  }
});
