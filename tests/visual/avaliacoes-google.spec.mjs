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

// Depoimento longo: corte em 6 linhas com "Ler tudo" acessível; o texto segue inteiro no HTML.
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
  // todo "Ler tudo" controla um texto que existe
  for (const outro of await faixa.getByRole('button', { name: 'Ler tudo' }).all()) {
    const alvo = await outro.getAttribute('aria-controls');
    await expect(faixa.locator(`#${alvo}.avaliacao-texto`)).toHaveCount(1);
  }
  const texto = card.locator('.avaliacao-texto');
  const fechado = await texto.evaluate((el) => el.clientHeight);
  expect(await texto.evaluate((el) => el.textContent)).toBe(longo.texto);
  await botao.focus();
  const vizinhos = () => faixa.getByRole('article').evaluateAll((cards) => cards.slice(1, 3).map((c) => c.offsetHeight));
  const alturaVizinhos = await vizinhos();
  await page.keyboard.press('Enter');
  const recolher = card.getByRole('button', { name: 'Recolher' });
  await expect(recolher).toHaveAttribute('aria-expanded', 'true');
  expect(await texto.evaluate((el) => el.clientHeight)).toBeGreaterThan(fechado * 2);
  // abrir um depoimento não estica os cards vizinhos
  expect(await vizinhos()).toEqual(alturaVizinhos);
  await page.keyboard.press('Enter');
  await expect(card.getByRole('button', { name: 'Ler tudo' })).toHaveAttribute('aria-expanded', 'false');
  if (process.env.CAPTURA_DIR) {
    await page.locator('#avaliacoes-google').screenshot({ path: `${process.env.CAPTURA_DIR}/avaliacoes-ler-tudo-1440.png` });
  }
});

// Sem salto ao carregar: controles e "Ler tudo" já estão no HTML com o espaço reservado,
// então a faixa fica no mesmo lugar com o script de avaliações bloqueado ou ligado.
test('a faixa de depoimentos não pula quando o script liga', async ({ page }) => {
  const medir = async (bloquearScript) => {
    await bloquearExterno(page);
    if (bloquearScript) await page.route('**/assets/js/avaliacoes-google.mjs', (rota) => rota.abort());
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/index.html');
    if (!bloquearScript) await expect(page.locator('.avaliacoes-controles[data-pronto]')).toHaveCount(1);
    const medida = await page.locator('#avaliacoes-google').evaluate((bloco) => {
      const faixa = bloco.querySelector('#avaliacoes-google-cartoes').getBoundingClientRect();
      const topo = bloco.getBoundingClientRect().top;
      return { faixa: Math.round(faixa.top - topo), altura: Math.round(bloco.getBoundingClientRect().height) };
    });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    return medida;
  };
  const semScript = await medir(true);
  const comScript = await medir(false);
  expect(comScript).toEqual(semScript);
  // a barra de rolagem horizontal não aparece; a navegação é por Anterior/Próximo, teclado e toque
  expect(await page.locator('#avaliacoes-google-cartoes').evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe('none');
});

// Foto de quem avaliou: vem do Worker (rota /foto/<nome>); sem foto ou com foto quebrada, ficam as iniciais.
test('foto do avaliador com iniciais de reserva', async ({ page }) => {
  const WORKER = 'https://demello-avaliacoes-perfil.ma-demello.workers.dev';
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const vivo = {
    ...avaliacoesPerfil,
    avaliacoes: avaliacoesPerfil.avaliacoes.map((a, i) => (i < 2 ? { ...a, autorFoto: `${WORKER}/foto/pessoa-${i}` } : a)),
  };
  await page.route('**/*', (rota) => {
    const url = new URL(rota.request().url());
    if (url.hostname === '127.0.0.1') return rota.continue();
    if (url.href === `${WORKER}/`) return rota.fulfill({ json: vivo, headers: { 'access-control-allow-origin': '*' } });
    if (url.pathname === '/foto/pessoa-0') return rota.fulfill({ body: PNG, contentType: 'image/png' });
    if (url.pathname === '/foto/pessoa-1') return rota.fulfill({ status: 404, body: '' });
    return rota.abort('blockedbyclient');
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/index.html');
  const cards = page.locator('#avaliacoes-google-cartoes').getByRole('article');
  await expect(cards).toHaveCount(CARDS);
  const avatar = (i) => cards.nth(i).locator('.avaliacao-avatar');
  await page.locator('#avaliacoes-google').scrollIntoViewIfNeeded(); // fotos com loading="lazy"
  await expect(avatar(0).locator('img')).toHaveAttribute('alt', '');
  await expect.poll(() => avatar(0).locator('img').evaluate((img) => img.complete && img.naturalWidth)).toBe(1);
  // foto quebrada: nenhuma área de imagem desenhada, as iniciais continuam no círculo
  await expect.poll(() => avatar(1).locator('img').evaluate((img) => img.complete && img.naturalWidth)).toBe(0);
  await expect(avatar(1)).toContainText(/^\s*[A-ZÀ-Ú]{1,2}\s*$/u);
  // sem foto: só as iniciais, sem <img>
  await expect(avatar(2).locator('img')).toHaveCount(0);
  await expect(avatar(2)).toContainText(/^\s*[A-ZÀ-Ú]{1,2}\s*$/u);
  for (const i of [0, 1, 2]) {
    expect(await avatar(i).evaluate((el) => [el.offsetWidth, el.offsetHeight])).toEqual([40, 40]);
  }
});
