# Contrato de mensuração do funil — DEMELLO Engenharia

Estado: **implementado no site, com carregadores de Simple Analytics e Meta Pixel.** O código pode transmitir medições a esses fornecedores, respeitados seus controles. Configuração de contas e entrega externa não foram verificadas nesta revisão local.
Este documento não é publicado (fora da allowlist de `.github/pages/allowlist.txt`).

## 1. Como funciona

```
 página estática ──┐                                     ┌─► CustomEvent "demello:analytics" (window)  ← destino neutro padrão
 /orcamento/ (SPA) ┴─► assets/js/analytics.mjs ──────────┤
   (via src/tracking.mjs)   valida + remove o que não    └─► window.DemelloAnalytics.subscribe(fn)    ← ponto de conexão
                            está no contrato + deduplica
```

- **`assets/js/analytics.mjs`** — contrato fechado de eventos e parâmetros, deduplicação, destinos ("sinks"). Sem rede, sem cookie, sem storage.
- **`assets/js/site-analytics.mjs`** — carregado por todas as páginas estáticas; dispara só `page_view`.
- **`orcamento-src/src/tracking.mjs`** — ponte da jornada. Monta os parâmetros **apenas** de chaves de rota/nó e de códigos de serviço derivados pelo motor; nunca lê texto digitado, contato ou fotos.
- **`orcamento-src/src/funnel.mjs`** — escolhas pós-resultado, validação da dúvida sobre o escopo e a regra de lead qualificado (R1, vigente).
- Respeita `navigator.doNotTrack === '1'` e `navigator.globalPrivacyControl === true`: nesses casos nada é emitido.

## 2. Eventos

| Evento | Emissor | Quando dispara | Parâmetros |
|---|---|---|---|
| `page_view` | site | Ao carregar cada página (estática ou `/orcamento/`). Uma vez por caminho por carga. | `page`, `origin`, `origin_page` |
| `service_showcase_selected` | site | Ao escolher outra disciplina pelos chips ou botões anterior/próximo de `/servicos/`. | `discipline` |
| `service_showcase_model_opened` | site | Ao acionar “Abrir a maquete” na vitrine de `/servicos/`. | `discipline` |
| `estimate_started` | site | Quando a jornada exibe o primeiro nó de uma rota (por clique ou deep link). **Uma vez por carga.** | `route`, `entry`, `step` |
| `situation_selected` | site | Mesmo momento; uma vez por (rota, disciplina). Rota trocada depois gera novo evento. | `route`, `entry`, `service`*, `step` |
| `estimate_completed` | site | Ao exibir o resultado **com estimativa calculada** (X3A + motor `CALCULATED`). Novo evento só se as respostas mudarem. | `route`, `service`, `service_count`, `result_status`, `step` |
| `framing_delivered` *(extra)* | site | Ao exibir resultado **sem valor** (avaliação humana ou sinal de risco). | idem |
| `proposal_requested` | site | **Depois** da captura aceita pelo Worker (HTTP 202), persistida em D1, com a escolha "Quero receber uma proposta". Não comprova processamento no CRM. | `route`, `service`, `service_count`, `request_intent`, `step` |
| `scope_question_requested` | site | Idem, escolha "Tenho uma dúvida sobre o escopo". | idem |
| `evaluation_requested` *(extra)* | site | Idem, caso enviado apenas para avaliação. | idem |
| `qualified_lead` | site (R1) ou crm | Envio aceito **e** regra objetiva R1 satisfeita (§4). | `route`, `service`, `service_count`, `rule` |
| `architecture_area_known` | site | Resultado exibido com Arquitetura e área informada pelo cliente. | `area_source`, `area_band`, `estimation_version` |
| `architecture_area_unknown` | site | Resultado exibido com Arquitetura e área desconhecida. | `area_source`, `estimation_version` |
| `architecture_estimator_started` | site | Estimador acionado (área desconhecida). | `lot_area_band`, `program_size_band`, `estimation_version` |
| `architecture_estimated_by_program` / `_by_lot` / `_by_program_and_lot` | site | Origem da área de referência. | `area_source`, `area_band`, `lot_area_band`/`program_size_band`, `estimation_version` |
| `architecture_estimator_human_review` | site | Dados insuficientes: conferência humana. | `area_source`, `lot_area_band`, `program_size_band`, `estimation_version` |
| `architecture_estimate_presented` | site | Devolutiva da Arquitetura exibida (com área de referência). | `area_source`, `area_band`, `estimation_version` |
| `proposal_sent` | **crm** | **Previsto, não emitido pelo site.** O site não conhece esse resultado. | `route`, `service` |
| `contract_won` | **crm** | **Previsto, não emitido pelo site.** | `route`, `service` |

\* `service` em `situation_selected` só aparece quando o deep link traz uma disciplina válida.

`createTracker({ emitter: 'site' })` **recusa** `proposal_sent` e `contract_won` (`reason: 'not_allowed_emitter'`). Quem emitir esses eventos no futuro (CRM/back-office/Measurement Protocol) deve usar o emissor `crm`.

## 3. Parâmetros (origem, página, rota, disciplina, etapa)

Todo parâmetro tem **validador fechado** (enum ou padrão estrito). Valor fora do contrato é **descartado**, nunca "limpo".

| Parâmetro | Valores | Origem do dado | Onde aparece |
|---|---|---|---|
| `page` | caminho normalizado (`/`, `/servicos/projeto-estrutural/`, …), sem query nem fragmento | `location.pathname` | `page_view` |
| `origin` | `direct` · `internal` · `external` | `document.referrer` (domínio externo **não** é enviado) | `page_view` |
| `origin_page` | caminho interno de onde o visitante veio | `document.referrer` do mesmo domínio | `page_view` (quando `origin=internal`) |
| `route` | `build` · `regularize` · `problem` · `known` · `support` | `answers.route` | eventos da jornada |
| `entry` | `deeplink` · `manual` · `redirect` | como a rota foi aberta | `estimate_started`, `situation_selected` |
| `service` (Arquitetura, Orçamento técnico e Terraplenagem são serviços nativos: `arquitetura`, `orcamento`, `terraplenagem`) | `estrutural` · `hidrossanitario` · `incendio` · `gas_glp` · `arquitetura` · `regularizacao` · `orcamento` · `terraplenagem` · `compatibilizacao` · `consultoria_tecnica` · `mentoria_tecnica` · `eletrica` · `multiple` · `none` | códigos do motor (`derivePricingInputs`) ou da tabela de deep links | jornada |
| `service_count` | inteiro 0–12 | idem | jornada |
| `step` | id de nó da jornada (`CA1`, `S1`, `X3A`, `X4`, …) | `id` do nó atual | jornada |
| `result_status` | `calculated` · `needs_review` · `safety_hold` | `resultKind()` | `estimate_completed`, `framing_delivered` |
| `request_intent` | `proposal` · `scope_question` · `evaluation_only` | escolha pós-resultado | pedidos |
| `rule` | `R1` | versão da regra de qualificação | `qualified_lead` |
| `area_source` | `USER_DECLARED` · `NEEDS_PROGRAM_ESTIMATE` · `PROGRAM_AND_LOT_ESTIMATE` · `LOT_ONLY_ESTIMATE` · `HUMAN_REVIEW_REQUIRED` | enum do estimador | eventos `architecture_*` |
| `area_band` | `na` · `lt_60` · `60_100` · `100_150` · `150_250` · `250_400` · `gt_400` | faixa da área de referência (nunca o valor exato) | idem |
| `lot_area_band` | `na` · `lt_200` · `200_360` · `360_600` · `600_1000` · `gt_1000` | faixa do terreno | idem |
| `program_size_band` | `na` · `lt_80` · `80_140` · `140_220` · `gt_220` | faixa da área do programa | idem |
| `estimation_version` | `ARQ_EST_V1` | versão dos parâmetros do estimador | idem |

**Nunca entram:** nome, e-mail, telefone, endereço, cidade/UF, texto livre (relato, dúvida sobre o escopo, outro serviço), nome de arquivo ou foto, área derivada pelo município, regra/versão da base municipal, artigos ou textos normativos, áreas/valores digitados, valor da estimativa, código de verificação da prévia, IDs de submissão, query string, referrer externo.

## 4. Regra de lead qualificado — R1 *(regra comercial vigente, aprovada)*

`qualified_lead` só é emitido quando **todas** as condições são verdadeiras (`evaluateQualifiedLead`, `src/funnel.mjs`):

1. o Worker aceitou e persistiu a captura em D1 (HTTP 202 `accepted`); isso não confirma processamento no CRM;
2. a escolha foi **"Quero receber uma proposta"** (`request_intent = proposal`);
3. a estimativa foi **calculada e mostrada antes do contato** (`resultKind = calculated`);
4. o caso **não** tem sinal de risco (`safety_hold = false`);
5. o contato é válido (nome + WhatsApp ou e-mail, validação já existente do nó `X4`).

Dúvida sobre escopo, avaliação humana e retenção de segurança **nunca** qualificam por esta regra. Os critérios estão aprovados e não devem ser alterados sem nova decisão comercial (qualquer mudança exige novo valor em `rule`). O evento só é emitido após o HTTP 202, com a disciplina preservada (`service`).

## 5. Não duplicar

- Chave de deduplicação = `nome | parâmetros ordenados` (ou `dedupeKey` explícita), mantida em memória **por carga de página**.
- `React.StrictMode` (efeitos em dobro), re-renderizações e Voltar/Avançar **não** geram evento repetido.
- `estimate_completed`/`framing_delivered`: chave = impressão digital local (FNV-1a) das respostas, **sem** contato e fotos; só muda se alguma resposta mudar. O hash nunca é enviado.
- Pedidos (`*_requested`, `qualified_lead`): chave = `submission_id` idempotente devolvido pelo Worker. "Tentar enviar novamente" não duplica.
- Cobertura: `orcamento-src/tests/analytics.test.mjs`.

## 6. Dados enviados ao Worker de captura (separado da mensuração)

O envio existente ao Worker (`submit.mjs`) **não mudou**. O Worker persiste a captura em D1; o CRM permanece em espera. HTTP 202 não comprova conclusão de CRM nem entrega à Meta. A escolha pós-resultado entra em `answers` do payload V2 (a dúvida escrita vai em `answers.scope_question`, só no envio confirmado; a proveniência da área da Arquitetura, em `answers.architecture_area`):

| Estado de negócio | `answers.request_intent` | `answers.estimate_state` | `answers.lead_stage` |
|---|---|---|---|
| Estimativa concluída sem envio final (a geração da prévia tem fluxo próprio) | — | — | — |
| Proposta solicitada | `proposal` | `completed` | `proposta_solicitada` |
| Dúvida sobre o escopo | `scope_question` | `completed` | `duvida_sobre_escopo` |
| Caso enviado apenas para avaliação | `evaluation_only` | `not_available` | `caso_para_avaliacao` |

Contrato Worker/CRM: localizado e validado (Marcos); ver `docs/CLASSIFICACAO_WORKER_CRM.md` (os arquivos de esquema não estão neste pacote). A existência desse contrato não representa CRM operacional.

## 7. Meta implementada e exemplos de outras ferramentas

O carregador vigente `assets/js/meta-pixel.js` envia `PageView`; mapeia `estimate_completed` para `EstimateCompleted`, `qualified_lead` para `QualifiedLead` e cliques de contato para `Contact`. DNT/GPC impedem o carregamento inicial; as verificações do adaptador também barram eventos explícitos posteriores. Isso não comprova interrupção de toda atividade de uma biblioteca já carregada.

No canônico, o Worker pode enviar `Lead` pela CAPI após captura nova em D1, se houver configuração e nenhum opt-out aplicável. O evento usa `submission_id` como `event_id`; repost idempotente não reenvia. IP, user-agent e identificadores de anúncio opcionais podem acompanhar o evento. `Contact`, `QualifiedLead` e `Lead` não são presumidos equivalentes para deduplicação. Configuração externa, entrega e fundamento/consentimento permanecem pendentes de comprovação e deliberação.

Os exemplos abaixo de GA4 e GTM não estão implementados. Indicam **onde** conectar outra ferramenta, sem editar `analytics.mjs`:

```js
// GA4 (gtag.js carregado pela página, com consentimento) — exemplo, NÃO implementado
window.DemelloAnalytics.subscribe((e) => gtag('event', e.name, e.params), { replay: true });

// GTM — exemplo, NÃO implementado
window.DemelloAnalytics.subscribe((e) => window.dataLayer.push({ event: e.name, ...e.params }), { replay: true });

```

Passos para conectar de verdade (decisões humanas): (1) escolher a ferramenta e criar a conta/ID; (2) definir a política de consentimento (LGPD) e só carregar a tag após o aceite; (3) incluir o carregador **em um arquivo novo** da allowlist (ex.: `assets/js/analytics-sink.mjs`) e importá-lo depois de `site-analytics.mjs` nas páginas; (4) no `/orcamento/`, o bundle é reconstruído (`pnpm build`) e `build_artifact.py` precisa dos novos nomes (o teste `commercial_site.test.mjs` acusa divergência); (5) ligar `proposal_sent` e `contract_won` a partir do CRM/back-office, não do navegador.

## Destino ligado: Simple Analytics (visual V2, 2026-10-06)

O destino (sink) é `assets/js/analytics-sink.js`, script clássico com `defer`, carregado **antes** de `site-analytics.mjs` nas páginas e antes do bundle no `/orcamento/` (para já estar ouvindo quando o primeiro evento sair).

- Só liga quando o navegador **não** envia Do Not Track nem Global Privacy Control. Com qualquer um dos sinais, o script do Simple Analytics nem é carregado e `sa_event` não existe.
- `page_view` **não** é reenviado: visitas e origem ficam por conta do próprio script do Simple Analytics (sem cookies).
- Cada evento do contrato vira `sa_event(nome, metadados)`, com o nome em `[a-z0-9_]` (até 200 caracteres) e só metadados primitivos (string, número, booleano). Nenhum dado pessoal e nenhum texto livre passam, porque o adaptador já impõe o contrato fechado.
- O destino não usa cookies, `localStorage`, `sessionStorage` nem IndexedDB (teste em `privacy_and_sink.test.mjs`).

Pendências humanas para a medição funcionar (o site não pode fazer por conta própria):
1. Criar a conta no Simple Analytics e **adicionar o domínio `demelloeng.com.br`**.
2. Confirmar se o **plano gratuito inclui eventos personalizados** (a documentação oficial não diz). Plano gratuito: 1 usuário, 5 sites, 1 mês de histórico. Se os eventos não valerem no gratuito, o Simple Analytics mede só visitas e o funil fica no CRM (`proposal_sent` e `contract_won` já são do CRM).
3. Conferir no painel a configuração de Do Not Track (o adaptador do site já respeita o sinal antes de qualquer envio).
4. Em localhost o Simple Analytics ignora as visitas; a verificação real é pós-publicação.

## Contato direto: WhatsApp, telefone e e-mail (2026-10-06)

Antes, quem clicava em um `wa.me`, `tel:` ou `mailto:` saía do funil medido sem deixar rastro. Agora cada clique vira um evento no mesmo barramento (`DemelloAnalytics`), por um único ouvinte delegado (`assets/js/contact-clicks.mjs`, carregado por `site-analytics.mjs`). Todo link atual e futuro é coberto sem marcação link a link.

| Evento | Quando | Parâmetros (contrato fechado) |
|---|---|---|
| `whatsapp_contact_started` | clique em qualquer link `https://wa.me/...` | `page`, `placement`, `route`, `service` |
| `phone_contact_started` | clique em qualquer link `tel:` | idem |
| `email_contact_started` | clique em qualquer link `mailto:` | idem |

- `placement` é lista fechada: `topbar` (faixa superior), `menu` (menu no celular), `cta_band` (faixa de chamada final), `contact_page` (página Contato), `footer`, `floating` (botão flutuante de WhatsApp, `assets/js/contato-flutuante.js`), `body`. Um atributo `data-contact-placement` no link ou em um contêiner sobrescreve a posição.
- `route` e `service` saem da página (tabela fechada em `contact-clicks.mjs`): por exemplo, `/servicos/projeto-estrutural/` gera `route=known`, `service=estrutural`.
- **Nunca** entram número, e-mail, link, nome ou texto: o href não é lido para dentro do evento e os validadores são enums.
- WhatsApp: **cada clique conta uma vez**, inclusive cliques consecutivos no mesmo botão, em destinos pessoais ou institucionais e em links inseridos dinamicamente. Reprocessar o mesmo evento não duplica a contagem. A chave de deduplicação fica só em memória e não é enviada ao analytics. Telefone e e-mail mantêm a deduplicação por página e posição.
- Respeita Do Not Track e Global Privacy Control (o adaptador desliga tudo), como os demais eventos.
- **Campanha e origem**: o evento não guarda UTM no navegador (a política diz que o site não guarda nada). Em teste local, a requisição que o próprio Simple Analytics envia para cada evento já leva a **query string da página (UTM)** e o **identificador de sessão do Simple Analytics**, ao lado do `metadata` (`page`, `placement`, `route`, `service`). Ou seja, a campanha acompanha o evento sem armazenamento nosso. **Falta conferir no painel**, depois de publicar, se a atribuição por campanha aparece nos eventos. Se a campanha se perder quando a pessoa navega por várias páginas, a alternativa é guardar UTM de formato estrito em `sessionStorage` (exige mudar a política e os testes).

**Não se confunde com lead qualificado.** `*_contact_started` é *intenção de contato direto*. Não é pedido de proposta (`proposal_requested`) nem lead qualificado (`qualified_lead`, que segue só pela regra R1).

Hierarquia sugerida para mídia paga (do mais forte ao mais fraco):
1. `qualified_lead` (regra R1; conversão principal);
2. `proposal_requested`, `evaluation_requested`, `scope_question_requested` (pedidos feitos no estimador);
3. `whatsapp_contact_started`, `phone_contact_started`, `email_contact_started` (**conversões intermediárias**, de fundo de funil, com peso menor; não usar como equivalente a venda ou lead qualificado).

Uma futura integração de Ads só precisa se inscrever no barramento (`window.DemelloAnalytics.subscribe`) e mapear estes nomes; o contrato não muda.


### Vitrine de Serviços

`discipline` aceita apenas `arquitetura`, `estrutural`, `hidrossanitario`, `incendio` e `terraplanagem`. Os eventos da vitrine têm somente esse parâmetro. Carga, rolagem nativa e seleção do chip já ativo ficam fora da medição. O destino aplica os controles de DNT/GPC vigentes.

### Atribuição de IA e eventos de interação

- O repasse a `/orcamento/` conserva o `utm_source` recebido. Somente na montagem do envio, aliases exatos `chatgpt.com`, `perplexity.ai`, `copilot.microsoft.com`, `gemini.google.com` e `claude.ai` viram `chatgpt`, `perplexity`, `copilot`, `gemini` e `claude`. Os demais campos continuam com o formato de campanha original.
- No barramento interno, `page_view` aceita `ai_source` com os cinco códigos acima, quando o domínio do referrer HTTP(S) consta na lista fechada. `chat.openai.com` também identifica ChatGPT. O valor de `origin` continua `external`. O Simple Analytics mede o próprio pageview e não recebe esse `page_view` customizado.
- O Meta Pixel usa o evento padrão `Contact` com `channel` definido pelo emissor (`whatsapp`, `phone`, `email`). Os outros parâmetros continuam na lista fechada do Pixel.

| Evento | Disparo e deduplicação | Parâmetros |
|---|---|---|
| `estimate_contact_reached` | Exibição do formulário X4, uma vez por conjunto de parâmetros por carga. | `route`, `service`, `service_count`, `request_intent`, `step` |
| `estimate_submission_failed` | Falha final exibida após as tentativas do transporte, uma vez por acionamento do envio. | Os parâmetros da X4 e `failure_kind` (`network`, `server`, `rejected`, `unexpected`). |
| `estimate_preview_download_clicked` | Cada clique em Baixar prévia com o PNG disponível. Mede a intenção de baixar. | `route`, `service`, `service_count`, `step` |
| `estimate_link_clicked` | Cada ativação de link interno para a página da calculadora, incluindo os CTAs Calcular estimativa. Pode ocorrer sem que a página de destino carregue. | `page`, `placement` |

Esses eventos seguem a proteção DNT/GPC do barramento e do Simple Analytics. O Pixel mantém seu conjunto de eventos. As contagens de cliques não equivalem a pessoas únicas.

### Mensuração do site V01 · 03/12/2026

A vigência em produção começa com a publicação do commit da V01. Os quatro eventos novos abaixo têm como destino externo apenas o Simple Analytics e seguem os controles de DNT e GPC. As chaves de deduplicação vivem em memória no documento. Estes eventos e o clique de estimativa usam a API de eventos do Simple Analytics com metadados fechados, sem query da página, identificador de coleta, credenciais ou cabeçalho Referer enviados pela integração. A coleta existente de pageviews e dos demais eventos continua no carregador vigente.

| Evento | Disparo | Parâmetros |
|---|---|---|
| `estimate_step_viewed` | Primeira exibição de cada nó de `journey.mjs` por rota no documento. A abertura sem deep link registra `HOME` (`manual`, `unselected`). Com deep link, o primeiro nó da rota é o primeiro evento. | `entry` (`manual`, `deeplink`, `redirect`), `step`, `route` |
| `model_opened` | A caixa V03 muda para aberta. A ativação do cartão inclui mouse e teclado. | Contexto da maquete e `trigger` (`card`, `shortcut`) |
| `model_closed` | A caixa V03 muda para fechada. Escape pode limpar uma seleção e manter a caixa aberta. | Contexto da maquete, `trigger` (`button`, `escape`), `active_time_band`, `engaged` |
| `model_load_result` | Término da carga, degradação opcional ou perda do contexto WebGL. A tentativa de carregar o mezanino também é medida. | Contexto da maquete, `outcome` (`success`, `fallback`, `degraded`), `render_mode` (`webgl`, `static`), `load_time_band`, `reason` quando aplicável |

- Contexto da maquete: `surface=service_page`, `viewer=v03`, `discipline` e `model_id` de catálogo (`concreto`, `aco`, `casa_arquitetura`, `casa_hidrossanitaria`, `hidrantes`, `terreno`).
- Tempo ativo: `<10s`, `10-30s`, `30-60s`, `1-3min`, `>3min`. O relógio pausa com a aba oculta. `engaged=true` requer pelo menos 10 segundos visíveis e uma ação humana no conteúdo da caixa, excluídos os acionamentos de saída.
- Tempo de carga: `<1s`, `1-3s`, `3-8s`, `>8s`. Motivos permitidos: `no_webgl`, `renderer_init`, `import`, `asset`, `context_lost`, `optional_layer`.
- `estimate_link_clicked` inclui `placement`. A posição vem de `data-estimate-placement` quando o valor é permitido, ou da posição conhecida do link. Valores: `topbar`, `menu`, `cta_band`, `contact_page`, `footer`, `floating`, `body`.
- O contrato de `architecture_estimated_by_program` mantém `program_size_band` na ponte e nos dois validadores.
