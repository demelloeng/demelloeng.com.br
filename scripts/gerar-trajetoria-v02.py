#!/usr/bin/env python3
"""Trajetória do fundador V02: texto V01 aprovado por Marcos -> HTML LF no visual "Grafite, vidro e luz".

Uso:
    python scripts/gerar-trajetoria-v02.py            # grava empresa/trajetoria-do-fundador.html
    python scripts/gerar-trajetoria-v02.py --check    # não grava; falha se o arquivo difere do que a fonte gera

Decisões de Marcos: gerador novo e título "requerente" igual (09/12/2026, decisão 3); texto reescrito com o
mesmo humor e o vídeo da trajetória (10/12/2026, decisões 1 a 7). A fonte é o texto aprovado, com SHA-256
fixado; mudar o texto exige versão nova da fonte e novo hash. O bloco do vídeo só entra quando houver o ID
do YouTube (VIDEO['youtube_id']): sem vídeo publicado, nada de link vazio.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import runpy
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
COPY = REPO / 'docs/arquivo/trajetoria-v02-20261210/COPY_TRAJETORIA_V01_20261210.md'
COPY_SHA256 = '63288dbb0fd35f9c5502f32f857eb601707811b20431501e2398f900f822617a'
TRANSCRICAO = REPO / 'docs/arquivo/trajetoria-v02-20261210/TRANSCRICAO_VIDEO_V02_20261210.md'
SAIDA = REPO / 'empresa/trajetoria-do-fundador.html'
URL = 'https://demelloeng.com.br/empresa/trajetoria-do-fundador.html'
TITULO = 'Trajetória do fundador | DEMELLO Engenharia'
DESCRICAO = 'Processo administrativo nº 010/2026 — trajetória técnica de Marcos de Mello Silva antes da DEMELLO Engenharia.'
OG_DESCRICAO = 'Processo administrativo nº 010/2026 — trajetória técnica de Marcos de Mello Silva.'

# Vídeo "Os autos". Publicar é ordem de Marcos; com o ID preenchido, o bloco entra na página.
VIDEO = {
    'youtube_id': 'JyULEB8npXs',
    'duracao': 'dois minutos e meio',
    'capa': '../assets/images/trajetoria-video-capa.webp',
    'capa_largura': 1280,
    'capa_altura': 720,
}

# Anexos: fotos já publicadas na Trajetória, em WebP de 480 px. Texto alternativo e legenda são os de antes.
ANEXOS = {
    'I': ('fundador-formatura-480.webp', 480, 478, 'Trote universitário com CIVIL escrito na testa, e foto de formatura com diploma da UEM', 'Anexo I — do trote ao diploma'),
    'II': ('fundador-obra-estaca-480.webp', 480, 360, 'Marcos de capacete em canteiro de obra, ao lado de perfuratriz de estacas', 'Anexo II — registro de campo'),
    'III': ('fundador-obra-grupo-480.webp', 480, 360, 'Marcos e equipe de capacete dentro de obra em estrutura de madeira', 'Anexo III — a turma da obra'),
    'IV': ('fundador-mangue-retrato-480.webp', 480, 589, 'Marcos de barco em meio a manguezal, sob céu azul', 'Anexo IV — em campo, sem sinal'),
    'V': ('fundador-mangue-casa-480.webp', 480, 360, 'Casa isolada às margens de manguezal alagado', 'Anexo V — o destino do projeto'),
    'VI': ('fundador-aldeia-480.webp', 480, 361, 'Marcos e equipe com cocar e arco-e-flecha indígenas, em visita a aldeia', 'Anexo VI — visita à aldeia'),
    'VII': ('fundador-trainee-480.webp', 480, 480, 'Turma de trainees sorrindo dentro do supermercado', 'Anexo VII — turma de trainees'),
    'VIII': ('fundador-mercado-480.webp', 417, 282, 'Marcos de crachá, de braços cruzados, na seção de hortifrúti do supermercado', 'Anexo VIII — turno na loja'),
    'IX': ('fundador-trelica-480.webp', 480, 476, 'Estrutura treliçada artesanal em canudos de bambu, montada sobre a mesa', 'Anexo IX — de volta às treliças'),
}
ROMANOS = ('I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX')

BASE = runpy.run_path(str(REPO / 'scripts/gerar-construir-ou-ampliar-v02.py'))
MENU = BASE['MENU'].replace(' aria-current="page"', '')
RODAPE = BASE['RODAPE']
# A Person é a mesma de antes: a Home e o Portfólio apontam para este @id.
PESSOA = {
    '@context': 'https://schema.org', '@type': 'Person', '@id': 'https://demelloeng.com.br/#marcos-de-mello-silva',
    'name': 'Marcos de Mello Silva', 'jobTitle': 'Engenheiro civil', 'worksFor': {'@id': 'https://demelloeng.com.br/#organization'},
    'hasCredential': {'@type': 'EducationalOccupationalCredential', 'credentialCategory': 'Registro profissional',
                      'identifier': 'CREA-PR 146906/D',
                      'recognizedBy': {'@type': 'Organization', 'name': 'Conselho Regional de Engenharia e Agronomia do Paraná'}},
    'knowsAbout': ['Projeto de arquitetura', 'Projeto estrutural', 'Projeto hidrossanitário', 'AVCB, PPCI/PSCIP e gás/GLP',
                   'Projeto de gás / GLP', 'Projeto de terraplanagem', 'Compatibilização BIM', 'Regularização de imóvel',
                   'Orçamento e cronograma'],
    'sameAs': ['https://www.linkedin.com/in/engmarcosmello'],
}


def esc(valor: str) -> str:
    return html.escape(valor, quote=False)


def secao(texto: str, titulo: str) -> str:
    m = re.search(rf'^## {re.escape(titulo)}\n(.*?)(?=^## |^---|\Z)', texto, re.S | re.M)
    if not m:
        raise ValueError(f'Seção ausente na fonte: {titulo}')
    return m.group(1).strip()


def campos(bloco: str) -> dict[str, str]:
    return {k: v.strip() for k, v in re.findall(r'^- \*\*([^*]+):\*\* (.+)$', bloco, re.M)}


def ler_copy(texto: str) -> dict:
    """Recusa reescrita silenciosa: toda revisão exige fonte versionada e novo hash."""
    if hashlib.sha256(texto.encode('utf-8')).hexdigest() != COPY_SHA256:
        raise ValueError('Integridade do texto V01 da Trajetória divergente.')
    capa = campos(secao(texto, 'Capa'))
    folhas = []
    for bloco in re.split(r'\n\s*\n', secao(texto, 'Movimentações processuais')):
        linhas = [l.strip() for l in bloco.strip().splitlines() if l.strip()]
        cab = re.fullmatch(r'\*\*Fl\. (\d{2}) · ([0-9–]+) · (.+)\*\*', linhas[0])
        if not cab or len(linhas) != 3:
            raise ValueError(f'Folha fora do formato: {linhas[:1]}')
        final = linhas[2]
        carimbo = re.search(r'Carimbo: \*\*(.+)\*\*$', final)
        if not carimbo:
            raise ValueError(f'Folha sem carimbo: Fl. {cab[1]}')
        anexos = []
        m = re.match(r'Anexos? ([IVX, e]+?)(?: \([^)]*\))?\. Carimbo', final)
        if m:
            anexos = [r for r in re.split(r', | e ', m[1]) if r]
            if any(r not in ANEXOS for r in anexos):
                raise ValueError(f'Anexo desconhecido na Fl. {cab[1]}: {anexos}')
        elif not final.startswith('Carimbo:'):
            raise ValueError(f'Linha final fora do formato na Fl. {cab[1]}')
        folhas.append({'n': cab[1], 'anos': cab[2], 'titulo': cab[3], 'texto': linhas[1],
                       'anexos': anexos, 'carimbo': carimbo[1]})
    if [f['n'] for f in folhas] != [f'{i:02d}' for i in range(1, 13)]:
        raise ValueError('As folhas precisam ir de Fl. 01 a Fl. 12, em ordem.')
    usados = [r for f in folhas for r in f['anexos']]
    if usados != list(ROMANOS):
        raise ValueError(f'Os nove anexos aparecem uma vez cada, em ordem: {usados}')
    sentenca = secao(texto, 'Sentença')
    video = campos(secao(texto, 'Vídeo (bloco novo, depois da sentença)'))
    cta = [l.strip() for l in secao(texto, 'Chamada final (igual à de hoje)').splitlines() if l.strip()]
    if len(cta) != 3 or not cta[2].startswith('Botão: '):
        raise ValueError('Chamada final fora do formato.')
    return {'capa': capa, 'folhas': folhas, 'sentenca': sentenca, 'video': video,
            'cta': {'titulo': cta[0], 'texto': cta[1], 'botao': cta[2][len('Botão: '):]}}


def ler_transcricao() -> list[str]:
    if not TRANSCRICAO.is_file():
        raise ValueError('Vídeo com ID exige a transcrição versionada.')
    texto = TRANSCRICAO.read_bytes().decode('utf-8').replace('\r\n', '\n')
    return [p.strip() for p in re.split(r'\n\s*\n', texto.split('\n## Transcrição\n', 1)[1]) if p.strip()]


def figura(romano: str) -> str:
    arquivo, largura, altura, alt, legenda = ANEXOS[romano]
    return (f'<figure><img src="../assets/images/{arquivo}" width="{largura}" height="{altura}" loading="lazy" '
            f'decoding="async" alt="{html.escape(alt, quote=True)}"><figcaption>{esc(legenda)}</figcaption></figure>')


def bloco_video(v: dict) -> str:
    vid = VIDEO['youtube_id']
    if not vid:
        return ''
    if not re.fullmatch(r'[A-Za-z0-9_-]{11}', vid):
        raise ValueError('ID do YouTube inválido.')
    texto = v['Texto'].replace('[duração] minutos', VIDEO['duracao'])
    if '[' in texto:
        raise ValueError('Texto do vídeo com marcador não preenchido.')
    transcricao = ''.join(f'<p>{esc(p)}</p>' for p in ler_transcricao())
    return f'''<section class="tj-video wrap" data-block="founder-video" aria-labelledby="tj-video-titulo">
<h2 id="tj-video-titulo">{esc(v['Título'])}</h2>
<p>{esc(texto)}</p>
<div class="tj-player" data-youtube="{vid}">
<a class="tj-play" href="https://www.youtube.com/watch?v={vid}" aria-describedby="tj-video-aviso"><img src="{VIDEO['capa']}" width="{VIDEO['capa_largura']}" height="{VIDEO['capa_altura']}" loading="lazy" decoding="async" alt=""><span class="tj-play-rotulo">{esc(v['Botão da fachada'])}</span></a>
</div>
<p class="tj-aviso" id="tj-video-aviso">{esc(v['Aviso no botão'])}</p>
<details class="tj-transcricao"><summary>Ler a transcrição</summary><div>{transcricao}</div></details>
</section>
'''


def montar(texto_copy: str) -> str:
    c = ler_copy(texto_copy)
    capa = c['capa']
    folhas = []
    for f in c['folhas']:
        anexos = f'<div class="tj-anexos">{"".join(figura(r) for r in f["anexos"])}</div>' if f['anexos'] else ''
        folhas.append(f'''<li class="tj-folha" id="fl-{f['n']}">
<p class="tj-fl">Fl. {f['n']} <time>{esc(f['anos'])}</time></p>
<div class="tj-corpo"><h2>{esc(f['titulo'])}</h2><p>{esc(f['texto'])}</p>{anexos}</div>
<p class="tj-carimbo">{esc(f['carimbo'])}</p>
</li>''')
    video = bloco_video(c['video'])
    # Folhas: V02, pele GVL comum (commit 9b3c33a) e, por último, a da página (carimbos em Special Elite, decisão de 06/10/2026).
    return f'''<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
<!-- Gerado por scripts/gerar-trajetoria-v02.py. Fonte: {COPY.relative_to(REPO).as_posix()} (SHA-256 {COPY_SHA256}). Texto V01 aprovado por Marcos em 10/12/2026. Não editar HTML à mão. -->
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{TITULO}</title>
<meta name="description" content="{DESCRICAO}">
<meta name="theme-color" content="#26323e">
<link rel="canonical" href="{URL}">
<meta property="og:title" content="{TITULO}">
<meta property="og:description" content="{OG_DESCRICAO}">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:url" content="{URL}">
<meta property="og:image" content="https://demelloeng.com.br/assets/images/logo.png">
<link rel="icon" href="../assets/images/favicon.png">
<link rel="preload" href="../assets/fonts/host-grotesk-var-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../assets/fonts/barlow-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/css/servicos-v02.css?v=7">
<link rel="stylesheet" href="../assets/css/rodape-v02.css?v=1">
<link rel="stylesheet" href="../assets/css/home-grafite-vidro-luz.css?v=20261204-v04">
<link rel="stylesheet" href="../assets/css/institucional-gvl.css?v=1">
<link rel="stylesheet" href="../assets/css/trajetoria-gvl.css?v=1">
<script type="application/ld+json">{json.dumps(PESSOA, ensure_ascii=False, separators=(',', ':'))}</script>
</head>
<body class="servicos-v02 trajetoria-v02 gvl"><a class="skip" href="#conteudo">Pular para o conteúdo</a>
<header class="site-header"><div class="wrap header-inner"><a class="logo" href="../"><img src="../assets/images/logo-branca.png" alt="DEMELLO Engenharia" width="760" height="220"></a><button class="nav-toggle" aria-label="Abrir menu" aria-expanded="false" aria-controls="site-nav">Menu</button><nav class="nav" id="site-nav" aria-label="Principal">{MENU}</nav></div></header>
<main id="conteudo">
<section class="tj-capa wrap" data-block="case-cover" aria-labelledby="tj-titulo">
<p class="tj-voltar"><a href="./">← Empresa</a></p>
<div class="tj-autos">
<p class="tj-campo">{esc(capa['Campo'])}</p>
<p class="tj-numero">{esc(capa['Número'])}</p>
<p class="tj-campo">Assunto</p>
<h1 id="tj-titulo">{esc(capa['Assunto (H1)'])}</h1>
<dl class="tj-partes">
<div><dt class="tj-campo">Requerente</dt><dd>{esc(capa['Requerente'])}</dd></div>
<div><dt class="tj-campo">Órgão de origem</dt><dd>{esc(capa['Órgão de origem'])}</dd></div>
<div><dt class="tj-campo">Vara</dt><dd>{esc(capa['Vara'])}</dd></div>
</dl>
<p class="tj-abertura">{esc(capa['Abertura'])}</p>
<p class="tj-carimbo">{esc(capa['Carimbo'])}</p>
</div>
</section>
<section class="tj-movimentacoes wrap" data-block="case-docket" aria-labelledby="tj-movimentacoes">
<p class="eyebrow" id="tj-movimentacoes">Movimentações processuais</p>
<ol class="tj-folhas">
{chr(10).join(folhas)}
</ol>
</section>
<section class="tj-sentenca wrap" data-block="case-ruling" aria-label="Sentença">
<p>{esc(c['sentenca'])}</p>
</section>
{video}<section class="cta-final" data-block="final-cta" aria-labelledby="tj-cta-titulo"><div class="wrap">
<h2 id="tj-cta-titulo">{esc(c['cta']['titulo'])}</h2>
<p>{esc(c['cta']['texto'])}</p>
<div class="acoes"><a class="acao acao-principal" href="./">{esc(c['cta']['botao'])}</a></div>
</div></section>
</main>
{RODAPE}<script src="../assets/js/nav.js" defer></script>
<script src="../assets/js/analytics-sink.js" defer></script>
<script src="../assets/js/contato-flutuante.js" defer></script>
<script src="../assets/js/meta-pixel.js" defer></script>
<script type="module" src="../assets/js/site-analytics.mjs"></script>
{'<script type="module" src="../assets/js/trajetoria-video.mjs"></script>' + chr(10) if video else ''}</body></html>
'''


def verificar_ou_gravar(texto_copy: str, check: bool = False) -> int:
    conteudo = montar(texto_copy).encode('utf-8')
    if check:
        if not SAIDA.is_file() or SAIDA.read_bytes() != conteudo:
            print('DIVERGE: empresa/trajetoria-do-fundador.html não corresponde ao texto V01 em LF; nada foi escrito.')
            return 1
        print('OK: texto V01 íntegro; doze folhas, nove anexos e HTML LF fiel; --check sem escrita.')
        return 0
    SAIDA.write_bytes(conteudo)
    print('Gerado empresa/trajetoria-do-fundador.html a partir do texto V01 aprovado.')
    return 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()
    raise SystemExit(verificar_ou_gravar(COPY.read_bytes().decode('utf-8'), args.check))
