// "Ainda não sei" a área: a obra montada pelos ambientes (ordem de Marcos, 28/12/2026).
// Só 127.0.0.1; todo domínio externo bloqueado. Exige o pacote de /orcamento/ já compilado com a fonte nova.
import { test, expect as base } from '@playwright/test';
import { bloquearExterno, errosDeConsole } from './comum.mjs';

// A maquete mobiliada roda sem placa de vídeo no teste: com a máquina cheia, a troca de tela leva alguns segundos.
const expect = base.configure({ timeout: 20_000 });
const IPHONES = [['iPhone SE', { width: 375, height: 553 }], ['iPhone 14', { width: 390, height: 664 }], ['iPhone Pro Max', { width: 430, height: 739 }]];
const titulo = (page) => page.getByRole('heading', { level: 1 });
const continuar = (page) => page.getByRole('button', { name: 'Continuar', exact: true });
const opcao = (page, name) => page.getByRole('radio', { name });
const extra = (page) => (a) => (/ambientes/.test(a.url()) ? page.__amb.push(a.url()) : null);

async function ateOsAmbientes(page, viewport, tipo) {
  await page.setViewportSize(viewport);
  await bloquearExterno(page);
  const erros = errosDeConsole(page);
  page.__amb = []; page.on('request', extra(page));
  await page.goto('/orcamento/');
  await opcao(page, /^Construir, ampliar ou reformar/).click();
  await opcao(page, 'Construir do zero').click();
  await expect(titulo(page)).toHaveText('Qual será a área aproximada?');
  expect(page.__amb, 'plantas e móveis não entram na primeira abertura').toEqual([]);
  await page.getByRole('button', { name: 'Ainda não sei', exact: true }).click();
  await opcao(page, tipo).click();
  return erros;
}

for (const [nome, viewport] of IPHONES) {
  test(`celular (${nome}): maquete e m² sempre à vista, nada cortado, uma decisão por vez`, async ({ page }) => {
    const erros = await ateOsAmbientes(page, viewport, 'Casa / sobrado');
    const inteira = async () => {
      const palco = await page.locator('.mq-v5').boundingBox();
      expect(palco.height).toBeGreaterThanOrEqual(180);
      const m2 = page.locator('.rooms-step b'); await expect(m2).toBeInViewport({ ratio: 1 }); await expect(m2).toHaveText(/^\d+ m²$/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const [aviso, zap, ampliar] = await Promise.all(['.rooms-area', '.dm-fab__link', '.is-rooms .v5-zoom button[aria-label^=Ampliar]'].map((c) => page.locator(c).first().boundingBox()));
      expect(aviso.x + aviso.width, 'o WhatsApp não cobre o aviso').toBeLessThanOrEqual(zap.x);
      expect(zap.x + zap.width, 'nem o Ampliar').toBeLessThanOrEqual(ampliar.x);
      const painel = page.locator('.question-panel');
      expect(await painel.evaluate((e) => e.scrollHeight - e.clientHeight), 'painel sem rolagem interna').toBeLessThanOrEqual(1);
    };
    await expect(titulo(page)).toHaveText('Térrea ou sobrado?'); await inteira();
    await opcao(page, 'Sobrado').click();
    await expect(titulo(page)).toHaveText('Qual o padrão?'); await inteira();
    await opcao(page, /^Alto/).click();
    await expect(titulo(page)).toHaveText('Quantos quartos, banheiros e vagas?'); await inteira();
    const antes = await page.locator('.rooms-step b').textContent();
    await page.getByRole('button', { name: 'Mais: Quarto', exact: true }).click();
    await expect(page.locator('.rooms-step b')).not.toHaveText(antes);
    await continuar(page).click();
    await expect(titulo(page)).toHaveText('O que mais você quer?'); await inteira();
    await page.getByRole('checkbox', { name: 'Área gourmet' }).check();
    await expect(continuar(page)).toBeInViewport({ ratio: 1 });
    await continuar(page).click();
    await expect(titulo(page)).toHaveText('Onde será o projeto?');
    expect(page.__amb.length).toBeGreaterThan(0);
    expect(erros).toEqual([]);
  });
}

test('voltar anda um passo de cada vez e não perde a escolha', async ({ page }) => {
  await ateOsAmbientes(page, IPHONES[1][1], 'Casa / sobrado');
  await opcao(page, 'Sobrado').click();
  await expect(titulo(page)).toHaveText('Qual o padrão?');
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(titulo(page)).toHaveText('Térrea ou sobrado?');
  await expect(opcao(page, 'Sobrado')).toBeChecked();
});

test('sem o arquivo dos ambientes, a conta segue e a maquete fica no volume de sempre', async ({ page }) => {
  await page.route(/ambientes.*\.js/, (r) => r.abort());
  await ateOsAmbientes(page, IPHONES[1][1], 'Casa / sobrado');
  await expect(page.locator('.rooms-step b')).toHaveText(/^\d+ m²$/);
  await expect(page.locator('.mq-v5')).toBeVisible();
});

test('computador: a pergunta inteira numa tela, para os quatro tipos de obra', async ({ page }) => {
  for (const [tipo, h1] of [['Casa / sobrado', 'O que você quer na casa?'], ['Residencial multifamiliar', 'Como é o prédio?'], ['Comercial', 'O que você quer no espaço?'], ['Industrial', 'O que você quer no galpão?']]) {
    const erros = await ateOsAmbientes(page, { width: 1280, height: 800 }, tipo);
    await expect(titulo(page)).toHaveText(h1);
    await continuar(page).click();
    await expect(titulo(page)).toHaveText('Onde será o projeto?');
    expect(erros).toEqual([]);
  }
});
