/* DEMELLO — destino (sink) da mensuração: Simple Analytics.
   Script clássico, carregado com "defer" ANTES de site-analytics.mjs e do bundle do /orcamento/, para já estar ouvindo quando o
   primeiro evento sair. Só liga o Simple Analytics quando o navegador NÃO envia Do Not Track nem Global Privacy Control.
   Os eventos vêm do adaptador neutro (assets/js/analytics.mjs): contrato fechado, sem texto livre e sem dado pessoal.
   Visitas e origem ficam por conta do próprio script do Simple Analytics (sem cookies); por isso "page_view" não é reenviado.
   Contrato e passos de conexão: docs/MENSURACAO_FUNIL.md */
(function () {
  'use strict';
  var SA_SRC = 'https://scripts.simpleanalyticscdn.com/latest.js';
  const SA_EVENTS = 'https://queue.simpleanalyticscdn.com/events';
  const PRIVACY_EVENTS = new Set(['estimate_link_clicked', 'estimate_step_viewed', 'model_opened', 'model_closed', 'model_load_result']);
  function trackingAllowed() {
    try {
      var nav = window.navigator || {};
      return !(nav.doNotTrack === '1' || window.doNotTrack === '1' || nav.globalPrivacyControl === true);
    } catch (e) { return false; }
  }
  if (!trackingAllowed()) return;

  // Espelho fechado do contrato neutro: clássico compatível com o bundle publicado.
  const ROUTES = ['build', 'regularize', 'problem', 'known', 'support'];
  const JOURNEY_STEPS = 'HOME CA1 CA_REFORMA CA_AREA CA_EXISTING CA_NEW CA2 CA3 CA4 CA5 CA6 CA7 CA8 P1 P2 P3 P4 P5 S1 S2 S3 S4 S5 S6 X1 X3A X3B X4 Q_GAS Q_COMPAT Q_ORC Q_TERR Q_TERR_ARQ ARQ_PROG Q_FUND SUP1 HRS_Q HRS_V HRS_CTX REG_R1 REG_C1 REG_C2 REG_C3 REG_C4 REG_A1 REG_A2 REG_A3 REG_B1 REG_B2 REG_B3 REG_C-R1 REG_C-R2 REG_D1 REG_D2 REG_D3 REG_E1 REG_E2 REG_E3 REG_F1 REG_F2 REG_F3 REG_G1'.split(' ');
  const SERVICES = [
    'estrutural', 'hidrossanitario', 'incendio', 'gas_glp', 'arquitetura', 'regularizacao',
    'orcamento', 'terraplenagem', 'compatibilizacao', 'consultoria_tecnica', 'mentoria_tecnica', 'eletrica',
    'multiple', 'none',
  ];
  const PAGE_RE = /^\/(?:[a-z0-9-]{1,40}\/){0,3}(?:[a-z0-9-]{1,60}\.html)?$/;

  const PARAMS = Object.freeze({
    page: (v) => typeof v === 'string' && v.length <= 100 && PAGE_RE.test(v),
    origin: (v) => ['direct', 'internal', 'external'].includes(v),
    ai_source: (v) => ['chatgpt', 'perplexity', 'copilot', 'gemini', 'claude'].includes(v),
    failure_kind: (v) => ['network', 'rejected', 'server', 'unexpected'].includes(v),
    origin_page: (v) => typeof v === 'string' && v.length <= 100 && PAGE_RE.test(v),
    route: (v, event) => ROUTES.includes(v) || (event === 'estimate_step_viewed' && v === 'unselected'),
    entry: (v) => ['deeplink', 'manual', 'redirect'].includes(v),
    discipline: (v) => ['arquitetura', 'estrutural', 'hidrossanitario', 'incendio', 'terraplanagem'].includes(v),
    service: (v) => SERVICES.includes(v),
    service_count: (v) => Number.isInteger(v) && v >= 0 && v <= 12,
    step: (v, event) => event === 'estimate_step_viewed'
      ? JOURNEY_STEPS.includes(v)
      : typeof v === 'string' && /^[A-Z][A-Z0-9_-]{0,15}$/.test(v),
    surface: (v) => v === 'service_page',
    viewer: (v) => v === 'v03',
    model_id: (v) => ['concreto', 'aco', 'casa_arquitetura', 'casa_hidrossanitaria', 'hidrantes', 'terreno'].includes(v),
    trigger: (v, event) => (event === 'model_opened' ? ['card', 'shortcut'] : ['button', 'escape']).includes(v),
    active_time_band: (v) => ['<10s', '10-30s', '30-60s', '1-3min', '>3min'].includes(v),
    engaged: (v) => typeof v === 'boolean',
    outcome: (v) => ['success', 'fallback', 'degraded'].includes(v),
    reason: (v) => ['no_webgl', 'renderer_init', 'import', 'asset', 'context_lost', 'optional_layer'].includes(v),
    render_mode: (v) => ['webgl', 'static'].includes(v),
    load_time_band: (v) => ['<1s', '1-3s', '3-8s', '>8s'].includes(v),
    result_status: (v) => ['calculated', 'needs_review', 'safety_hold'].includes(v),
    request_intent: (v) => ['proposal', 'scope_question', 'evaluation_only'].includes(v),
    rule: (v) => v === 'R1',
    area_source: (v) => ['USER_DECLARED', 'NEEDS_PROGRAM_ESTIMATE', 'PROGRAM_AND_LOT_ESTIMATE', 'LOT_ONLY_ESTIMATE', 'HUMAN_REVIEW_REQUIRED'].includes(v),
    area_band: (v) => ['na', 'lt_60', '60_100', '100_150', '150_250', '250_400', 'gt_400'].includes(v),
    lot_area_band: (v) => ['na', 'lt_200', '200_360', '360_600', '600_1000', 'gt_1000'].includes(v),
    program_size_band: (v) => ['na', 'lt_80', '80_140', '140_220', 'gt_220'].includes(v),
    estimation_version: (v) => typeof v === 'string' && /^ARQ_EST_V\d{1,3}$/.test(v),
    placement: (v) => ['topbar', 'menu', 'cta_band', 'contact_page', 'footer', 'floating', 'body'].includes(v),
  });

  const EVENTS = Object.freeze({
    service_showcase_selected: { emitters: ['site'], params: ['discipline'], stage: 'servicos' },
    service_showcase_model_opened: { emitters: ['site'], params: ['discipline'], stage: 'servicos' },
    page_view: { emitters: ['site'], params: ['page', 'origin', 'origin_page', 'ai_source'], stage: 'visita' },
    estimate_link_clicked: { emitters: ['site'], params: ['page', 'placement'], stage: 'estimativa' },
    estimate_step_viewed: { emitters: ['site'], params: ['entry', 'step', 'route'], stage: 'estimativa' },
    model_opened: { emitters: ['site'], params: ['surface', 'viewer', 'discipline', 'model_id', 'trigger'], stage: 'servicos' },
    model_closed: { emitters: ['site'], params: ['surface', 'viewer', 'discipline', 'model_id', 'trigger', 'active_time_band', 'engaged'], stage: 'servicos' },
    model_load_result: { emitters: ['site'], params: ['surface', 'viewer', 'discipline', 'model_id', 'outcome', 'reason', 'render_mode', 'load_time_band'], stage: 'servicos' },
    estimate_contact_reached: { emitters: ['site'], params: ['route', 'service', 'service_count', 'request_intent', 'step'], stage: 'pedido' },
    estimate_submission_failed: { emitters: ['site'], params: ['route', 'service', 'service_count', 'request_intent', 'step', 'failure_kind'], stage: 'pedido' },
    estimate_preview_download_clicked: { emitters: ['site'], params: ['route', 'service', 'service_count', 'step'], stage: 'estimativa' },
    estimate_started: { emitters: ['site'], params: ['route', 'entry', 'step'], stage: 'estimativa' },
    situation_selected: { emitters: ['site'], params: ['route', 'entry', 'service', 'step'], stage: 'estimativa' },
    estimate_completed: { emitters: ['site'], params: ['route', 'service', 'service_count', 'result_status', 'step'], stage: 'estimativa' },
    framing_delivered: { emitters: ['site'], params: ['route', 'service', 'service_count', 'result_status', 'step'], stage: 'estimativa' },
    proposal_requested: { emitters: ['site'], params: ['route', 'service', 'service_count', 'request_intent', 'step'], stage: 'pedido' },
    scope_question_requested: { emitters: ['site'], params: ['route', 'service', 'service_count', 'request_intent', 'step'], stage: 'pedido' },
    evaluation_requested: { emitters: ['site'], params: ['route', 'service', 'service_count', 'request_intent', 'step'], stage: 'pedido' },
    qualified_lead: { emitters: ['site', 'crm'], params: ['route', 'service', 'service_count', 'rule'], stage: 'qualificação' },
    architecture_area_known: { emitters: ['site'], params: ['area_source', 'area_band', 'estimation_version'], stage: 'arquitetura' },
    architecture_area_unknown: { emitters: ['site'], params: ['area_source', 'estimation_version'], stage: 'arquitetura' },
    architecture_estimator_started: { emitters: ['site'], params: ['lot_area_band', 'program_size_band', 'estimation_version'], stage: 'arquitetura' },
    architecture_estimated_by_program: { emitters: ['site'], params: ['area_source', 'area_band', 'program_size_band', 'estimation_version'], stage: 'arquitetura' },
    architecture_estimated_by_lot: { emitters: ['site'], params: ['area_source', 'area_band', 'lot_area_band', 'estimation_version'], stage: 'arquitetura' },
    architecture_estimated_by_program_and_lot: { emitters: ['site'], params: ['area_source', 'area_band', 'lot_area_band', 'program_size_band', 'estimation_version'], stage: 'arquitetura' },
    architecture_estimator_human_review: { emitters: ['site'], params: ['area_source', 'lot_area_band', 'program_size_band', 'estimation_version'], stage: 'arquitetura' },
    architecture_estimate_presented: { emitters: ['site'], params: ['area_source', 'area_band', 'estimation_version'], stage: 'arquitetura' },
    whatsapp_contact_started: { emitters: ['site'], params: ['page', 'placement', 'route', 'service'], stage: 'contato_direto' },
    phone_contact_started: { emitters: ['site'], params: ['page', 'placement', 'route', 'service'], stage: 'contato_direto' },
    email_contact_started: { emitters: ['site'], params: ['page', 'placement', 'route', 'service'], stage: 'contato_direto' },
    proposal_sent: { emitters: ['crm'], params: ['route', 'service'], stage: 'comercial', planned: true },
    contract_won: { emitters: ['crm'], params: ['route', 'service'], stage: 'comercial', planned: true },
  });

  window.sa_event = window.sa_event || function () {
    var a = [].slice.call(arguments);
    window.sa_event.q ? window.sa_event.q.push(a) : (window.sa_event.q = [a]);
  };

  window.addEventListener('demello:analytics', function (e) {
    try {
      if (!trackingAllowed()) return;
      var ev = e && e.detail;
      if (!ev || typeof ev.name !== 'string' || ev.name === 'page_view' || !Object.hasOwn(EVENTS, ev.name)) return;
      var def = EVENTS[ev.name];
      if (!def.emitters.includes('site')) return;
      var meta = {};
      var params = ev.params && typeof ev.params === 'object' ? ev.params : {};
      def.params.forEach(function (k) {
        if (Object.hasOwn(params, k) && PARAMS[k](params[k], ev.name)) meta[k] = params[k];
      });
      if (PRIVACY_EVENTS.has(ev.name)) {
        // O script de pageviews acrescenta query e IDs ao sa_event. Para esta fatia,
        // a API de eventos recebe só o nome e os metadados já filtrados.
        const hostname = window.location?.hostname;
        if (hostname !== 'demelloeng.com.br' && hostname !== 'www.demelloeng.com.br') return;
        window.fetch(SA_EVENTS, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          keepalive: true,
          body: JSON.stringify({ type: 'event', hostname: 'demelloeng.com.br', event: ev.name, metadata: meta }),
        }).catch(() => {});
        return;
      }
      window.sa_event(ev.name, meta);
    } catch (err) { /* medição nunca derruba a página */ }
  });

  try {
    var s = document.createElement('script');
    s.async = true;
    s.src = SA_SRC;
    document.head.appendChild(s);
  } catch (err) { /* DOM indisponível: a navegação continua */ }
})();
