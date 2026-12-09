// Funil da estimativa: a maquete aparece no primeiro passo da calculadora, gira até a pessoa pausar (WCAG 2.2.2: botão
// Pausar) e não se move com movimento reduzido. Só 127.0.0.1; todo domínio externo bloqueado. WebGL por software é lento:
// rodar com --workers=1.
import { test, expect } from '@playwright/test';
import { bloquearExterno, errosDeConsole } from './comum.mjs';

test.describe.configure({ mode: 'serial' });
const TAMANHOS = [['celular', { width: 390, height: 844 }], ['computador', { width: 1280, height: 800 }]];

for (const [nome, viewport] of TAMANHOS) {
  test(`maquete no primeiro passo (${nome})`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    await bloquearExterno(page);
    const erros = errosDeConsole(page);
    await page.goto('/orcamento/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('O que você precisa resolver?');
    const palco = page.locator('.is-entry .mq-stage.mq-v5');
    await expect(palco).toHaveAttribute('data-3d', 'ready', { timeout: 60_000 });
    await expect(palco).toBeInViewport();
    // nenhum dado inventado junto do modelo
    await expect(page.locator('.v5-facts')).toHaveCount(0);
    // a pergunta e a primeira opção continuam na primeira tela
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    // a apresentação nomeia a etapa em cartaz; apontar uma opção muda a vista (Regularizar mostra a planta)
    await expect(page.locator('.v5-tourtag')).toBeVisible();
    if (nome === 'computador') {
      await page.locator('.entry-grid .choice').nth(1).hover();
      await expect(page.getByRole('button', { name: 'Planta', exact: true })).toHaveAttribute('aria-pressed', 'true');
      await page.getByRole('heading', { level: 1 }).hover();
    }
    // gira até pausar: o botão alterna e continua operável por teclado
    const pausar = page.getByRole('button', { name: 'Pausar giro' });
    await expect(pausar).toBeVisible();
    await pausar.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Girar maquete' })).toBeVisible();
    // avançar mantém o mesmo palco (computador) e a escolha de pausar
    await page.getByRole('radio', { name: /^Construir, ampliar ou reformar/ }).check();
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('O que você vai fazer?');
    if (nome === 'computador') {
      await expect(page.locator('.mq-stage.mq-v5')).toHaveAttribute('data-3d', 'ready');
      await expect(page.getByRole('button', { name: 'Girar maquete' })).toBeVisible();
      // a cobertura sai e volta pelo botão
      await page.getByRole('button', { name: 'Tirar a cobertura' }).click();
      await expect(page.getByRole('button', { name: 'Pôr a cobertura' })).toHaveAttribute('aria-pressed', 'true');
      await page.getByRole('button', { name: 'Pôr a cobertura' }).click();
      await expect(page.getByRole('button', { name: 'Tirar a cobertura' })).toBeVisible();
    }
    expect(erros).toEqual([]);
  });
}

test('movimento reduzido: maquete presente, sem giro e sem botão de pausa', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await bloquearExterno(page);
  await page.goto('/orcamento/');
  await expect(page.locator('.is-entry .mq-stage.mq-v5')).toHaveAttribute('data-3d', 'ready', { timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Pausar giro' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Girar maquete' })).toHaveCount(0);
});
