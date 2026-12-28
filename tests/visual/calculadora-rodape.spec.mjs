// Rodapé da calculadora no celular: fim da página, nunca fixo (ordem de Marcos, 28/12/2026). Medidas de iPhone com a barra do
// navegador à vista e recolhida. O selo do Simple Analytics continua visível, porque o plano grátis exige.
// Só 127.0.0.1; todo domínio externo bloqueado. Exige o pacote de /orcamento/ compilado com a fonte nova.
import { test, expect } from '@playwright/test';
import { bloquearExterno } from './comum.mjs';

const CELULARES = [[375, 553], [375, 667], [390, 664], [390, 844], [430, 740], [430, 932], [844, 390], [932, 430]];
const medir = (page) => page.evaluate(() => {
  const r = (s) => document.querySelector(s).getBoundingClientRect();
  const fixo = [...document.querySelectorAll('.app-shell *')].filter((e) => getComputedStyle(e).position === 'fixed' && !e.closest('.skip-link') && e.getClientRects().length).map((e) => e.className);
  return { fixo, rodape: r('.site-footer').top + scrollY, fimPergunta: r('main').bottom + scrollY, lateral: document.documentElement.scrollWidth - innerWidth };
});

for (const [width, height] of CELULARES) {
  test(`celular ${width}x${height}: nada fixo embaixo, rodapé depois da pergunta, selo visível no fim`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await bloquearExterno(page);
    await page.goto('/orcamento/?situacao=known');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Qual serviço precisa?');
    const m = await medir(page);
    expect(m.fixo, 'nada fixo na tela').toEqual([]);
    expect(m.rodape, 'o rodapé vem depois da pergunta').toBeGreaterThanOrEqual(m.fimPergunta - 1);
    expect(m.lateral, 'sem rolagem lateral').toBeLessThanOrEqual(1);
    const selo = page.locator('.sa-badge');
    await selo.scrollIntoViewIfNeeded();
    await expect(selo).toBeVisible();
    await expect(selo).toBeInViewport();
  });
}

test('computador: o rodapé continua fixo, com a altura de antes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await bloquearExterno(page);
  await page.goto('/orcamento/?situacao=known');
  const r = await page.locator('.site-footer').evaluate((e) => ({ p: getComputedStyle(e).position, h: e.offsetHeight }));
  expect(r).toEqual({ p: 'fixed', h: 110 });
});
