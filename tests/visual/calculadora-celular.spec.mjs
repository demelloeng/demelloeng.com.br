// Calculadora no celular (ordem de Marcos, 28/12/2026): a maquete acompanha todas as perguntas, sem toque para abrir.
// Só 127.0.0.1; todo domínio externo bloqueado. Exige o pacote de /orcamento/ já compilado com a fonte nova.
import { test, expect as base } from '@playwright/test';
import { bloquearExterno, errosDeConsole } from './comum.mjs';

// Sem placa de vídeo, o 3D é desenhado pelo processador: a troca de tela pode passar de 5 s numa máquina ocupada.
const expect = base.configure({ timeout: 20_000 });
const titulo = (page) => page.getByRole('heading', { level: 1 });
const opcao = (page, name) => page.getByRole('radio', { name, exact: true });

// Maquete inteira dentro da tela, nada passando da largura e a primeira resposta à vista sem rolar.
async function conferir(page) {
  await expect(page.locator('.mq-stage')).toBeVisible();
  const m = await page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const continuar = document.querySelector('.question-panel > .actions:has(> .primary-button)')?.getBoundingClientRect().top ?? Infinity;
    return { palco: r('.mq-stage').toJSON(), resposta: r('.question-panel :is(.choice, #measure)').toJSON(), limite: Math.min(innerHeight, continuar), largura: document.documentElement.scrollWidth, tela: screen.width };
  });
  expect(m.palco.top).toBeGreaterThanOrEqual(0);
  expect(m.palco.height).toBeGreaterThanOrEqual(90);
  expect(m.largura).toBeLessThanOrEqual(m.tela);
  expect(m.resposta.bottom).toBeLessThanOrEqual(m.limite);   // a resposta cabe na tela e o Continuar não a cobre
}

for (const [width, height] of [[360, 640], [375, 664], [390, 750], [412, 780]]) {
  test(`maquete à vista e resposta sem rolar (${width}x${height})`, async ({ browser }) => {
    test.setTimeout(90_000);
    const contexto = await browser.newContext({ viewport: { width, height }, screen: { width, height }, isMobile: true, hasTouch: true });
    const page = await contexto.newPage();
    await bloquearExterno(page);
    const erros = errosDeConsole(page);
    await page.goto('/orcamento/');
    await expect(titulo(page)).toHaveText('O que você precisa resolver?');
    await conferir(page);
    await page.getByRole('radio', { name: /^Construir, ampliar ou reformar/ }).tap();
    await expect(titulo(page)).toHaveText('O que você vai fazer?');
    await conferir(page);
    await opcao(page, 'Construir do zero').tap();
    await expect(titulo(page)).toHaveText('Qual será a área aproximada?');
    await conferir(page);
    await page.locator('#measure').fill('150');
    await page.getByRole('button', { name: 'Continuar', exact: true }).tap();
    await expect(titulo(page)).toHaveText('Que tipo de empreendimento é?');
    await conferir(page);
    // pergunta de texto mais longo: o campo tem de caber acima do Continuar
    await opcao(page, 'Casa / sobrado').tap();
    await page.getByRole('combobox', { name: 'UF', exact: true }).selectOption('PR');
    await page.getByRole('combobox', { name: 'Município' }).fill('Curitiba');
    await page.getByRole('option', { name: 'Curitiba', exact: true }).tap();
    await opcao(page, 'Só uma ideia / estudo').tap();
    await opcao(page, '2').tap();
    await opcao(page, 'Alto').tap();
    await page.getByRole('checkbox', { name: 'Estruturas', exact: true }).check();
    await page.getByRole('button', { name: 'Continuar', exact: true }).tap();
    await expect(titulo(page)).toHaveText(/área aproximada de projeção/);
    await conferir(page);
    expect(erros).toEqual([]);
    await contexto.close();
  });
}

test('"Como funciona" abre a explicação e não apaga a página', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await bloquearExterno(page);
  const erros = errosDeConsole(page);
  await page.goto('/orcamento/');
  await page.getByRole('button', { name: 'Como funciona', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.question-panel')).toBeAttached();
  expect(erros).toEqual([]);
});

test('celular deitado: maquete e Continuar rolam com a página e deixam a pergunta livre', async ({ browser }) => {
  const contexto = await browser.newContext({ viewport: { width: 812, height: 375 }, screen: { width: 812, height: 375 }, isMobile: true, hasTouch: true });
  const page = await contexto.newPage();
  await bloquearExterno(page);
  await page.goto('/orcamento/');
  await page.getByRole('radio', { name: /^Construir, ampliar ou reformar/ }).tap();
  await expect(titulo(page)).toHaveText('O que você vai fazer?');
  await expect(page.locator('.mq-stage')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect.poll(() => page.locator('.case-panel').evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
  await contexto.close();
});

test('rodapé: no celular fica no fim da página, com o selo à vista; no computador segue fixo', async ({ page }) => {
  await bloquearExterno(page);
  const estilo = (s) => page.locator(s).evaluate((e) => getComputedStyle(e).position);
  await page.setViewportSize({ width: 390, height: 750 });
  await page.goto('/orcamento/');
  await expect(titulo(page)).toHaveText('O que você precisa resolver?');
  expect([await estilo('.site-footer'), await estilo('.demo-bar')]).toEqual(['static', 'static']);
  expect(await page.locator('.site-footer').evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThan(750);
  const selo = page.locator('.site-footer .sa-badge');
  await selo.scrollIntoViewIfNeeded();
  await expect(selo).toBeInViewport();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(() => estilo('.site-footer')).toBe('fixed');
});
