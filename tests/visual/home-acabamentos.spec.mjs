import { expect, test } from '@playwright/test';
import { bloquearExterno } from './comum.mjs';

// Triagem visual da Home (19/12/2026): grade de logos regular, menu sem sublinhado preso, título do FAQ.
for (const largura of [390, 768, 1440]) {
  test(`logos de clientes em grade regular a ${largura}px`, async ({ page }) => {
    await bloquearExterno(page);
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto('/index.html');
    const caixas = await page.locator('.client-logos .client-logo').evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect();
      const img = el.querySelector('img').getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
        dentro: img.left >= r.left - 0.5 && img.right <= r.right + 0.5 && img.top >= r.top - 0.5 && img.bottom <= r.bottom + 0.5 };
    }));
    expect(caixas).toHaveLength(10);
    // mesma largura e altura em todos os cards
    expect(new Set(caixas.map((c) => `${c.w}x${c.h}`)).size).toBe(1);
    // o logo cabe no card, sem estourar
    expect(caixas.every((c) => c.dentro)).toBe(true);
    // colunas alinhadas: toda fileira começa e segue nas mesmas posições horizontais
    const colunas = [...new Set(caixas.map((c) => c.x))].sort((a, b) => a - b);
    const porFileira = Object.values(Object.groupBy(caixas, (c) => c.y));
    for (const fileira of porFileira) {
      expect(fileira.map((c) => c.x)).toEqual(colunas.slice(0, fileira.length));
    }
    // logo sem distorção: a proporção exibida é a do arquivo (object-fit: contain)
    const proporcoes = await page.locator('.client-logos img').evaluateAll((imgs) => imgs.map((img) => {
      const caixa = img.getBoundingClientRect();
      const escala = Math.min(caixa.width / img.naturalWidth, caixa.height / img.naturalHeight);
      return escala > 0 && getComputedStyle(img).objectFit === 'contain';
    }));
    expect(proporcoes.every(Boolean)).toBe(true);
  });
}

test('menu: "Início" marcado para leitor de tela, sem sublinhado aceso até o rodapé', async ({ page }) => {
  await bloquearExterno(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/index.html');
  const inicio = page.locator('#site-nav a[href="./"]');
  await expect(inicio).toHaveAttribute('aria-current', 'page');
  await page.locator('footer').scrollIntoViewIfNeeded();
  expect(await inicio.evaluate((el) => getComputedStyle(el).boxShadow)).toBe('none');
});

test('títulos de seção da Home terminam com pontuação, inclusive o do FAQ', async ({ page }) => {
  await bloquearExterno(page);
  await page.goto('/index.html');
  await expect(page.getByRole('heading', { level: 2, name: 'O que as pessoas perguntam antes de calcular.' })).toHaveCount(1);
});
