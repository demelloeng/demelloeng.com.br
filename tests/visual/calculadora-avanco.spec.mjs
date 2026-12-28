// Calculadora que avança sozinha nas perguntas de resposta única (ordem de Marcos, 28/12/2026).
// Toque avança; seta do teclado não; Voltar preserva a resposta; clique duplo não responde duas perguntas.
// Só 127.0.0.1; todo domínio externo bloqueado. Exige o pacote de /orcamento/ já compilado com a fonte nova.
import { test, expect as base } from '@playwright/test';
import { bloquearExterno, errosDeConsole } from './comum.mjs';

// Sem placa de vídeo, o 3D é desenhado pelo processador: numa máquina ocupada a troca de tela passa de 5 s.
const expect = base.configure({ timeout: 20_000 });
const TAMANHOS = [['celular', { width: 390, height: 844 }], ['computador', { width: 1280, height: 800 }]];
const titulo = (page) => page.getByRole('heading', { level: 1 });
const continuar = (page) => page.getByRole('button', { name: 'Continuar', exact: true });
const opcao = (page, name) => page.getByRole('radio', { name, exact: true });
const construir = (page) => page.getByRole('radio', { name: /^Construir, ampliar ou reformar/ });

async function abrir(page, viewport = TAMANHOS[0][1]) {
  await page.setViewportSize(viewport);
  await bloquearExterno(page);
  const erros = errosDeConsole(page);
  await page.goto('/orcamento/');
  await expect(titulo(page)).toHaveText('O que você precisa resolver?');
  return erros;
}

for (const [nome, viewport] of TAMANHOS) {
  test(`toque: um clique por pergunta até o resultado (${nome})`, async ({ page }) => {
    const erros = await abrir(page, viewport);
    await expect(continuar(page)).toHaveCount(0);
    await construir(page).click();
    await opcao(page, 'Construir do zero').click();
    const medida = page.locator('#measure');
    await expect(titulo(page)).toHaveText('Qual será a área aproximada?');
    await expect(medida).toBeFocused();
    await page.keyboard.type('150');
    await page.keyboard.press('Enter');
    await opcao(page, 'Casa / sobrado').click();
    await page.getByRole('combobox', { name: 'UF', exact: true }).selectOption('PR');
    await page.getByRole('combobox', { name: 'Município' }).fill('Curitiba');
    await page.getByRole('option', { name: 'Curitiba', exact: true }).click();
    await opcao(page, 'Só uma ideia / estudo').click();
    await opcao(page, '2').click();
    await opcao(page, 'Alto').click();
    for (const s of ['Arquitetura', 'Estruturas', 'Água e esgoto', 'Projeto Elétrico']) await page.getByRole('checkbox', { name: s, exact: true }).check();
    await continuar(page).click();
    await expect(medida).toBeFocused();
    await page.keyboard.type('80');
    await page.keyboard.press('Enter');
    await opcao(page, 'Ainda sem prazo').click();
    await expect(titulo(page)).toHaveText('Seu projeto, organizado');
    await continuar(page).click();
    await expect(page.locator('.investment')).toHaveText(/R\$\s*5\.892,00/);
    expect(erros).toEqual([]);
  });
}

test('teclado: a seta marca e não avança; Enter confirma', async ({ page }) => {
  await abrir(page, TAMANHOS[1][1]);
  await construir(page).focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(500);
  await expect(titulo(page)).toHaveText('O que você precisa resolver?');
  await expect(continuar(page)).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await expect(construir(page)).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(titulo(page)).toHaveText('O que você vai fazer?');
  await expect(titulo(page)).toBeFocused();
});

test('voltar: a resposta fica marcada, e tocar nela de novo avança', async ({ page }) => {
  await abrir(page);
  await construir(page).click();
  await expect(titulo(page)).toHaveText('O que você vai fazer?');
  await page.goBack();
  await expect(titulo(page)).toHaveText('O que você precisa resolver?');
  await expect(construir(page)).toBeChecked();
  await expect(continuar(page)).toBeVisible();
  await construir(page).click();
  await expect(titulo(page)).toHaveText('O que você vai fazer?');
});

test('clique duplo não responde a pergunta seguinte', async ({ page }) => {
  await abrir(page);
  const c = await construir(page).boundingBox();
  const x = c.x + c.width / 2; const y = c.y + c.height / 2;
  await page.mouse.click(x, y);
  await expect(titulo(page)).toHaveText('O que você vai fazer?');
  await page.mouse.click(x, y);   // o segundo toque chega com a tela nova já aberta
  await page.waitForTimeout(500);
  await expect(titulo(page)).toHaveText('O que você vai fazer?');
});

// Primeira abertura: maior parada da página. Mede, não reprova: rodar também com SITE_ROOT=<base> e comparar os dois números.
test('primeira abertura: maior parada da página (medida)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    window.__paradas = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__paradas.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true });
  });
  await abrir(page);
  await page.waitForTimeout(12_000);
  const p = await page.evaluate(() => window.__paradas);
  const texto = `maior parada ${Math.max(0, ...p)} ms, soma ${p.reduce((a, b) => a + b, 0)} ms, ${p.length} paradas`;
  test.info().annotations.push({ type: 'primeira abertura', description: texto });
  console.log(texto);
});

test('voltar: a tela nova já nasce no histórico (voltar na hora não sai da calculadora)', async ({ page }) => {
  await bloquearExterno(page);
  await page.goto('/orcamento/');
  await expect(titulo(page)).toHaveText('O que você precisa resolver?');
  await page.evaluate(() => {
    const push = history.pushState.bind(history); let empurrou = false;
    history.pushState = (...a) => { empurrou = true; return push(...a); };
    new MutationObserver(() => { if (window.__naHora === undefined && document.querySelector('h1')?.textContent === 'O que você vai fazer?') window.__naHora = empurrou; })
      .observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await construir(page).click();
  await expect(titulo(page)).toHaveText('O que você vai fazer?');
  expect(await page.evaluate(() => window.__naHora)).toBe(true);
});
