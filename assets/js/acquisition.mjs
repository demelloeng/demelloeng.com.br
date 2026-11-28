const FIELDS = ['source', 'medium', 'campaign', 'content'];
const UTM_VALUE = /^[a-z0-9-]{1,40}$/;

const UTM_SOURCE_ALIASES = new Map([
  ['chatgpt.com', 'chatgpt'],
  ['perplexity.ai', 'perplexity'],
  ['copilot.microsoft.com', 'copilot'],
  ['gemini.google.com', 'gemini'],
  ['claude.ai', 'claude'],
]);

export const AI_SOURCES = Object.freeze([...UTM_SOURCE_ALIASES.values()]);

export function aiSourceOf(hostname) {
  return hostname === 'chat.openai.com' ? 'chatgpt' : UTM_SOURCE_ALIASES.get(hostname);
}

export function isEstimateLink(target, origin) {
  return origin !== 'null' && target.origin === origin &&
    ['http:', 'https:'].includes(target.protocol) &&
    ['/orcamento/', '/orcamento', '/orcamento/index.html'].includes(target.pathname);
}

// Só o inequívoco: minúsculas, sem acento e "_" vira "-". Espaço, quebra de linha e símbolo seguem
// inválidos ("+" na URL é espaço: "chatgpt+com" não pode virar a origem "chatgpt-com").
export function normalizeUtm(raw) {
  return raw.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/_/g, '-');
}

// Páginas do próprio site (não arquivos): a UTM acompanha a navegação até a estimativa.
export function isSitePageLink(target, origin) {
  return origin !== 'null' && target.origin === origin && ['http:', 'https:'].includes(target.protocol) &&
    !target.pathname.startsWith('/assets/') && /(\/|\.html)$/.test(target.pathname);
}

export function readAcquisition(search) {
  const query = new URLSearchParams(search);
  const acquisition = {};
  for (const field of FIELDS) {
    const raw = query.get(`utm_${field}`);
    if (raw === null) continue;
    // Origem de IA só vale escrita exatamente (conjunto fechado). As demais, digitadas por gente
    // no Maps ou no Instagram, são normalizadas: "Instagram" e "Três_Demandas" não se perdem caladas.
    if (field === 'source' && UTM_SOURCE_ALIASES.has(raw)) { acquisition[field] = raw; continue; }
    const value = normalizeUtm(raw);
    if (UTM_VALUE.test(value)) acquisition[field] = value;
  }
  return Object.keys(acquisition).length ? acquisition : undefined;
}

export function withAcquisition(payload, acquisition) {
  if (!acquisition) return payload;
  const source = UTM_SOURCE_ALIASES.get(acquisition.source);
  return { ...payload, acquisition: source ? { ...acquisition, source } : acquisition };
}

export function forwardAcquisition(doc) {
  const page = new URL(doc.URL);
  const acquisition = readAcquisition(page.search);
  if (!acquisition || page.origin === 'null') return;

  for (const link of doc.querySelectorAll('a[href]')) {
    let target;
    try { target = new URL(link.href); } catch { continue; }  // URL.canParse falta no iOS 16
    const estimate = isEstimateLink(target, page.origin);
    // Âncora da própria página não ganha UTM: a query nova recarregaria a página.
    if (!estimate && (!isSitePageLink(target, page.origin) || target.pathname === page.pathname)) continue;

    for (const [field, value] of Object.entries(acquisition)) {
      target.searchParams.set(`utm_${field}`, value);
    }
    link.href = target.href;
  }
}
