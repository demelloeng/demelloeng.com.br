// "Ainda não sei a área": a pessoa diz os ambientes e a área sai da soma deles, mais paredes e circulação.
// PURO: sem DOM e sem Three. Não calcula preço. Serve aos quatro tipos de obra da calculadora e a três perguntas:
// a obra inteira, o que vai ser acrescentado (ampliação) e o que vai ser reformado.
// A conta da casa é a mesma do estimador que o site já tem (ARQ_EST_V1):
//   central = soma x (1 + acréscimo + 0,03 por pavimento acima do primeiro) x fator do padrão
//   faixa = central x 0,92 a central x 1,08, arredondada a 5 m²; referência = ponto médio
// Cada medida diz de onde veio (campo `fonte`): 'casa' (tabela em uso da DEMELLO), 'site' (ARQ_EST_V1), 'norma' ou
// 'sugestao'. Sugestão é medida de desenho SEM fonte, à espera da revisão do responsável técnico: não é norma nem dado.

export const PASSO = 5;
const ANDAR_EXTRA = 0.03;                                                   // ARQ_EST_V1, circulacaoPorPavimentoExtra
const FAIXA = [0.92, 1.08];                                                 // ARQ_EST_V1, faixa
// Padrão da pergunta "Qual o padrão?" → fator do estimador (compacto, confortável, amplo). A maquete já usa a mesma
// equivalência (HIGH_STANDARD, MID_STANDARD e LOW_STANDARD, em maquete5_building.mjs).
export const PADROES = ['Econômico', 'Médio', 'Alto'];
export const FATOR = { Econômico: 0.9, Médio: 1, Alto: 1.15 };
const fatorDe = (padrao) => FATOR[padrao] ?? 1;

// ---- tabela da casa ----
// Tabela de ambientes do Portal da DEMELLO, ponto de partida da conta, com 20% de paredes e circulação. Trocar uma medida aqui muda a tela, a conta e a maquete.
export const CASA = {
  acrescimo: 0.20,
  m2: { quarto: 10, suite: 14, banheiro: 4, sala: 18, cozinha: 10, lavanderia: 5, gourmet: 15, garagem: 15, escritorio: 9, lavabo: 2.5, closet: 4, deposito: 4 },
};

// ---- ambientes de cada tipo de obra ----
// `min`: já vem e não sai · `ini`: como a tela abre · `andar`: 0 térreo, 1 em cima (só casa)
export const COMODOS = [
  { id: 'quarto', um: 'Quarto', varios: 'Quartos', min: 0, max: 5, ini: 1, andar: 1 },
  { id: 'suite', um: 'Suíte', varios: 'Suítes', min: 0, max: 3, ini: 0, andar: 1 },
  { id: 'banheiro', um: 'Banheiro', varios: 'Banheiros', min: 0, max: 4, ini: 1, andar: 1 },
  { id: 'sala', um: 'Sala', varios: 'Salas', min: 1, max: 1, ini: 1, andar: 0 },
  { id: 'cozinha', um: 'Cozinha', varios: 'Cozinhas', min: 1, max: 1, ini: 1, andar: 0 },
  { id: 'lavanderia', um: 'Lavanderia', varios: 'Lavanderias', min: 0, max: 1, ini: 1, andar: 0 },
  { id: 'gourmet', um: 'Área gourmet', varios: 'Áreas gourmet', min: 0, max: 1, ini: 0, andar: 0 },
  { id: 'garagem', um: 'Vaga coberta', varios: 'Vagas cobertas', min: 0, max: 3, ini: 0, andar: 0 },
  { id: 'escritorio', um: 'Escritório', varios: 'Escritórios', min: 0, max: 1, ini: 0, andar: 0 },
  { id: 'lavabo', um: 'Lavabo', varios: 'Lavabos', min: 0, max: 1, ini: 0, andar: 0 },
  { id: 'closet', um: 'Closet', varios: 'Closets', min: 0, max: 1, ini: 0, andar: 1 },
  { id: 'deposito', um: 'Despensa', varios: 'Despensas', min: 0, max: 1, ini: 0, andar: 0 },
].map((c) => ({ ...c, m2: CASA.m2[c.id], fonte: 'casa' }));

const item = (id, um, varios, m2, fonte, max, ini = 0, extra = {}) => ({ id, um, varios, m2, fonte, min: 0, max, ini, ...extra });
const BANHO = CASA.m2.banheiro;
export const PROGRAMAS = {
  casa: {
    nome: 'casa', artigo: 'Sua casa precisa', itens: COMODOS, vezes: ['quarto', 'suite', 'banheiro', 'garagem'], um: ['gourmet', 'lavanderia', 'lavabo', 'escritorio', 'closet', 'deposito'],
    pavimentos: [['1', 'Térrea'], ['2', 'Sobrado']], palavra: 'cômodos',
  },
  predio: {
    // Apartamento: soma da tabela da casa (sala, cozinha, lavanderia, quartos e banheiros). Escada e hall por andar, entrada e academia: sugestão.
    nome: 'prédio', artigo: 'Seu prédio precisa', palavra: 'ambientes',
    itens: [
      item('apto', 'Apartamento por andar', 'Apartamentos por andar', 0, 'casa', 4, 2, { min: 2, passo: 2, curto: 'Aptos por andar' }),
      item('quarto', 'Quarto por apartamento', 'Quartos por apartamento', CASA.m2.quarto, 'casa', 3, 2, { min: 1, curto: 'Quartos por apto' }),
      item('banheiro', 'Banheiro por apartamento', 'Banheiros por apartamento', BANHO, 'casa', 2, 1, { min: 1, curto: 'Banhos por apto' }),
      item('elevador', 'Elevador', 'Elevadores', 4, 'sugestao', 1, 1),
      item('salao', 'Salão de festas', 'Salões de festas', 40, 'sugestao', 1),
      item('academia', 'Academia', 'Academias', 30, 'sugestao', 1),
    ],
    vezes: ['apto', 'quarto', 'banheiro'], um: ['elevador', 'salao', 'academia'], andares: { min: 2, max: 20, ini: 4 },
    nucleo: 20, entrada: 20,
  },
  loja: {
    nome: 'loja', artigo: 'Seu espaço precisa', palavra: 'ambientes', pavimentos: [['1', 'Térreo'], ['2', '2 andares']],
    itens: [
      item('sala', 'Sala ou escritório', 'Salas e escritórios', 12, 'sugestao', 6, 0, { curto: 'Salas' }),
      item('banheiro', 'Banheiro', 'Banheiros', BANHO, 'casa', 4, 1),
      item('estoque', 'Estoque', 'Estoques', 15, 'sugestao', 1, 1),
      item('copa', 'Copa', 'Copas', 6, 'sugestao', 1),
      item('reuniao', 'Sala de reunião', 'Salas de reunião', 14, 'sugestao', 1),
      item('provador', 'Provadores', 'Provadores', 6, 'sugestao', 1),
    ],
    vezes: ['sala', 'banheiro'], um: ['estoque', 'copa', 'reuniao', 'provador'],
    aberto: { nome: 'Salão', legenda: 'Salão de atendimento', tam: [['P', 'Pequeno', 40], ['M', 'Médio', 80], ['G', 'Grande', 150]], ini: 'M', fonte: 'sugestao' },
  },
  galpao: {
    // Vestiário: NR-24, item 24.4.2 (1,5 m² por trabalhador), para 10 pessoas.
    nome: 'galpão', artigo: 'Seu galpão precisa', palavra: 'ambientes',
    itens: [
      item('sala', 'Escritório', 'Escritórios', 12, 'sugestao', 4, 1),
      item('banheiro', 'Banheiro', 'Banheiros', BANHO, 'casa', 4, 1),
      item('vestiario', 'Vestiário', 'Vestiários', 15, 'norma', 1),
      item('refeitorio', 'Refeitório', 'Refeitórios', 20, 'sugestao', 1),
      item('almoxarifado', 'Almoxarifado', 'Almoxarifados', 20, 'sugestao', 1),
      item('reuniao', 'Sala de reunião', 'Salas de reunião', 14, 'sugestao', 1),
    ],
    vezes: ['sala', 'banheiro'], um: ['vestiario', 'refeitorio', 'almoxarifado', 'reuniao'],
    aberto: { nome: 'Área livre', legenda: 'Área de produção ou estoque', tam: [['P', 'Pequena', 200], ['M', 'Média', 500], ['G', 'Grande', 1000]], ini: 'M', fonte: 'sugestao' },
  },
};
// Ampliar ou reformar um prédio: conta apartamentos inteiros, não andares.
const PREDIO_PARTE = {
  ...PROGRAMAS.predio,
  itens: PROGRAMAS.predio.itens.filter((c) => c.id !== 'elevador').map((c) => (c.id === 'apto' ? { ...c, um: 'Apartamento', varios: 'Apartamentos', curto: undefined, min: 0, max: 8, passo: 1 } : c)),
  um: ['salao', 'academia'], andares: null,
};
const ACRESCIMO_SITE = 0.12;                                                // ARQ_EST_V1, circulacao: paredes e circulação dos ambientes de apoio

const DO_TIPO = { 'Casa/sobrado': 'casa', 'Residencial multifamiliar': 'predio', Comercial: 'loja', Industrial: 'galpao' };
export const tipoDe = (property) => DO_TIPO[property] ?? null;              // 'Outro' não tem programa: segue sem a área
const PARTE = ['novo', 'reforma'];                                          // só um pedaço da obra: nada é obrigatório
export function programa(tipo, modo = 'tudo') {
  const p = PARTE.includes(modo) && tipo === 'predio' ? PREDIO_PARTE : PROGRAMAS[tipo];
  if (!p || !PARTE.includes(modo)) return p ?? null;
  // na casa inteira a sala e a cozinha já vêm; para acrescentar ou reformar, elas também se escolhem
  return { ...p, parte: true, um: tipo === 'casa' ? ['cozinha', 'sala', ...p.um] : p.um, itens: p.itens.map((c) => ({ ...c, min: tipo === 'predio' && (c.id === 'quarto' || c.id === 'banheiro') ? 1 : 0 })) };
}
export const itemDe = (tipo, modo, id) => programa(tipo, modo).itens.find((c) => c.id === id);

const passo = (n) => Math.round(n / PASSO) * PASSO;
const inteiro = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

// Resposta: { tipo, qtd, pavimentos, padrao, tam }. `padrao` null = ainda não sabe; `tam` só na loja e no galpão ('0' = nenhum).
export function respostaInicial(tipo = 'casa', modo = 'tudo', padrao = 'Médio') {
  const p = programa(tipo, modo);
  const zera = PARTE.includes(modo);
  const qtd = Object.fromEntries(p.itens.map((c) => [c.id, zera ? c.min : c.ini]));
  if (zera) { if (tipo === 'casa') qtd.quarto = 1; else if (tipo === 'predio') { qtd.apto = 1; qtd.quarto = 2; } else qtd.sala = 1; }
  return { tipo, qtd, pavimentos: p.andares ? String(p.andares.ini) : '1', padrao: PADROES.includes(padrao) ? padrao : null, ...(p.aberto ? { tam: zera ? '0' : p.aberto.ini } : {}) };
}

// O que não pode faltar: a casa inteira tem onde dormir e um banheiro; um pedaço de obra tem pelo menos um ambiente.
function faz(tipo, modo, v) {
  const q = v.qtd;
  if (PARTE.includes(modo)) return tipo === 'predio' ? q.apto + q.salao + q.academia > 0 : Object.values(q).some((n) => n > 0) || (v.tam ?? '0') !== '0';
  return tipo !== 'casa' || (q.quarto + q.suite >= 1 && q.banheiro + q.suite >= 1);
}
export function respostaValida(v, tipo = v?.tipo, modo = 'tudo') {
  const p = v && v.tipo === tipo ? programa(tipo, modo) : null;
  if (!p || !v.qtd || !/^[1-9]\d{0,2}$/.test(v.pavimentos ?? '')) return false;
  if (v.padrao !== null && !PADROES.includes(v.padrao)) return false;
  if (p.aberto && !(p.parte && v.tam === '0') && !p.aberto.tam.some(([k]) => k === v.tam)) return false;
  return p.itens.every((c) => inteiro(v.qtd[c.id], c.min, c.max)) && faz(tipo, modo, v);
}
export function mudar(v, modo, id, sentido) {
  const c = itemDe(v.tipo, modo, id);
  const n = { ...v, qtd: { ...v.qtd, [id]: Math.max(c.min, Math.min(c.max, v.qtd[id] + sentido * (c.passo ?? 1))) } };
  return n.qtd[id] !== v.qtd[id] && faz(v.tipo, modo, n) ? n : v;
}
export const pode = (v, modo, id, sentido) => mudar(v, modo, id, sentido) !== v;

// ---- a conta ----
const somaDe = (tipo, modo, v, menos = []) => programa(tipo, modo).itens.reduce((s, c) => s + (menos.includes(c.id) ? 0 : v.qtd[c.id] * c.m2), 0);
const paredes = CASA.acrescimo;
export function areaDoApto(v) {
  const m = CASA.m2;
  return (m.sala + m.cozinha + m.lavanderia + v.qtd.quarto * m.quarto + v.qtd.banheiro * m.banheiro) * (1 + paredes) * fatorDe(v.padrao);
}
// Uma medida só para a tela, o cálculo e a maquete. null quando a resposta não vale.
export function areaDaResposta(v, modo = 'tudo') {
  if (!respostaValida(v, v?.tipo, modo)) return null;
  const p = programa(v.tipo, modo); const andares = Number(v.pavimentos);
  if (v.tipo === 'casa') {
    const soma = somaDe('casa', modo, v);
    const central = soma * (1 + CASA.acrescimo + ANDAR_EXTRA * (modo === 'novo' || modo === 'reforma' ? 0 : andares - 1)) * fatorDe(v.padrao);
    const min = passo(central * FAIXA[0]); const max = Math.max(min, passo(central * FAIXA[1]));
    return Math.max(PASSO, Math.min(max, Math.max(min, passo((min + max) / 2))));
  }
  if (v.tipo === 'predio') {
    const apto = areaDoApto(v);
    if (p.parte) return Math.max(PASSO, passo(v.qtd.apto * apto + v.qtd.salao * p.itens.find((c) => c.id === 'salao').m2 + v.qtd.academia * p.itens.find((c) => c.id === 'academia').m2));
    const nucleo = p.nucleo + v.qtd.elevador * itemDe('predio', modo, 'elevador').m2;
    const tipoM2 = v.qtd.apto * apto + nucleo;                               // andar de apartamentos
    const terreo = p.entrada + nucleo + v.qtd.salao * itemDe('predio', modo, 'salao').m2 + v.qtd.academia * itemDe('predio', modo, 'academia').m2;
    return passo(Math.max(tipoM2, terreo) * andares);                        // todo andar tem a mesma projeção; o que sobra no térreo são vagas
  }
  const livre = p.aberto.tam.find(([k]) => k === v.tam)?.[2] ?? 0;
  return Math.max(PASSO, passo(livre + somaDe(v.tipo, modo, v) * (1 + ACRESCIMO_SITE + ANDAR_EXTRA * (p.parte ? 0 : andares - 1))));
}

// ---- texto ----
// "2 quartos, 1 suíte, sala, cozinha..." para o resumo do caso
export function resumo(v, modo = 'tudo') {
  const p = programa(v?.tipo, modo); if (!p) return '';
  const t = p.itens.filter((c) => v.qtd[c.id] > 0 && !(v.tipo === 'predio' && p.parte && !v.qtd.apto && (c.id === 'quarto' || c.id === 'banheiro')))
    .map((c) => (c.max === 1 ? c.um : `${v.qtd[c.id]} ${v.qtd[c.id] === 1 ? c.um : c.varios}`).toLowerCase());
  const aberto = p.aberto?.tam.find(([k]) => k === v.tam);
  if (aberto) t.unshift(`${p.aberto.legenda} de ${aberto[2]} m²`.toLowerCase());
  return t.join(', ');
}
export function tituloDe(tipo, modo = 'tudo') {
  const p = PROGRAMAS[tipo] ?? PROGRAMAS.casa; const no = { casa: 'na casa', predio: 'no prédio', loja: 'na loja', galpao: 'no galpão' }[tipo] ?? 'na casa';
  if (modo === 'hoje') return `O que existe hoje ${no}?`;
  if (modo === 'novo') return 'O que você quer acrescentar?';
  if (modo === 'reforma') return `O que você vai reformar ${no}?`;
  return tipo === 'predio' ? 'Como é o prédio?' : tipo === 'loja' ? 'O que você quer no espaço?' : `O que você quer ${no}?`;
}
export const ajudaDe = (tipo, modo = 'tudo') => (modo === 'hoje' ? 'Marque o que já existe. A maquete acompanha.'
  : modo === 'novo' ? 'Só o que é novo. A maquete mostra ao lado do que existe.'
    : modo === 'reforma' ? 'Só o que vai mudar. A maquete marca em laranja.'
      : tipo === 'casa' ? 'Sala e cozinha já vêm. Escolha o resto.' : tipo === 'predio' ? 'O térreo tem a entrada e vagas. Os apartamentos ficam em cima.' : 'Escolha o tamanho e o que mais precisa.');
export const fraseArea = (tipo, modo = 'tudo') => (modo === 'novo' ? 'A parte nova precisa de cerca de' : modo === 'reforma' ? 'A reforma alcança cerca de' : modo === 'hoje' ? 'Hoje existem cerca de' : `${PROGRAMAS[tipo].artigo} de cerca de`);

// ---- no celular, uma decisão por vez ----
// Cada passo é um pedaço da mesma resposta. 'escolha' avança sozinho ao toque; 'soma' tem o Continuar.
export function passosDe(tipo, modo = 'tudo') {
  const p = programa(tipo, modo); if (!p) return [];
  const hoje = modo === 'hoje'; const novo = modo === 'novo'; const ref = modo === 'reforma';
  const L = [];
  if (!p.parte && p.pavimentos) L.push({ id: 'andar', escolha: true, titulo: tipo === 'casa' ? (hoje ? 'Hoje é térrea ou sobrado?' : 'Térrea ou sobrado?') : 'Um ou dois andares?' });
  L.push({ id: 'padrao', escolha: true, titulo: 'Qual o padrão?' });
  if (p.aberto) L.push({ id: 'tam', escolha: true, titulo: tipo === 'loja' ? (novo ? 'Vai ter salão novo?' : ref ? 'O salão entra na reforma?' : 'Qual o tamanho do salão?') : novo ? 'Vai ter área livre nova?' : ref ? 'A área livre entra na reforma?' : 'Qual o tamanho da área livre?' });
  L.push({ id: 'vezes', titulo: tipo === 'casa' ? 'Quantos quartos, banheiros e vagas?' : tipo === 'predio' ? (p.parte ? 'Quantos apartamentos?' : 'Quantos andares e apartamentos?') : tipo === 'loja' ? 'Quantas salas e banheiros?' : 'Quantos escritórios e banheiros?' });
  L.push({ id: 'um', titulo: ref ? 'O que mais entra na reforma?' : hoje ? 'O que mais existe?' : 'O que mais você quer?' });
  return L;
}
// O que o padrão muda, dito na tela. A estimativa sai dos m² e dos serviços: o acabamento não entra na conta.
export const efeitoDoPadrao = (tipo, modo = 'tudo') => (tipo === 'casa' || tipo === 'predio'
  ? `Quanto mais alto, maiores os cômodos${modo === 'reforma' ? ' e os m².' : ': sobem os m² e, com eles, a estimativa. O acabamento em si não entra na conta.'}`
  : `Aqui o padrão muda só o acabamento da maquete. Os m²${modo === 'reforma' ? ' ficam' : ' e a estimativa dos projetos ficam'} iguais.`);
