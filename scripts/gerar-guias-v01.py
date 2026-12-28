#!/usr/bin/env python3
"""Gera a camada /guias/ (hub + 5 guias técnicos de Terraplanagem SM01–SM05).

Stdlib apenas. Lê docs/guias/terraplanagem-v01.json e consulta scripts/precos-servicos.mjs
para o piso dinâmico de Terraplanagem, gravando o SHA-256 de pricing-table.v2.json no HTML.
Subcomandos:
  python3 scripts/gerar-guias-v01.py gerar
  python3 scripts/gerar-guias-v01.py --check
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
from pathlib import Path
import subprocess
import sys

REPO = Path(__file__).resolve().parent.parent
FONTE = REPO / 'docs/guias/terraplanagem-v01.json'
TABELA_PRECOS = REPO / 'orcamento-src/src/pricing/pricing-table.v2.json'
DOMINIO = 'https://demelloeng.com.br'


def esc(texto: str) -> str:
    return html.escape(texto, quote=False)


def esc_attr(texto: str) -> str:
    return html.escape(texto, quote=True)


def preco_terraplanagem() -> tuple[str, str, str]:
    """Consulta scripts/precos-servicos.mjs e devolve (valor_br, frase_piso, sha_tabela)."""
    sha = hashlib.sha256(TABELA_PRECOS.read_bytes()).hexdigest()
    bruto = subprocess.check_output(
        ['node', 'scripts/precos-servicos.mjs'], cwd=REPO, text=True, encoding='utf-8'
    )
    dados = json.loads(bruto)['projeto-terraplanagem']
    valor_br = f"R$ {dados['valor'].replace('.', ',')}"
    frase = f"A partir de {valor_br} por m² de {dados['base_m2']}."
    return valor_br, frase, sha


def preencher_preco(texto: str, valor_br: str, frase_piso: str) -> str:
    return texto.replace('{{PRECO_PISO_CURTO}}', valor_br).replace('{{PRECO_PISO_FRASE}}', frase_piso)


def header_html(base: str) -> str:
    return (
        f'<header class="site-header"><div class="wrap header-inner">'
        f'<a class="logo" href="{base}"><img src="{base}assets/images/logo-branca.png" alt="DEMELLO Engenharia" width="760" height="220"></a>'
        f'<button class="nav-toggle" aria-label="Abrir menu" aria-expanded="false" aria-controls="site-nav">Menu</button>'
        f'<nav class="nav" id="site-nav" aria-label="Principal">'
        f'<a href="{base}">Início</a>'
        f'<a href="{base}servicos/">Serviços</a>'
        f'<a href="{base}experiencia-tecnica/">Portfólio</a>'
        f'<a href="{base}metodologia/">Como trabalhamos</a>'
        f'<a href="{base}contato/">Contato</a>'
        f'<a class="nav-build" href="{base}construir-ou-ampliar/">Construir ou reformar</a>'
        f'<a class="nav-budget" href="{base}orcamento/">Calcular estimativa</a>'
        f'<a class="nav-extra nav-whatsapp" href="https://wa.me/554498202552" target="_blank" rel="noopener">WhatsApp</a>'
        f'</nav></div></header>'
    )


def footer_html(base: str) -> str:
    return (
        f'<footer class="site-footer rodape"><div class="wrap rodape-grade">\n'
        f'<div class="rodape-marca"><img src="{base}assets/images/logo-branca.png" alt="DEMELLO Engenharia" width="230" height="67">'
        f'<p class="tag">projetos possíveis, planos reais</p>\n'
        f'<p class="legal">Marcos de Mello Silva Engenharia LTDA<br>CNPJ 65.613.230/0001-71<br>'
        f'CREA-PR PJ nº 92585<br>Responsável técnico: CREA-PR 146906/D</p></div>\n'
        f'<nav class="rodape-col" aria-label="Rodapé"><p class="t">Navegação</p>'
        f'<a href="{base}">Início</a>'
        f'<a href="{base}servicos/">Serviços</a>'
        f'<a href="{base}experiencia-tecnica/">Portfólio</a>'
        f'<a href="{base}metodologia/">Como trabalhamos</a>'
        f'<a href="{base}empresa/">Empresa</a>'
        f'<a href="{base}empresa/trajetoria-do-fundador.html">Trajetória do fundador</a>'
        f'<a href="{base}contato/">Contato</a>'
        f'<a href="{base}privacidade/">Privacidade</a></nav>\n'
        f'<div class="rodape-col"><p class="t">Contato</p>'
        f'<a href="mailto:marcos@demelloeng.com.br">marcos@demelloeng.com.br</a>'
        f'<a href="tel:+5544998202552">(44) 99820-2552</a>'
        f'<a href="https://wa.me/554498202552">WhatsApp</a>'
        f'<a href="https://www.instagram.com/demelloeng/" target="_blank" rel="noopener">Instagram</a>'
        f'<a href="https://www.facebook.com/demelloeng/" target="_blank" rel="noopener">Facebook</a>'
        f'<a href="https://www.linkedin.com/company/demello-engenharia/" target="_blank" rel="noopener">LinkedIn</a>'
        f'<a href="https://www.youtube.com/@demelloengenharia" target="_blank" rel="noopener">YouTube</a>'
        f'<a href="https://www.tiktok.com/@demello.eng" target="_blank" rel="noopener">TikTok</a>'
        f'<a href="https://x.com/demelloeng" target="_blank" rel="noopener">X</a>'
        f'<a href="https://www.threads.com/@demelloeng" target="_blank" rel="noopener">Threads</a></div>\n'
        f'<div class="rodape-col"><p class="t">Onde estamos</p>'
        f'<span>R. Pedro Ivo, 730, Centro</span>'
        f'<span>Curitiba/PR · CEP 80010-020</span>'
        f'<span>Atendimento em todo o Brasil</span></div>\n'
        f'</div><div class="wrap rodape-barra">'
        f'<p class="rodape-normas">Projetos conforme as normas técnicas da ABNT e do Corpo de Bombeiros do estado da obra. '
        f'Cada projeto entregue com ART registrada no CREA.<br>'
        f'NBR 6118 · 6120 · 6122 · 5626 · 8160 · 10844 · 15526 · 15575 · 9050 · ISO 19650</p>'
        f'<p>© 2026 Marcos de Mello Silva Engenharia LTDA</p>'
        f'<p class="sa-badge-wrap" style="margin:14px 0 0">'
        f'<a class="sa-badge" href="https://www.simpleanalytics.com?utm_source=demelloeng.com.br&amp;utm_content=badge" '
        f'referrerpolicy="origin" target="_blank">'
        f'<img src="/assets/images/simple-analytics-badge.svg" width="126" height="30" alt="Simple Analytics" loading="lazy"></a></p>'
        f'</div></footer>'
    )


def shell_html(base: str, title: str, description: str, canonical: str, jsonld: dict, main_html: str, sha_tabela: str) -> str:
    t = esc_attr(title)
    d = esc_attr(description)
    c = esc_attr(canonical)
    ld = json.dumps(jsonld, ensure_ascii=False, separators=(',', ':'))
    return (
        f'<!doctype html>\n'
        f'<html lang="pt-BR"><head>\n'
        f'<meta charset="utf-8">\n'
        f'<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        f'<title>{esc(title)}</title>\n'
        f'<meta name="description" content="{d}">\n'
        f'<meta name="theme-color" content="#26323e">\n'
        f'<!-- Gerado por scripts/gerar-guias-v01.py · Tabela de preços SHA-256 {sha_tabela} -->\n'
        f'<link rel="canonical" href="{c}">\n'
        f'<meta property="og:title" content="{t}">\n'
        f'<meta property="og:description" content="{d}">\n'
        f'<meta property="og:type" content="website">\n'
        f'<meta property="og:locale" content="pt_BR">\n'
        f'<meta property="og:url" content="{c}">\n'
        f'<meta property="og:image" content="{DOMINIO}/assets/images/logo.png">\n'
        f'<link rel="icon" href="{base}assets/images/favicon.png">\n'
        f'<link rel="preload" href="{base}assets/fonts/host-grotesk-var-latin.woff2" as="font" type="font/woff2" crossorigin>\n'
        f'<link rel="preload" href="{base}assets/fonts/barlow-400-latin.woff2" as="font" type="font/woff2" crossorigin>\n'
        f'<link rel="stylesheet" href="{base}assets/css/servicos-v02.css?v=7">\n'
        f'<link rel="stylesheet" href="{base}assets/css/rodape-v02.css?v=1">\n'
        f'<link rel="stylesheet" href="{base}assets/css/home-grafite-vidro-luz.css?v=20261204-v04">\n'
        f'<link rel="stylesheet" href="{base}assets/css/institucional-gvl.css?v=1">\n'
        f'<link rel="stylesheet" href="{base}assets/css/guias-v01.css?v=1">\n'
        f'<script type="application/ld+json">{ld}</script>\n'
        f'</head>\n'
        f'<body class="servicos-v02 guias-v01 gvl"><a class="skip" href="#conteudo">Pular para o conteúdo</a>\n'
        f'{header_html(base)}\n'
        f'<main id="conteudo">\n'
        f'{main_html}\n'
        f'</main>\n'
        f'{footer_html(base)}\n'
        f'<script src="{base}assets/js/nav.js" defer></script>\n'
        f'<script src="{base}assets/js/analytics-sink.js" defer></script>\n'
        f'<script src="{base}assets/js/contato-flutuante.js" defer></script>\n'
        f'<script src="{base}assets/js/meta-pixel.js" defer></script>\n'
        f'<script type="module" src="{base}assets/js/site-analytics.mjs"></script>\n'
        f'</body></html>\n'
    )


def render_hub(dados: dict, sha_tabela: str) -> str:
    hub = dados['hub']
    guias = dados['guias']
    base = '../'
    canonical = hub['url']
    cards = []
    item_list = []
    for pos, g in enumerate(guias, 1):
        href = f"./{g['slug']}/"
        full_url = f"{DOMINIO}/guias/{g['slug']}/"
        item_list.append({'@type': 'ListItem', 'position': pos, 'url': full_url, 'name': g['h1']})
        cards.append(
            f'<li class="guia-card">'
            f'<div><p class="guia-card-tag">{esc(g["eyebrow"])}</p>'
            f'<h2><a href="{href}">{esc(g["h1"])}</a></h2>'
            f'<p>{esc(g["resumo_card"])}</p></div>'
            f'<a class="guia-card-link" href="{href}">Ler guia completo →</a>'
            f'</li>'
        )
    jsonld = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'CollectionPage',
                '@id': f'{canonical}#collection',
                'url': canonical,
                'name': hub['title'],
                'description': hub['description'],
                'inLanguage': 'pt-BR',
                'publisher': {'@id': f'{DOMINIO}/#organization'},
                'mainEntity': {
                    '@type': 'ItemList',
                    'itemListElement': item_list,
                },
            },
            {
                '@type': 'BreadcrumbList',
                'itemListElement': [
                    {'@type': 'ListItem', 'position': 1, 'name': 'Início', 'item': f'{DOMINIO}/'},
                    {'@type': 'ListItem', 'position': 2, 'name': 'Guias técnicos', 'item': canonical},
                ],
            },
        ],
    }
    main_html = (
        f'<section class="guia-hero"><div class="gvl-aurora" aria-hidden="true"><span></span><span></span><span></span></div>'
        f'<div class="wrap">'
        f'<p class="guia-crumb"><a href="../">Início</a> / Guias técnicos</p>'
        f'<p class="guia-eyebrow">{esc(hub["eyebrow"])}</p>'
        f'<h1>{esc(hub["h1"])}</h1>'
        f'<p class="guia-lead">{esc(hub["lead"])}</p>'
        f'<p>{esc(hub["intro"])}</p>'
        f'<div class="guia-acoes">'
        f'<a class="acao acao-principal" href="../orcamento/?situacao=known&amp;servico=terraplanagem">Calcular estimativa de terraplanagem</a>'
        f'<a class="acao" href="../servicos/projeto-terraplanagem/">Ver página do serviço</a>'
        f'</div>'
        f'<p class="guia-micro">Sem compromisso · contato somente no final.</p>'
        f'</div></section>\n'
        f'<section class="guia-sec"><div class="wrap">'
        f'<ol class="guia-grade" role="list">\n' + '\n'.join(cards) + '\n</ol>'
        f'</div></section>\n'
        f'<section class="cta-final cta-band"><div class="wrap">'
        f'<h2>Precisa definir o projeto de terraplanagem do seu terreno?</h2>'
        f'<p class="lead">Simule a estimativa inicial com a área do terreno antes do contato ou converse com a DEMELLO sobre seu caso.</p>'
        f'<p>A estimativa exibida na calculadora não é proposta, contrato nem garantia de preço.</p>'
        f'<div class="guia-acoes">'
        f'<a class="acao acao-principal" href="../orcamento/?situacao=known&amp;servico=terraplanagem">Calcular estimativa de terraplanagem</a>'
        f'<a class="acao" href="../contato/">Falar com a DEMELLO</a>'
        f'</div>'
        f'<p class="guia-micro">Sem compromisso · contato somente no final.</p>'
        f'</div></section>'
    )
    return shell_html(base, hub['title'], hub['description'], canonical, jsonld, main_html, sha_tabela)


def render_guia(g: dict, todos: list[dict], dados: dict, valor_br: str, frase_piso: str, sha_tabela: str) -> str:
    base = '../../'
    canonical = f"{DOMINIO}/guias/{g['slug']}/"

    def sub(texto: str) -> str:
        return preencher_preco(texto, valor_br, frase_piso)

    resp_ps = '\n'.join(f'<p>{esc(sub(p))}</p>' for p in g['resposta_direta'])
    secoes_html = []
    for idx, sec in enumerate(g['secoes']):
        alt = ' guia-sec-alt' if idx % 2 == 1 else ''
        partes = [f'<h2>{esc(sub(sec["h2"]))}</h2>']
        for p in sec.get('paragrafos', []):
            partes.append(f'<p>{esc(sub(p))}</p>')
        if sec.get('lista'):
            itens = ''.join(f'<li>{esc(sub(it))}</li>' for it in sec['lista'])
            partes.append(f'<ul class="guia-lista">{itens}</ul>')
        if sec.get('nota'):
            partes.append(f'<p class="guia-nota">{esc(sub(sec["nota"]))}</p>')
        secoes_html.append(f'<section class="guia-sec{alt}"><div class="wrap">' + '\n'.join(partes) + '</div></section>')

    howto_html = ''
    howto_node = None
    if g.get('howto'):
        ht = g['howto']
        passos_li = []
        steps_ld = []
        for pos, passo in enumerate(ht['passos'], 1):
            num = f'{pos:02d}'
            passos_li.append(
                f'<li class="guia-passo"><span class="guia-passo-num" aria-hidden="true">{num}</span>'
                f'<h3>{esc(sub(passo["titulo"]))}</h3><p>{esc(sub(passo["texto"]))}</p></li>'
            )
            steps_ld.append({
                '@type': 'HowToStep',
                'position': pos,
                'name': sub(passo['titulo']),
                'text': sub(passo['texto']),
            })
        howto_html = (
            f'<section class="guia-sec guia-sec-alt"><div class="wrap">'
            f'<h2>{esc(sub(ht["nome"]))}</h2>'
            f'<p>{esc(sub(ht["descricao"]))}</p>'
            f'<ol class="guia-passos" role="list">\n' + '\n'.join(passos_li) + '\n</ol>'
            f'</div></section>'
        )
        howto_node = {
            '@type': 'HowTo',
            '@id': f'{canonical}#howto',
            'name': sub(ht['nome']),
            'description': sub(ht['descricao']),
            'inLanguage': 'pt-BR',
            'step': steps_ld,
        }

    faq_items_html = []
    faq_ld = []
    for idx, item in enumerate(g['faq']):
        q = sub(item['q'])
        a = sub(item['a'])
        open_attr = ' open' if idx == 0 else ''
        faq_items_html.append(f'<details class="rico-pergunta"{open_attr}><summary>{esc(q)}</summary><p>{esc(a)}</p></details>')
        faq_ld.append({
            '@type': 'Question',
            'name': q,
            'acceptedAnswer': {'@type': 'Answer', 'text': a},
        })

    relacionados = [o for o in todos if o['slug'] != g['slug']]
    rel_cards = '\n'.join(
        f'<li class="guia-card"><div><p class="guia-card-tag">{esc(o["eyebrow"])}</p>'
        f'<h3><a href="../{o["slug"]}/">{esc(o["h1"])}</a></h3>'
        f'<p>{esc(o["resumo_card"])}</p></div>'
        f'<a class="guia-card-link" href="../{o["slug"]}/">Ler guia →</a></li>'
        for o in relacionados
    )

    graph = [
        {
            '@type': 'Article',
            '@id': f'{canonical}#article',
            'mainEntityOfPage': canonical,
            'headline': g['h1'],
            'description': g['description'],
            'inLanguage': 'pt-BR',
            'datePublished': dados['data_publicacao'],
            'dateModified': dados['data_atualizacao'],
            'author': {'@id': f'{DOMINIO}/#marcos-de-mello-silva'},
            'publisher': {'@id': f'{DOMINIO}/#organization'},
            'about': [
                {'@type': 'Thing', 'name': 'Projeto de terraplanagem'},
                {'@type': 'Thing', 'name': 'Corte e aterro'},
                {'@type': 'Thing', 'name': 'Engenharia civil em BIM'},
            ],
        },
        {
            '@type': 'BreadcrumbList',
            'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'Início', 'item': f'{DOMINIO}/'},
                {'@type': 'ListItem', 'position': 2, 'name': 'Guias técnicos', 'item': f'{DOMINIO}/guias/'},
                {'@type': 'ListItem', 'position': 3, 'name': g['h1'], 'item': canonical},
            ],
        },
        {
            '@type': 'FAQPage',
            'mainEntity': faq_ld,
        },
    ]
    if howto_node:
        graph.append(howto_node)

    jsonld = {'@context': 'https://schema.org', '@graph': graph}
    main_html = (
        f'<section class="guia-hero"><div class="gvl-aurora" aria-hidden="true"><span></span><span></span><span></span></div>'
        f'<div class="wrap">'
        f'<p class="guia-crumb"><a href="../../">Início</a> / <a href="../">Guias técnicos</a> / {esc(g["eyebrow"])}</p>'
        f'<p class="guia-eyebrow">{esc(g["eyebrow"])}</p>'
        f'<h1>{esc(g["h1"])}</h1>'
        f'<p class="guia-meta">Autor técnico: <a href="../../empresa/trajetoria-do-fundador.html">Marcos de Mello Silva</a> '
        f'(Engenheiro Civil, CREA-PR 146906/D) · <a href="../../servicos/projeto-terraplanagem/">Projeto de terraplanagem</a></p>'
        f'<div class="guia-resposta">'
        f'<p class="guia-resposta-rotulo">Resposta direta</p>\n{resp_ps}\n'
        f'<div class="guia-acoes">'
        f'<a class="acao acao-principal" href="../../orcamento/?situacao=known&amp;servico=terraplanagem">Calcular estimativa de terraplanagem</a>'
        f'<a class="acao" href="../../servicos/projeto-terraplanagem/">Ver página do serviço</a>'
        f'</div>'
        f'<p class="guia-micro">Sem compromisso · contato somente no final.</p>'
        f'</div></div></section>\n'
        + '\n'.join(secoes_html) + '\n'
        + (howto_html + '\n' if howto_html else '')
        + f'<section class="guia-sec"><div class="wrap">'
        f'<h2>Experiência técnica documentada</h2>'
        f'<div class="guia-prova"><p>{esc(sub(g["prova_tecnica"]))}</p></div>'
        f'</div></section>\n'
        f'<section class="guia-sec guia-sec-alt"><div class="wrap">'
        f'<h2>Perguntas frequentes</h2>'
        f'<div class="guia-faq">\n' + '\n'.join(faq_items_html) + '\n</div>'
        f'</div></section>\n'
        f'<section class="guia-sec"><div class="wrap">'
        f'<h2>Outros guias de terraplanagem</h2>'
        f'<ul class="guia-grade" role="list">\n{rel_cards}\n</ul>'
        f'</div></section>\n'
        f'<section class="cta-final cta-band"><div class="wrap">'
        f'<h2>Próximo passo para o seu terreno</h2>'
        f'<p class="lead">Consulte a estimativa inicial do projeto de terraplanagem na calculadora com o serviço já selecionado.</p>'
        f'<p>A estimativa exibida na página não é proposta, contrato nem garantia de preço.</p>'
        f'<div class="guia-acoes">'
        f'<a class="acao acao-principal" href="../../orcamento/?situacao=known&amp;servico=terraplanagem">Calcular estimativa de terraplanagem</a>'
        f'<a class="acao" href="../../contato/">Falar com a DEMELLO</a>'
        f'</div>'
        f'<p class="guia-micro">Sem compromisso · contato somente no final.</p>'
        f'</div></section>'
    )
    return shell_html(base, g['title'], g['description'], canonical, jsonld, main_html, sha_tabela)


def gerar_mapa() -> dict[Path, bytes]:
    dados = json.loads(FONTE.read_text(encoding='utf-8'))
    valor_br, frase_piso, sha_tabela = preco_terraplanagem()
    saidas: dict[Path, bytes] = {}
    saidas[REPO / 'guias/index.html'] = render_hub(dados, sha_tabela).encode('utf-8')
    for g in dados['guias']:
        saidas[REPO / 'guias' / g['slug'] / 'index.html'] = render_guia(
            g, dados['guias'], dados, valor_br, frase_piso, sha_tabela
        ).encode('utf-8')
    return saidas


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('acao', nargs='?', default='gerar', choices=['gerar'])
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()
    esperados = gerar_mapa()
    if args.check:
        divergentes = [
            p.relative_to(REPO).as_posix()
            for p, conteudo in esperados.items()
            if not p.is_file() or p.read_bytes() != conteudo
        ]
        if divergentes:
            print('Guias desatualizados (rode scripts/gerar-guias-v01.py): ' + ', '.join(divergentes), file=sys.stderr)
            return 1
        print(f'OK: {len(esperados)} páginas em /guias/ sincronizadas com {FONTE.relative_to(REPO).as_posix()} e tabela de preços.')
        return 0
    for path, conteudo in esperados.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(conteudo)
        print(f'Gerado {path.relative_to(REPO).as_posix()} ({len(conteudo)} bytes)')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
