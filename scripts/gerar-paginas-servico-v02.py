#!/usr/bin/env python3
"""Gera as páginas /servicos/<slug>/ no visual da Home V02.

Fluxo (decisão 77 do Doc03): copy central -> gerador HTML -> validação local.

  1. `extrair`  lê o HTML atual da página (visual antigo) e grava o texto, sem
                alterar nenhum caractere, em docs/arquivo/paginas-servico-v02/<slug>.json.
                Só roda uma vez por página; depois o JSON é a fonte de texto.
  2. `gerar`    lê o JSON e regenera servicos/<slug>/index.html no visual V02.

Uso:
  python scripts/gerar-paginas-servico-v02.py extrair projeto-estrutural
  python scripts/gerar-paginas-servico-v02.py gerar   projeto-estrutural
  python scripts/gerar-paginas-servico-v02.py extrair --todas
  python scripts/gerar-paginas-servico-v02.py gerar   --todas

Sem dependências externas. Não toca em nenhum outro arquivo além do JSON e do index.html da página.
"""
import hashlib
import html
import json
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

from seo_servicos import AREA_LOCAL, TITULOS_SEO

REPO = Path(__file__).resolve().parent.parent
DOCS = REPO / 'docs/arquivo/paginas-servico-v02'
SERVICOS = REPO / 'servicos'
SLUGS = [
    'projeto-arquitetura', 'projeto-estrutural', 'projeto-hidrossanitario',
    'projeto-prevencao-incendio', 'projeto-gas-glp', 'projeto-terraplanagem',
    'compatibilizacao-bim', 'regularizacao', 'orcamento-tecnico',
]
S = re.S


# --------------------------------------------------------------------- extrair
def extrair(slug):
    html = (SERVICOS / slug / 'index.html').read_text(encoding='utf-8')
    if 'class="servico-v02"' in html or 'servico-pagina-v02' in html:
        sys.exit(f'{slug}: a página já está no visual V02; extrair precisa do HTML antigo (git show).')

    def um(padrao, texto=html):
        m = re.search(padrao, texto, S)
        assert m, f'{slug}: não achei {padrao}'
        return m.group(1)

    head = um(r'<head>(.*?)</head>')
    jsonld = um(r'(<script type="application/ld\+json">.*?</script>)', head)

    hero = um(r'<section class="white bb" data-block="service-hero">(.*?)</section>')
    cta_href = um(r'<a class="btn-cta" href="([^"]+)"', hero)
    cta_label = um(r'<a class="btn-cta"[^>]*>(.*?)<svg', hero)
    cta_micro = um(r'<p class="cta-micro">(.*?)</p>', hero)
    intro = um(r'<div class="svc-intro">(.*?)</div>', hero)

    corpo = um(r'<section class="sec-sm">(.*?)</section>')
    final = um(r'<section class="white bt sec-sm">(.*?)</section>')

    def blocos(texto):
        saida = []
        partes = texto.split('<div class="svc-block">')[1:]
        for parte in partes:
            titulo = um(r'<h2>(.*?)</h2>', parte)
            itens = []
            pos = 0
            padrao = re.compile(
                r'<div class="note"><p>(?P<note>.*?)</p></div>'
                r'|<div class="benefits">(?P<benefits>.*?)</div>\s*</div>'
                r'|<ol class="how">(?P<how>.*?)</ol>'
                r'|<ul class="svc-list">(?P<ul>.*?)</ul>'
                r'|<p>(?P<p>.*?)</p>', S)
            resto = parte.split('</h2>', 1)[1]
            # a CTA do bloco final não é texto; trata separado
            resto = re.sub(r'<div class="cta-line">.*?</p></div>', '', resto, flags=S)
            for m in padrao.finditer(resto):
                if m.group('note') is not None:
                    itens.append({'tipo': 'nota', 'texto': m.group('note')})
                elif m.group('benefits') is not None:
                    pares = re.findall(r'<h3>(.*?)</h3><p>(.*?)</p>', m.group('benefits'), S)
                    itens.append({'tipo': 'beneficios', 'itens': [{'titulo': a, 'texto': b} for a, b in pares]})
                elif m.group('how') is not None:
                    pares = re.findall(r'<li><h3>(.*?)</h3><p>(.*?)</p></li>', m.group('how'), S)
                    itens.append({'tipo': 'passos', 'itens': [{'titulo': a, 'texto': b} for a, b in pares]})
                elif m.group('ul') is not None:
                    itens.append({'tipo': 'lista', 'itens': re.findall(r'<li>(.*?)</li>', m.group('ul'), S)})
                else:
                    itens.append({'tipo': 'paragrafo', 'texto': m.group('p')})
            saida.append({'titulo': titulo, 'conteudo': itens})
        return saida

    dados = {
        'slug': slug,
        'titulo_pagina': um(r'<title>(.*?)</title>', head),
        'descricao': um(r'<meta name="description" content="([^"]*)"', head),
        'jsonld': jsonld,
        'h1': um(r'<h1 class="h1">(.*?)</h1>', hero),
        'chamada': um(r'<p class="svc-headline">(.*?)</p>', hero),
        'introducao': re.findall(r'<p>(.*?)</p>', intro, S),
        'cta': {'href': cta_href, 'rotulo': cta_label.strip(), 'micro': cta_micro},
        'blocos': blocos(corpo),
        'proximo_passo': blocos(final),
    }
    DOCS.mkdir(parents=True, exist_ok=True)
    (DOCS / f'{slug}.json').write_text(json.dumps(dados, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{slug}: extraído ({len(dados["blocos"])} blocos + próximo passo)')


AREAS_LOCAIS = [
    {'@type': 'City', 'name': 'Curitiba'},
    {'@type': 'State', 'name': 'Paraná'},
    {'@type': 'Country', 'name': 'Brasil'},
]
PERGUNTA = re.compile(
    r'<details class="rico-pergunta"[^>]*><summary>(.*?)</summary>(.*?)</details>', re.S
)


def texto_visivel(fragmento):
    texto = ' '.join(html.unescape(re.sub('<[^>]*>', ' ', fragmento)).split())
    # A tag vira espaço para não grudar palavras; a pontuação logo depois de um link volta a colar.
    return re.sub(r' ([,.;:!?])', r'\1', texto)


def schema_servico(jsonld, principal, slug):
    graph = json.loads(re.search(r'<script[^>]*>(.*?)</script>', jsonld, re.S).group(1))
    service = next((node for node in graph['@graph'] if node.get('@type') == 'Service'), None)
    if service is not None and slug in AREA_LOCAL:  # área atendida Curitiba, Paraná e Brasil (seo_servicos.AREA_LOCAL)
        service['areaServed'] = AREAS_LOCAIS
    if service is not None and slug == 'projeto-terraplanagem':
        preco = precos()[slug]
        service['knowsAbout'] = [
            'Projeto de terraplanagem', 'Corte e aterro', 'Platô', 'Cubagem de terraplanagem',
            'Taludes e contenções', 'Drenagem pluvial', 'Loteamento', 'BIM',
        ]
        service['offers'] = {
            '@type': 'Offer',
            'url': 'https://demelloeng.com.br/orcamento/?situacao=known&servico=terraplanagem',
            'priceCurrency': 'BRL',
            'priceSpecification': {
                '@type': 'UnitPriceSpecification',
                'minPrice': preco['valor'],
                'priceCurrency': 'BRL',
                'unitText': f"m² de {preco['base_m2']}",
            },
        }
    perguntas = [
        {'@type': 'Question', 'name': texto_visivel(pergunta),
         'acceptedAnswer': {'@type': 'Answer', 'text': texto_visivel(resposta)}}
        for pergunta, resposta in PERGUNTA.findall(principal)
    ]
    if perguntas:
        graph['@graph'].append({'@type': 'FAQPage', 'mainEntity': perguntas})
    schema = json.dumps(graph, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return f'<script type="application/ld+json">{schema}</script>'


MOTOR = REPO / 'orcamento-src/src/pricing/pricing-table.v2.json'
NOVAS_PERGUNTAS = {
    'projeto-gas-glp': 'Quanto custa um projeto de gás/GLP?',
    'compatibilizacao-bim': 'Quanto custa a compatibilização BIM?',
}
TERRAPLANAGEM_CALCULADORA = '../../orcamento/?situacao=known&amp;servico=terraplanagem'


@lru_cache(maxsize=1)
def precos():
    saida = subprocess.check_output(['node', str(REPO / 'scripts/precos-servicos.mjs')],
                                    cwd=REPO, encoding='utf-8')
    return json.loads(saida)


def publicar_preco(slug, copia, cta_original):
    blocos = copia['blocos_novos']
    if slug == 'projeto-gas-glp':
        blocos['perguntas'] = {'titulo': 'Perguntas', 'conteudo': [{'tipo': 'perguntas', 'itens': []}]}
        copia['ordem'].append('perguntas')
    perguntas = next(item['itens'] for item in blocos['perguntas']['conteudo']
                    if item['tipo'] == 'perguntas')
    if slug in NOVAS_PERGUNTAS:
        pergunta = {'pergunta': NOVAS_PERGUNTAS[slug]}
        perguntas.append(pergunta)
    else:
        pergunta, = [item for item in perguntas if 'quanto custa' in item['pergunta'].casefold()]
    preco = precos()[slug]
    valor = preco['valor'].replace('.', ',')
    href = TERRAPLANAGEM_CALCULADORA if slug == 'projeto-terraplanagem' else copia['cta'].get('href', cta_original)
    frase = f'A estimativa aparece na <a href="{href}">calculadora</a>, antes do contato.'
    resposta = (f"A partir de R$ {valor} por m² de {preco['base_m2']}. "
                f"O valor do seu caso depende da área, do tipo de obra e do nível contratado. {frase}")
    if slug == 'projeto-terraplanagem':
        # Copy V04 (20/12/2026): a pergunta é o preço do projeto; o preço abre a resposta e a execução vem depois.
        execucao = pergunta['resposta'].split('</p><p>', 1)[0]
        resposta = resposta + '</p><p>' + execucao
    pergunta['resposta'] = resposta


def gravar_ou_conferir(path, html, check):
    expected = html.encode('utf-8')
    if check:
        if not path.is_file() or path.read_bytes() != expected:
            sys.exit(f'{path.relative_to(REPO)} desatualizado: rode gerar --todas')
    else:
        path.parent.mkdir(exist_ok=True)
        path.write_bytes(expected)


# ----------------------------------------------------------------------- gerar
def gerar(slug, check=False):
    d = json.loads((DOCS / f'{slug}.json').read_text(encoding='utf-8'))
    caminho_copy = DOCS / f'{slug}.copy.json'
    copia = json.loads(caminho_copy.read_text(encoding='utf-8')) if caminho_copy.exists() else None
    if slug == 'projeto-gas-glp' and copia is None:
        from copy_pscip_glp import gas_copy
        copia = gas_copy(d)
    if copia:
        publicar_preco(slug, copia, d['cta']['href'])
        if slug in TITULOS_SEO:
            copia['titulo_pagina'] = TITULOS_SEO[slug]
    nome_servico = copia['nome_servico'] if copia else re.sub(r'\s*\|.*$', '', d['titulo_pagina'])

    # JSON-LD: preserva tudo; só o nome do breadcrumb acompanha o menu ("Serviços").
    jsonld = d['jsonld'].replace('"name":"Outros serviços"', '"name":"Serviços"')

    if copia:
        # copy nova aprovada: vale no lugar do texto antigo nos campos que ela traz;
        # blocos antigos que a ordem cita continuam como estão.
        q = lambda s: s.replace('"', '&quot;')
        jsonld = jsonld.replace(d['descricao'], copia['descricao'])
        d = {**d, 'titulo_pagina': q(copia['titulo_pagina']), 'descricao': q(copia['descricao']), 'h1': copia['h1'],
             'chamada': copia['chamada'], 'introducao': copia['introducao'],
             'cta': {**d['cta'], 'rotulo': copia['cta']['rotulo'], 'micro': copia['cta']['micro'], **({'href': copia['cta']['href']} if 'href' in copia['cta'] else {})}}
        for antigo, novo in copia.get('jsonld_nomes', {}).items():   # a página muda de nome (ex.: terraplenagem -> terraplanagem)
            jsonld = jsonld.replace(f'"name":"{antigo}"', f'"name":"{novo}"')

    nav = ''.join(
        f'<a href="../../{href}"' + (' aria-current="page"' if rotulo == 'Serviços' else '') + f'>{rotulo}</a>'
        for rotulo, href in [('Início', ''), ('Serviços', 'servicos/'), ('Portfólio', 'experiencia-tecnica/'),
                             ('Como trabalhamos', 'metodologia/'), ('Contato', 'contato/')])

    def figura_html(f):
        w = sorted(f['larguras'])
        h = round(f['altura_1600'] * w[-1] / 1600)
        srcset = ', '.join(f'../../assets/images/{f["base"]}-{x}.jpg {x}w' for x in w)
        return (f'<figure class="figura"><img src="../../assets/images/{f["base"]}-{w[-1]}.jpg" srcset="{srcset}" '
                f'sizes="(min-width:1190px) 860px, 100vw" width="{w[-1]}" height="{h}" alt="{f["alt"]}" loading="lazy">'
                f'<figcaption>{f["legenda"]}</figcaption></figure>')

    def bloco_html(b, interno=False):
        partes = []
        if copia and not interno:
            figs = [figura_html(f) for f in copia.get('figuras', {}).get(b['titulo'], [])]
            if figs:
                partes.append('<div class="figuras">' + ''.join(figs) + '</div>')
        for it in b['conteudo']:
            t = it['tipo']
            if t == 'paragrafo':
                partes.append(f'<p>{it["texto"]}</p>')
            elif t == 'lista':
                partes.append('<ul class="lista">' + ''.join(f'<li>{x}</li>' for x in it['itens']) + '</ul>')
            elif t == 'nota':
                partes.append(f'<p class="nota">{it["texto"]}</p>')
            elif t == 'beneficios':
                partes.append('<div class="beneficios">' + ''.join(
                    f'<div><h3>{x["titulo"]}</h3><p>{x["texto"]}</p></div>' for x in it['itens']) + '</div>')
            elif t == 'perguntas':
                partes.append('<div class="perguntas">' + ''.join(
                    f'<h3>{x["pergunta"]}</h3><p>{x["resposta"]}</p>' for x in it['itens']) + '</div>')
            elif t == 'passos':
                partes.append('<ol class="passos">' + ''.join(
                    f'<li><h3>{x["titulo"]}</h3><p>{x["texto"]}</p></li>' for x in it['itens']) + '</ol>')
        if interno:  # dentro de "Detalhes": sem nova caixa .wrap, títulos um nível abaixo
            return f'<div class="bloco bloco-interno"><h3>{b["titulo"]}</h3><div class="bloco-corpo">{"".join(partes)}</div></div>'
        return f'<section class="bloco wrap"><h2>{b["titulo"]}</h2><div class="bloco-corpo">{"".join(partes)}</div></section>'

    if copia:
        antigos = {b['titulo']: b for b in d['blocos']}

        def achar(chave):
            bloco = copia['blocos_novos'].get(chave) or antigos.get(chave)
            assert bloco, f'{slug}: bloco "{chave}" não existe nem na copy nova nem no texto antigo'
            return bloco

        partes_pagina = []
        detalhes_html = ''
        for item in copia['ordem']:
            if isinstance(item, dict):  # grupo dobrável: texto intacto, só fechado por padrão
                g = item['detalhes']
                internos = '\n'.join(bloco_html(achar(c), interno=True) for c in g['blocos'])
                detalhes_html = (f'<section class="bloco wrap detalhes"><details><summary><span class="det-rotulo">{g["titulo"]}</span>'
                                 f'<span class="det-conteudo">{g["resumo"]}</span></summary>{internos}</details></section>')
                partes_pagina.append(detalhes_html)
            else:
                partes_pagina.append(bloco_html(achar(item)))
        corpo = '\n'.join(partes_pagina)
        prox = {'titulo': copia['proximo_passo']['titulo']}
        prox_texto = ''.join(f'<p>{p}</p>' for p in copia['proximo_passo']['paragrafos'])
    else:
        corpo = '\n'.join(bloco_html(b) for b in d['blocos'])
        prox = d['proximo_passo'][0]
        prox_texto = ''.join(f'<p>{it["texto"]}</p>' for it in prox['conteudo'] if it['tipo'] == 'paragrafo')
    cta = d['cta']

    introducao = ''.join(f'<p>{p}</p>' for p in d['introducao'])
    rico = bool(copia and copia.get('layout') == 'rico')
    if rico and copia.get('perfil') in ('pscip-glp', 'gas-glp'):
        import layout_rico as L
        incendio = copia['perfil'] == 'pscip-glp'
        # Incêndio V03 (17/11/2026): motor comum em assets/js/maquetes/ com a casca do colégio; o markup V02 fica para reversão.
        markup = (DOCS / 'maquete-incendio-v03-markup.html').read_text(encoding='utf-8') if incendio else ''
        principal = L.frente_incendio(copia, d, markup, bloco_html) if incendio else L.frente_gas(copia, d, bloco_html)
        extra_head = '<link rel="stylesheet" href="../../assets/css/servico-rico-v02.css?v=6">\n<link rel="stylesheet" href="../../assets/css/servico-pscip-glp-v02.css?v=1">'
        extra_body = ''
        if incendio:
            extra_head += '\n<link rel="stylesheet" href="../../assets/css/maquete-3d.css?v=6">\n<link rel="stylesheet" href="../../assets/css/maquete-estrutura-3d.css?v=3">'
            extra_head += '\n<link rel="stylesheet" href="../../assets/css/maquete-v03.css?v=4">\n<link rel="stylesheet" href="../../assets/css/maquete-incendio-v03.css?v=1">\n<script type="importmap">{"imports":{"three":"../../assets/vendor/three/build/three.module.js","three/addons/":"../../assets/vendor/three/examples/jsm/"}}</script>'
            extra_body = '<script type="module" src="../../assets/js/maquetes/incendio.mjs?v=4"></script>'
        classe_body = 'servicos-v02 servico-pagina-v02 servico-rico-v02 servico-rico-' + copia['perfil']
        # Mantém os nós existentes e seus URLs; atualiza apenas rótulos editoriais.
        graph = json.loads(re.search(r'<script[^>]*>(.*?)</script>', jsonld, re.S).group(1))
        for node in graph.get('@graph', []):
            if node.get('@type') == 'Service':
                node['name'] = 'Projeto de prevenção contra incêndio' if incendio else nome_servico
                node['description'] = copia['descricao']
            if node.get('@type') == 'BreadcrumbList':
                node['itemListElement'][-1]['name'] = nome_servico
        jsonld = '<script type="application/ld+json">' + json.dumps(graph, ensure_ascii=False, separators=(',',':')).replace('<','\\u003c') + '</script>'
    elif rico and copia.get('perfil') == 'regularizacao':
        import layout_regularizacao as R
        principal = R.frente(copia, d, detalhes_html)
        extra_head = '<link rel="stylesheet" href="../../assets/css/servico-rico-v02.css?v=6">\n<link rel="stylesheet" href="../../assets/css/servico-regularizacao-v02.css?v=1">'
        extra_body = ''
        classe_body = 'servicos-v02 servico-pagina-v02 servico-rico-v02 servico-rico-regularizacao'
    elif rico and copia.get('perfil') == 'orcamento':
        import layout_orcamento as O
        principal = O.frente(copia, d, detalhes_html)
        extra_head = '<link rel="stylesheet" href="../../assets/css/servico-rico-v02.css?v=6">\n<link rel="stylesheet" href="../../assets/css/servico-orcamento-v02.css?v=1">'
        extra_body = ''
        classe_body = 'servicos-v02 servico-pagina-v02 servico-rico-v02 servico-rico-orcamento'
        # Mantém os nós e as URLs; o nome visível do serviço passa a ser o aprovado (decisão 75).
        graph = json.loads(re.search(r'<script[^>]*>(.*?)</script>', jsonld, re.S).group(1))
        for node in graph.get('@graph', []):
            if node.get('@type') == 'Service':
                node['name'] = nome_servico
                node['description'] = copia['descricao']
            if node.get('@type') == 'BreadcrumbList':
                node['itemListElement'][-1]['name'] = nome_servico
        jsonld = '<script type="application/ld+json">' + json.dumps(graph, ensure_ascii=False, separators=(',',':')).replace('<','\\u003c') + '</script>'
    elif rico and copia.get('perfil') == 'compatibilizacao':
        # Compatibilização BIM V02 (issue #15): o JSON-LD antigo é preservado; só a descrição acompanha a copy (acima).
        import layout_compatibilizacao as B
        principal = B.frente(copia, d)
        extra_head = '<link rel="stylesheet" href="../../assets/css/servico-rico-v02.css?v=6">\n<link rel="stylesheet" href="../../assets/css/servico-compatibilizacao-v02.css?v=1">'
        extra_body = ''
        classe_body = 'servicos-v02 servico-pagina-v02 servico-rico-v02 servico-rico-compatibilizacao'
    elif rico:
        import sys as _s
        _s.path.insert(0, str(Path(__file__).resolve().parent))
        import layout_rico as L
        nv, ant = copia['blocos_novos'], {b['titulo']: b for b in d['blocos']} if False else antigos
        t_dj = 'Experiência aplicada — CECM Djalma Marinho'
        figs = ''.join(figura_html(f) for f in copia.get('figuras', {}).get(t_dj, []))
        estrutura_pg = copia.get('perfil') in ('estrutura', 'hidro', 'infra')
        hidro_pg = copia.get('perfil') == 'hidro'
        infra_pg = copia.get('perfil') == 'infra'
        # Maquetes V03 (estrutural, hidrossanitária e, desde 17/11/2026, terraplanagem): motor comum em assets/js/maquetes/;
        # os markups antigos ficam para reversão (o da terraplanagem V5 é maquete-terraplanagem-markup.html).
        # Arquitetura V03 (17/11/2026): só a maquete muda (markup, CSS e script); os blocos da página continuam os mesmos.
        # O markup e o visualizador antigos (maquete-markup.html e maquete-3d.js) ficam para reversão.
        arq_pg = slug == 'projeto-arquitetura'
        maquete_html = (DOCS / ('maquete-terraplanagem-v03-markup.html' if infra_pg else 'maquete-hidro-v03-markup.html' if hidro_pg else 'maquete-estrutura-v03-markup.html' if estrutura_pg else 'maquete-arquitetura-v03-markup.html' if arq_pg else 'maquete-markup.html')).read_text(encoding='utf-8')
        meio = L.estrutura(nv['estrutura']) if estrutura_pg else L.prefeitura(nv['prefeitura'])
        prova_html = (L.prova_volume(nv.get('prova') or ant['Prova técnica']) if infra_pg else
                      L.prova(ant['Prova técnica'], 'de experiência técnica ' + ('hidrossanitária' if hidro_pg else 'estrutural') + ' documentada') if estrutura_pg else L.prova(ant['Prova técnica']))
        extra_hero = L.mezanino_link(nv['mezanino']) if estrutura_pg and 'mezanino' in nv else ''
        if estrutura_pg and 'mezanino' in nv:
            maquete_html = maquete_html.replace('<!--SOBRE-->', L.mezanino_painel(nv['mezanino'], d['cta']['href'], copia['cta']['rotulo']))
        principal = '\n'.join([L.hero(copia, d, maquete_html, acima_caixa=extra_hero), L.para_quem(nv['para_quem']), L.muda(nv['muda']), meio,
                               (L.faz(nv['faz'], L.DIAGRAMA_INFRA) if infra_pg else L.faz(nv['faz'])), L.perguntas(nv['perguntas']), prova_html,
                               L.djalma(nv['experiencia'] if estrutura_pg else ant[t_dj], '', copia.get('imprensa', [])), detalhes_html])
        importmap = '<script type="importmap">{"imports":{"three":"../../assets/vendor/three/build/three.module.js","three/addons/":"../../assets/vendor/three/examples/jsm/"}}</script>'
        base_css = '<link rel="stylesheet" href="../../assets/css/maquete-3d.css?v=6">\n<link rel="stylesheet" href="../../assets/css/servico-rico-v02.css?v=6">\n'
        if estrutura_pg:
            extra_head = (base_css + '<link rel="stylesheet" href="../../assets/css/maquete-estrutura-3d.css?v=3">\n'
                          '<link rel="stylesheet" href="../../assets/css/' + ('servico-infra-v02.css?v=1' if infra_pg else 'servico-hidro-v02.css?v=4' if hidro_pg else 'servico-estrutural-v02.css?v=6') + '">\n'
                          + '<link rel="stylesheet" href="../../assets/css/maquete-v03.css?v=4">\n'
                          + ('<link rel="stylesheet" href="../../assets/css/maquete-terraplanagem-v03.css?v=1">\n' if infra_pg else '') + importmap)
            extra_body = '<script type="module" src="../../assets/js/' + ('maquetes/terraplanagem.mjs?v=3' if infra_pg else 'maquetes/hidro.mjs?v=5' if hidro_pg else 'maquetes/estrutural.mjs?v=5') + '"></script>'
            classe_body = 'servicos-v02 servico-pagina-v02 servico-rico-v02 ' + ('servico-rico-infra' if infra_pg else 'servico-rico-hidro' if hidro_pg else 'servico-rico-estrutural')
        elif arq_pg:
            extra_head = (base_css + '<link rel="stylesheet" href="../../assets/css/maquete-estrutura-3d.css?v=3">\n'
                          '<link rel="stylesheet" href="../../assets/css/maquete-v03.css?v=4">\n'
                          '<link rel="stylesheet" href="../../assets/css/maquete-arquitetura-v03.css?v=3">\n' + importmap)
            extra_body = '<script type="module" src="../../assets/js/maquetes/arquitetura.mjs?v=4"></script>'
            classe_body = 'servicos-v02 servico-pagina-v02 servico-rico-v02'
        else:
            extra_head = base_css + importmap
            extra_body = '<script type="module" src="../../assets/js/maquete-3d.js"></script>'
            classe_body = 'servicos-v02 servico-pagina-v02 servico-rico-v02'
    else:
        principal = f'''<section class="hero wrap" data-block="service-hero"><div><p class="crumb"><a href="../">Serviços</a> / {nome_servico}</p><h1>{d['h1']}</h1></div><div class="hero-copy"><p class="chamada">{d['chamada']}</p>{introducao}<p class="cta-linha"><a class="cta" href="{cta['href']}">{cta['rotulo']} →</a></p><p class="micro">{cta['micro']}</p></div></section>
{corpo}'''
        extra_head = extra_body = ''
        classe_body = 'servicos-v02 servico-pagina-v02'

    preload_capa = ""
    if rico:
        aurora = '<div class="gvl-aurora" aria-hidden="true"><span></span><span></span><span></span></div>'
        principal = principal.replace('data-block="service-hero">', 'data-block="service-hero">' + aurora, 1)
        principal = re.sub(r'<section class="(?!rico-hero-fundo)([^"]+)"',
                           lambda m: '<section class="' + m[1] + ('' if 'wrap' in m[1].split() else ' wrap')
                           + '" data-servico-vidro', principal)
        principal = principal.replace('class="rico-caixa"', 'class="rico-caixa" data-servico-vidro', 1)
        capa = re.search(r'<img class="capa" src="([^"]+)"', principal)
        if capa:
            preload_capa = f'<link rel="preload" as="image" href="{capa[1]}" fetchpriority="high">\n'
            principal = principal.replace(capa[0], capa[0] + ' fetchpriority="high"', 1)
        classe_body += ' gvl'
        # Fontes da primeira tela, como na Home: sem preload o texto do LCP espera HTML, CSS e só então o woff2.
        preload_capa = ('<link rel="preload" href="../../assets/fonts/host-grotesk-var-latin.woff2" as="font" type="font/woff2" crossorigin>\n'
                        '<link rel="preload" href="../../assets/fonts/barlow-400-latin.woff2" as="font" type="font/woff2" crossorigin>\n'
                        + preload_capa)
    jsonld = schema_servico(jsonld, principal, slug)

    tabela_sha = hashlib.sha256(MOTOR.read_bytes()).hexdigest()

    pagina = f'''<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{d['titulo_pagina']}</title>
<meta name="description" content="{d['descricao']}">
<meta name="theme-color" content="#26323e">
<!-- Tabela de preços SHA-256 {tabela_sha} -->
<link rel="canonical" href="https://demelloeng.com.br/servicos/{slug}/">
<meta property="og:title" content="{d['titulo_pagina']}">
<meta property="og:description" content="{d['descricao']}">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:url" content="https://demelloeng.com.br/servicos/{slug}/">
<meta property="og:image" content="https://demelloeng.com.br/assets/images/logo.png">
{preload_capa}<link rel="icon" href="../../assets/images/favicon.png">
<link rel="stylesheet" href="../../assets/css/servicos-v02.css?v=7">
<link rel="stylesheet" href="../../assets/css/servico-pagina-v02.css?v=6">
{extra_head}
<link rel="stylesheet" href="../../assets/css/home-grafite-vidro-luz.css?v=2">
<link rel="stylesheet" href="../../assets/css/servicos-pagina-gvl.css?v=3">
{jsonld}
</head>
<body class="{classe_body}"><a class="skip" href="#conteudo">Pular para o conteúdo</a>
<header class="site-header"><div class="wrap header-inner"><a class="logo" href="../../"><img src="../../assets/images/logo-branca.png" alt="DEMELLO Engenharia" width="760" height="220"></a><button class="nav-toggle" aria-label="Abrir menu" aria-expanded="false" aria-controls="site-nav">Menu</button><nav class="nav" id="site-nav" aria-label="Principal">{nav}<a class="nav-build" href="../../construir-ou-ampliar/">Construir ou reformar</a><a class="nav-budget" href="../../orcamento/">Calcular estimativa</a><a class="nav-extra nav-whatsapp" href="https://wa.me/554498202552" target="_blank" rel="noopener">WhatsApp</a></nav></div></header>
<main id="conteudo">
{principal}
<section class="final-cta experience-section"><div class="wrap" data-servico-vidro><h2>{prox['titulo']}</h2>{prox_texto}<a class="cta gvl-neon" href="{cta['href']}"><span class="gvl-neon-t">{cta['rotulo']}</span><span class="gvl-neon-s">{cta['micro']}</span></a></div></section>
</main>
<footer class="site-footer rodape"><div class="wrap rodape-grade">
<div class="rodape-marca"><img src="../../assets/images/logo-branca.png" alt="DEMELLO Engenharia" width="230" height="67"><p class="tag">projetos possíveis, planos reais</p>
<p class="legal">Marcos de Mello Silva Engenharia LTDA<br>CNPJ 65.613.230/0001-71<br>CREA-PR PJ nº 92585<br>Responsável técnico: CREA-PR 146906/D</p></div>
<nav class="rodape-col" aria-label="Rodapé"><p class="t">Navegação</p><a href="../../">Início</a><a href="../">Serviços</a><a href="../../experiencia-tecnica/">Portfólio</a><a href="../../metodologia/">Como trabalhamos</a><a href="../../empresa/">Empresa</a><a href="../../empresa/trajetoria-do-fundador.html">Trajetória do fundador</a><a href="../../contato/">Contato</a><a href="../../privacidade/">Privacidade</a></nav>
<div class="rodape-col"><p class="t">Contato</p><a href="mailto:marcos@demelloeng.com.br">marcos@demelloeng.com.br</a><a href="tel:+5544998202552">(44) 99820-2552</a><a href="https://wa.me/554498202552">WhatsApp</a><a href="https://www.instagram.com/demelloeng/" target="_blank" rel="noopener">Instagram</a><a href="https://www.facebook.com/demelloeng/" target="_blank" rel="noopener">Facebook</a><a href="https://www.linkedin.com/company/demello-engenharia/" target="_blank" rel="noopener">LinkedIn</a><a href="https://www.youtube.com/@demelloengenharia" target="_blank" rel="noopener">YouTube</a><a href="https://www.tiktok.com/@demello.eng" target="_blank" rel="noopener">TikTok</a><a href="https://x.com/demelloeng" target="_blank" rel="noopener">X</a><a href="https://www.threads.com/@demelloeng" target="_blank" rel="noopener">Threads</a></div>
<div class="rodape-col"><p class="t">Onde estamos</p><span>R. Pedro Ivo, 730, Centro</span><span>Curitiba/PR · CEP 80010-020</span><span>Atendimento em todo o Brasil</span></div>
</div><div class="wrap rodape-barra"><p class="rodape-normas">Projetos conforme as normas técnicas da ABNT e do Corpo de Bombeiros do estado da obra. Cada projeto entregue com ART registrada no CREA.<br>NBR 6118 · 6120 · 6122 · 5626 · 8160 · 10844 · 15526 · 15575 · 9050 · ISO 19650</p><p>© 2026 Marcos de Mello Silva Engenharia LTDA</p><p class="sa-badge-wrap" style="margin:14px 0 0"><a class="sa-badge" href="https://www.simpleanalytics.com?utm_source=demelloeng.com.br&amp;utm_content=badge" referrerpolicy="origin" target="_blank"><img src="/assets/images/simple-analytics-badge.svg" width="126" height="30" alt="Simple Analytics" loading="lazy"></a></p></div></footer>
<script src="../../assets/js/nav.js" defer></script>
<script src="../../assets/js/analytics-sink.js" defer></script>
<script src="../../assets/js/contato-flutuante.js" defer></script>
<script src="../../assets/js/meta-pixel.js" defer></script>
<script type="module" src="../../assets/js/site-analytics.mjs"></script>
<script src="../../assets/js/home-grafite-vidro-luz.js" defer></script>
<script type="module" src="../../assets/js/servicos-pagina-gvl.mjs"></script>
{extra_body}
</body></html>
'''
    gravar_ou_conferir(SERVICOS / slug / 'index.html', pagina, check)
    if slug == 'projeto-terraplanagem':
        gerar_ponte_terraplanagem(check)
    if not check:
        print(f'{slug}: servicos/{slug}/index.html regenerado a partir de {slug}.json')



def gerar_ponte_terraplanagem(check=False):
    destino = 'projeto-terraplanagem'
    legado = destino.replace('planagem', 'plenagem')
    relativo = f'../{destino}/'
    ponte = f"""<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Projeto de terraplanagem | DEMELLO</title>
<link rel="canonical" href="https://demelloeng.com.br/servicos/{destino}/">
<script>location.replace("{relativo}" + location.search + location.hash);</script>
<noscript><meta http-equiv="refresh" content="0; url={relativo}"></noscript>
</head><body><p><a href="{relativo}">Abrir a página de projeto de terraplanagem</a></p></body></html>
"""
    gravar_ou_conferir(SERVICOS / legado / 'index.html', ponte, check)


if __name__ == '__main__':
    if sys.argv[1:] == ['--check']:
        for slug in SLUGS:
            gerar(slug, check=True)
        print('Páginas de serviço: geração e tabela de preços conferidas')
        sys.exit(0)
    if len(sys.argv) < 3 or sys.argv[1] not in ('extrair', 'gerar'):
        sys.exit(__doc__)
    alvo = SLUGS if sys.argv[2] == '--todas' else [sys.argv[2]]
    for s in alvo:
        assert s in SLUGS, f'slug desconhecido: {s}'
        (extrair if sys.argv[1] == 'extrair' else gerar)(s)
