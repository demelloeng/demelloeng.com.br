#!/usr/bin/env python3
"""Trajetória do fundador no visual V02 com Grafite, vidro e luz: fonte versionada -> HTML LF; --check nunca escreve.

Sem rede ou dependências externas. A fonte é a página publicada até 10/12/2026, congelada byte a byte em
docs/arquivo/trajetoria-v02-20261210/. Deste arquivo saem, sem nenhuma alteração, os metadados do <head>
(título, descrição, canonical, Open Graph e o JSON-LD da Person) e todo o conteúdo do <main>. O gerador só
troca a moldura: menu e rodapé V02 (constantes do precedente Construir ou ampliar, sem executar sua CLI),
folhas V02 e a camada Grafite, vidro e luz. A única saída é empresa/trajetoria-do-fundador.html.
"""
from __future__ import annotations

import argparse
import hashlib
from pathlib import Path
import re
import runpy

REPO = Path(__file__).resolve().parent.parent
FONTE = REPO / 'docs/arquivo/trajetoria-v02-20261210/TRAJETORIA_FONTE_V01_20261210.html'
FONTE_SHA256 = '967478ae56115889ef6a1556c4843bd05671afd4841cfe6ecbfd3fb75662ae60'
SAIDA = REPO / 'empresa/trajetoria-do-fundador.html'
BASE = runpy.run_path(str(REPO / 'scripts/gerar-construir-ou-ampliar-v02.py'))
MENU = BASE['MENU'].replace(' aria-current="page"', '')
RODAPE = BASE['RODAPE']

# Estilo local: só as peças do "processo" (capa, movimentações, carimbos e anexos), traduzidas para o grafite.
# Tipografia, cabeçalho e rodapé vêm das folhas V02 e GVL. Vem depois delas: a chamada local vence a da Home.
STYLE = '''@font-face{font-family:"Special Elite";src:url("../assets/fonts/special-elite-latin.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}
.trajetoria-v02{--carimbo:#f97066;--f-stamp:"Special Elite",ui-monospace,monospace}
.trajetoria-v02 main{overflow-wrap:break-word}
.trajetoria-v02 .sec{padding:clamp(64px,8vw,104px) 0}
.trajetoria-v02 .sec-sm{padding:clamp(56px,6vw,88px) 0}
.trajetoria-v02 .bb{border-bottom:1px solid var(--line)}
.trajetoria-v02 .grid2{display:grid;grid-template-columns:1fr 1fr;gap:clamp(40px,5vw,80px)}
.trajetoria-v02 main .p{font-size:18px;line-height:1.6;margin:0}
.trajetoria-v02 main .eyebrow{margin:0 0 22px}
.trajetoria-v02 main .link-arrow{font-size:13px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;border-bottom:1px solid var(--acento);padding-bottom:3px;display:inline-block;text-decoration:none}
.trajetoria-v02 .doc-cover{position:relative;padding:clamp(28px,4vw,52px);border-radius:22px;border:1px solid var(--glass-line-hi);background:var(--glass),var(--glass-solid);box-shadow:var(--glass-shadow);-webkit-backdrop-filter:var(--glass-blur);backdrop-filter:var(--glass-blur)}
.trajetoria-v02 .doc-cover::before{content:"";position:absolute;inset:18px;border:1px dashed var(--line);border-radius:12px;pointer-events:none}
.trajetoria-v02 main .doc-field{font-family:var(--f-stamp);font-size:13px;color:var(--g-muted);text-transform:uppercase;letter-spacing:.06em;margin:0 0 4px}
.trajetoria-v02 main .doc-value{font-family:var(--f-display);font-size:clamp(18px,2vw,22px);font-weight:600;line-height:1.25;color:#fff;margin:0 0 22px}
.trajetoria-v02 main .stamp{display:inline-block;font-family:var(--f-stamp);color:var(--carimbo);border:2.5px solid var(--carimbo);padding:6px 14px;letter-spacing:.05em;text-transform:uppercase;font-size:12.5px;line-height:1.3;transform:rotate(-3deg);white-space:nowrap}
.trajetoria-v02 .docket{border-top:2px solid var(--ink)}
.trajetoria-v02 .docket-row{position:relative;display:grid;grid-template-columns:120px 1fr auto;gap:clamp(16px,3vw,36px);align-items:start;padding:clamp(28px,3.5vw,40px) 0;border-bottom:1px dashed var(--line)}
.trajetoria-v02 .docket-proto{font-family:var(--f-stamp);font-size:14px;line-height:1.5;color:var(--carimbo);padding-top:4px}
.trajetoria-v02 main .docket-body h2{font-size:clamp(22px,2.4vw,28px);line-height:1.2;margin:0 0 10px}
.trajetoria-v02 main .docket-body p{font-size:17.5px;line-height:1.6;margin:0}
.trajetoria-v02 .docket-stamp{align-self:center;justify-self:end}
.trajetoria-v02 .anexo{margin-top:22px;display:flex;flex-wrap:wrap;gap:16px}
.trajetoria-v02 .anexo figure{margin:0;width:168px;padding:8px 8px 26px;background:#eef2f6;border:1px solid var(--glass-line);box-shadow:0 18px 40px -18px #000}
.trajetoria-v02 .anexo figure:nth-child(odd){transform:rotate(-2deg)}
.trajetoria-v02 .anexo figure:nth-child(even){transform:rotate(2deg)}
.trajetoria-v02 .anexo img{width:100%;height:auto;display:block}
.trajetoria-v02 main .anexo figcaption{font-family:var(--f-stamp);font-size:10.5px;letter-spacing:.02em;color:#3d4f61;text-align:center;margin-top:8px}
.trajetoria-v02 .despacho{margin-top:56px;padding:clamp(28px,4vw,48px);text-align:center;border:3px double var(--carimbo);border-radius:6px}
.trajetoria-v02 main .despacho p{font-family:var(--f-stamp);font-size:clamp(16px,2vw,20px);line-height:1.5;letter-spacing:.03em;text-transform:uppercase;color:var(--carimbo);margin:0}
.trajetoria-v02 main .cta-band{display:grid;grid-template-columns:1fr auto;gap:clamp(32px,4vw,64px);align-items:center;padding:clamp(44px,6vw,72px);border-radius:32px;overflow:hidden;isolation:isolate;border:1px solid #9cc2ec55;box-shadow:0 60px 120px -50px #255280;background:radial-gradient(60% 120% at 0% 0%,#2d64a0 0%,transparent 60%),radial-gradient(50% 100% at 100% 100%,#9cc2ec44 0%,transparent 60%),linear-gradient(135deg,#255280 0%,#1c4168 60%,#18222d 100%)}
.trajetoria-v02 main .cta-band h2{font-size:clamp(30px,3.6vw,42px);line-height:1.15;max-width:16em;color:#fff}
.trajetoria-v02 main .cta-band .lead{font-size:clamp(18px,2vw,21px);line-height:1.58;color:#dbe5ef;margin:0}
.trajetoria-v02 main .btn{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:14px 32px;border-radius:14px;font-weight:600;white-space:nowrap;text-decoration:none}
.trajetoria-v02 main .btn-white{background:#fff;color:var(--g-blue-dark);border:1px solid #fff;box-shadow:0 14px 40px -12px #000}
.trajetoria-v02 main .btn-white:hover{background:var(--g-ice);color:var(--g-blue-dark)}
.trajetoria-v02 main .cta-band a:focus-visible{outline-color:#fff}
@media(max-width:900px){
.trajetoria-v02 .grid2,.trajetoria-v02 main .cta-band{grid-template-columns:1fr}
.trajetoria-v02 .docket-row{grid-template-columns:1fr;gap:12px}
.trajetoria-v02 .docket-stamp{justify-self:start}}
@media(max-width:700px){
.trajetoria-v02 main .cta-band{padding:44px 24px;border-radius:26px}
.trajetoria-v02 main .cta-band a{width:100%}}
@media(prefers-reduced-motion:reduce){.trajetoria-v02 *{transition:none!important;animation:none!important}}'''


def ler_fonte() -> str:
    """Recusa reescrita silenciosa: toda revisão da fonte exige arquivo novo e novo hash fixado aqui."""
    data = FONTE.read_bytes()
    if hashlib.sha256(data).hexdigest() != FONTE_SHA256:
        raise ValueError('Integridade da fonte da Trajetória divergente. Use a fonte aprovada, sem reescritas.')
    return data.decode('utf-8')


def partes(fonte: str) -> tuple[str, str, str]:
    """Metadados do <head>, JSON-LD e conteúdo do <main>, exatamente como na fonte."""
    meta = re.search(r'\n(<title>.*?<meta property="og:image" content="[^"]+">)\n', fonte, re.S)
    jsonld = re.findall(r'\n(<script type="application/ld\+json">.*?</script>)\n', fonte)
    main = re.findall(r'\n<main id="conteudo">\n(.*?)\n</main>\n', fonte, re.S)
    if not meta or len(jsonld) != 1 or len(main) != 1:
        raise ValueError('Estrutura da fonte fora da aprovada.')
    if '"@type":"Person"' not in jsonld[0] or 'Trajetória técnica do requerente' not in main[0]:
        raise ValueError('Fonte sem a Person ou sem o título aprovado.')
    return meta.group(1), jsonld[0], main[0]


def montar(fonte: str) -> str:
    meta, jsonld, main = partes(fonte)
    return f'''<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
<!-- Gerado por scripts/gerar-trajetoria-v02.py. Fonte: {FONTE.relative_to(REPO).as_posix()} (SHA-256 {FONTE_SHA256}). Metadados e conteúdo do main copiados sem alteração. Não editar HTML à mão. -->
<meta name="viewport" content="width=device-width,initial-scale=1">
{meta}
<link rel="icon" href="../assets/images/favicon.png">
<link rel="preload" href="../assets/fonts/host-grotesk-var-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../assets/fonts/barlow-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/css/servicos-v02.css?v=7">
<link rel="stylesheet" href="../assets/css/rodape-v02.css?v=1">
<link rel="stylesheet" href="../assets/css/home-grafite-vidro-luz.css?v=20261204-v04">
<link rel="stylesheet" href="../assets/css/institucional-gvl.css?v=1">
<style>{STYLE}</style>
{jsonld}
</head>
<body class="servicos-v02 trajetoria-v02 gvl"><a class="skip" href="#conteudo">Pular para o conteúdo</a>
<header class="site-header"><div class="wrap header-inner"><a class="logo" href="../"><img src="../assets/images/logo-branca.png" alt="DEMELLO Engenharia" width="760" height="220"></a><button class="nav-toggle" aria-label="Abrir menu" aria-expanded="false" aria-controls="site-nav">Menu</button><nav class="nav" id="site-nav" aria-label="Principal">{MENU}</nav></div></header>
<main id="conteudo">
{main}
</main>
{RODAPE}<script src="../assets/js/nav.js" defer></script>
<script src="../assets/js/analytics-sink.js" defer></script>
<script src="../assets/js/contato-flutuante.js" defer></script>
<script src="../assets/js/meta-pixel.js" defer></script>
<script type="module" src="../assets/js/site-analytics.mjs"></script>
</body></html>
'''


def verificar_ou_gravar(check: bool = False) -> int:
    content = montar(ler_fonte()).encode('utf-8')
    if check:
        if not SAIDA.is_file() or SAIDA.read_bytes() != content:
            print('DIVERGE: HTML não corresponde à fonte da Trajetória em LF; nenhum arquivo foi escrito.')
            return 1
        print('OK: fonte íntegra; metadados, JSON-LD e main fiéis; HTML LF; --check sem escrita.')
        return 0
    SAIDA.write_bytes(content)
    print('Gerado empresa/trajetoria-do-fundador.html a partir da fonte versionada.')
    return 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--check', action='store_true')
    raise SystemExit(verificar_ou_gravar(ap.parse_args().check))
