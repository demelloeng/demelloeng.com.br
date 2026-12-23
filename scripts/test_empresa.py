"""Contratos da Copy V01 aprovada da Empresa: fidelidade, links, SEO, medição e --check sem escrita."""
import hashlib
from html.parser import HTMLParser
import importlib.util
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / 'scripts/gerar-empresa-v02.py'
COPY = ROOT / 'docs/arquivo/empresa-v02-20261107/COPY_EMPRESA_V01_20261107.md'
# JSON-LD vigente (Onda 1, 23/12/2026): AboutPage conectado a #organization e #marcos-de-mello-silva + BreadcrumbList.
JSONLD = '{"@context":"https://schema.org","@graph":[{"@type":"AboutPage","@id":"https://demelloeng.com.br/empresa/#about","url":"https://demelloeng.com.br/empresa/","name":"Empresa | DEMELLO Engenharia","description":"Conheça a DEMELLO Engenharia: projetos e serviços de engenharia civil, responsabilidade técnica, sede em Curitiba e atendimento em todo o Brasil.","inLanguage":"pt-BR","mainEntity":{"@id":"https://demelloeng.com.br/#organization"},"about":{"@id":"https://demelloeng.com.br/#marcos-de-mello-silva"}},{"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Início","item":"https://demelloeng.com.br/"},{"@type":"ListItem","position":2,"name":"Empresa","item":"https://demelloeng.com.br/empresa/"}]}]}'
DESCRIPTION = ('Conheça a DEMELLO Engenharia: projetos e serviços de engenharia civil, '
               'responsabilidade técnica, sede em Curitiba e atendimento em todo o Brasil.')
# Botões aprovados por bloco: (rótulo, destino relativo à página, principal?).
BOTOES = {
    'company-hero': [('Conhecer nossos serviços', '../servicos/', False), ('Calcular estimativa', '../orcamento/', True)],
    'founder': [('Conhecer a trajetória do fundador', '../empresa/trajetoria-do-fundador.html', False)],
    'final-cta': [('Calcular estimativa', '../orcamento/', True), ('Falar com a DEMELLO', '../contato/', False)],
}


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.text = []
        self.hidden = False
        self.stack = []
        self.blocks = {}
        self.buttons = {}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag in ('script', 'style'):
            self.hidden = True
        if tag == 'section':
            self.stack.append(attrs.get('data-block'))
        if tag == 'a' and self.stack and 'acao' in attrs.get('class', '').split():
            self.buttons.setdefault(self.stack[-1], []).append([None, attrs['href'], 'acao-principal' in attrs['class'].split()])
            self.current = self.buttons[self.stack[-1]][-1]
        else:
            self.current = None if tag == 'a' else getattr(self, 'current', None)

    def handle_data(self, data):
        if not self.hidden:
            self.text.append(data)
            if getattr(self, 'current', None) is not None and self.current[0] is None:
                self.current[0] = data

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.hidden = False
        if tag == 'section':
            self.stack.pop()
        if tag == 'a':
            self.current = None
        if tag in ('p', 'h1', 'h2', 'h3', 'li', 'dt', 'dd', 'nav', 'div', 'section', 'footer', 'span'):
            self.text.append(' ')


def flat(text):
    return ' '.join(text.split())


class EmpresaTests(unittest.TestCase):
    def module(self):
        self.assertTrue(SCRIPT.is_file(), 'a página institucional precisa de gerador próprio')
        spec = importlib.util.spec_from_file_location('empresa', SCRIPT)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    def page(self):
        module = self.module()
        page = module.montar(COPY.read_text(encoding='utf-8'))
        parser = Page()
        parser.feed(page)
        return module, page, parser

    def test_fonte_aprovada_integral_deterministica_e_html_fiel(self):
        module, page, parser = self.page()
        source = COPY.read_text(encoding='utf-8')
        visible = flat(''.join(parser.text))
        for part in re.split(r'\n\s*\n', source):
            if part.startswith(('TITULO SEO:', 'DESCRICAO SEO:', '## BLOCO', '**Destino:')) or part.strip() == '---':
                continue
            part = re.sub(r'^\*\*[^*]+:\*\*\s*', '', part)
            part = re.sub(r'^### ', '', part)
            for piece in part.split(' — ', 1) if re.match(r'^0\d — ', part) else [part]:
                expected = piece.replace('serviços técnicos de Engenharia Civil', 'serviços de engenharia civil')
                self.assertIn(flat(expected), visible, piece)
        self.assertIn(
            '<p><a href="../experiencia-tecnica/">Acervo de Marcos de Mello Silva</a>: '
            '67.761,78 m² em projeto estrutural. São 60 ARTs, em 23 municípios do Paraná e de São Paulo.</p>',
            page,
        )
        for label in module.IDENTITY:
            self.assertIn(label, visible)
        self.assertIn(hashlib.sha256(COPY.read_bytes()).hexdigest(), page)
        self.assertEqual(hashlib.sha256(COPY.read_bytes()).hexdigest(), module.COPY_SHA256)
        self.assertEqual(page, module.montar(COPY.read_text(encoding='utf-8')))
        self.assertEqual(page.encode('utf-8'), module.SAIDA.read_bytes(), 'HTML em LF e fiel à fonte')
        self.assertNotIn('\r', page)

    def test_correcao_gramatical_aprovada_e_remocoes_editoriais(self):
        _, page, parser = self.page()
        visible = flat(''.join(parser.text))
        self.assertIn('Essas experiências em diferentes setores contribuíram para uma maneira de trabalhar '
                      'orientada por planejamento, análise técnica e atenção à execução prática das decisões.', visible)
        self.assertNotIn('Experiências em diferentes setores que contribuíram', visible)
        for removed in ('010/2026', 'A DEMELLO é nova', 'Processo nº', 'autos abertos', 'situação regular', 'Missão'):
            self.assertNotIn(removed, visible)

    def test_alteracao_omissao_e_link_nao_aprovado_falham_fechado_sem_reescrever(self):
        module = self.module()
        source = COPY.read_text(encoding='utf-8')
        before = module.SAIDA.read_bytes()
        variants = [source + '\nTexto inventado.\n', source.replace('Menos promessa.', 'Mais promessa.'),
                    source.replace('/orcamento/', '/contato/', 1), source.replace('## BLOCO 06', '## BLOCO 07'),
                    source.replace('Calcular estimativa', 'Fazer orçamento', 1), source.replace('**CNPJ:**', '**Cnpj:**')]
        for altered in variants:
            with self.subTest(altered=altered[-24:]), self.assertRaises(ValueError):
                module.montar(altered)
        self.assertEqual(before, module.SAIDA.read_bytes())

    def test_estrutura_seis_blocos_botoes_aprovados_e_identidade(self):
        _, page, parser = self.page()
        ids = [attrs['id'] for _, attrs in parser.tags if 'id' in attrs]
        self.assertEqual(len(ids), len(set(ids)))
        tags = [tag for tag, _ in parser.tags]
        self.assertEqual((tags.count('h1'), tags.count('h2'), tags.count('h3')), (1, 5, 3))
        sections = [attrs for tag, attrs in parser.tags if tag == 'section']
        self.assertEqual([s['data-block'] for s in sections], ['company-hero', 'way-of-thinking', 'commitments',
                         'institutional-identity', 'founder', 'final-cta'])
        for section in sections:
            self.assertIn(section['aria-labelledby'], ids)
        self.assertEqual(parser.buttons, {k: [list(b) for b in v] for k, v in BOTOES.items()})
        # Uma só rota para a trajetória do fundador dentro de main.
        main = re.search(r'<main.*?</main>', page, re.S).group()
        self.assertEqual(main.count('trajetoria-do-fundador.html'), 1)
        self.assertEqual((tags.count('dl'), tags.count('dt'), tags.count('dd'), tags.count('ol')), (1, 9, 9, 1))
        for needle in ('Marcos de Mello Silva Engenharia LTDA', '65.613.230/0001-71', 'CREA-PR PJ nº 92585', 'CREA-PR nº 146906/D'):
            self.assertIn(needle, main)
        # Medição de contato fica no menu e no rodapé: o corpo não traz wa.me, tel: nem mailto:.
        for scheme in ('wa.me', 'tel:', 'mailto:'):
            self.assertNotIn(scheme, main)
        self.assertNotIn('<form', page)
        # Logo oficial colorida: uma só vez, no Bloco 04, sobre fundo claro; a branca fica no cabeçalho e no rodapé.
        images = re.findall(r'<img\b[^>]*>', main)
        self.assertEqual(len(images), 1)
        self.assertIn('src="../assets/images/logo.png"', images[0])
        self.assertIn('alt="Logo da DEMELLO Engenharia"', images[0])
        identity = re.search(r'<section class="identidade".*?</section>', main, re.S).group()
        self.assertIn(images[0], identity)
        self.assertEqual(page.count('assets/images/logo.png"'), 2, 'logo.png: og:image e o corpo')
        self.assertEqual(page.count('assets/images/logo-branca.png'), 2, 'logo branca: cabeçalho e rodapé')
        self.assertNotIn('logo-oficial', page)
        self.assertIn('.identidade{background:var(--pale)', page)

    def test_links_e_recursos_locais_resolvem_e_sem_overflow_declarado(self):
        _, page, parser = self.page()
        ids = [attrs['id'] for _, attrs in parser.tags if 'id' in attrs]
        for tag, attrs in parser.tags:
            for key in ('href', 'src'):
                target = attrs.get(key, '')
                url = urlsplit(target)
                if url.scheme or url.netloc:
                    continue
                if not url.path:
                    if url.fragment:
                        self.assertIn(url.fragment, ids)
                    continue
                path = ROOT / url.path.lstrip('/') if url.path.startswith('/') else ROOT / 'empresa' / url.path
                if path.is_dir():
                    path /= 'index.html'
                self.assertTrue(path.is_file(), f'{tag}: destino local ausente {target}')
        self.assertIn('body class="servicos-v02 empresa-v02 gvl"', page)
        self.assertIn('assets/css/institucional-gvl.css', page)
        self.assertIn('@media(max-width:760px)', page)
        self.assertIn('overflow-wrap:break-word', page)

    def test_metadados_seo_e_scripts_de_medicao_preservados(self):
        _, page, parser = self.page()
        self.assertIn('<title>Empresa | DEMELLO Engenharia</title>', page)
        self.assertIn(f'<meta name="description" content="{DESCRIPTION}">', page)
        self.assertIn(f'property="og:description" content="{DESCRIPTION}"', page)
        self.assertIn('rel="canonical" href="https://demelloeng.com.br/empresa/"', page)
        self.assertEqual(page.count('property="og:url" content="https://demelloeng.com.br/empresa/"'), 1)
        self.assertIn('property="og:image" content="https://demelloeng.com.br/assets/images/logo.png"', page)
        self.assertIn(f'<script type="application/ld+json">{JSONLD}</script>', page)
        scripts = [attrs for tag, attrs in parser.tags if tag == 'script']
        self.assertEqual([attrs.get('src') for attrs in scripts], [None, '../assets/js/nav.js',
                         '../assets/js/analytics-sink.js', '../assets/js/contato-flutuante.js', '../assets/js/meta-pixel.js',
                         '../assets/js/site-analytics.mjs'])
        self.assertEqual(scripts[0].get('type'), 'application/ld+json')
        self.assertEqual(scripts[5].get('type'), 'module')
        self.assertNotIn('unpkg', page.lower())

    def _componentes_globais(self, page, base):
        # WhatsApp: exatamente um script, no caminho da página, depois do coletor e antes do pixel.
        fab = base + 'assets/js/contato-flutuante.js'
        self.assertEqual(page.count('contato-flutuante.js'), 1, 'WhatsApp ausente ou duplicado')
        self.assertEqual(page.count('<script src="' + fab + '" defer></script>'), 1, 'caminho do WhatsApp incorreto')
        self.assertLess(page.index('analytics-sink.js'), page.index('contato-flutuante.js'))
        self.assertLess(page.index('contato-flutuante.js'), page.index('meta-pixel.js'))
        self.assertTrue((ROOT / 'assets/js/contato-flutuante.js').is_file())
        # Badge oficial do Simple Analytics: uma vez, no rodape, com a imagem local, o link e o alt vigentes.
        badge = '<a class="sa-badge" href="https://www.simpleanalytics.com?utm_source=demelloeng.com.br&amp;utm_content=badge" referrerpolicy="origin" target="_blank"><img src="/assets/images/simple-analytics-badge.svg" width="126" height="30" alt="Simple Analytics" loading="lazy"></a>'
        self.assertEqual(page.count('simple-analytics-badge.svg'), 1, 'badge ausente ou duplicada')
        self.assertEqual(page.count(badge), 1, 'marcacao da badge divergente')
        self.assertLess(page.index('<footer'), page.index(badge))
        self.assertLess(page.index(badge), page.index('</footer>'))
        self.assertTrue((ROOT / 'assets/images/simple-analytics-badge.svg').is_file())

    def test_componentes_globais_v04_whatsapp_e_badge_uma_unica_vez(self):
        _, page, _ = self.page()
        self._componentes_globais(page, '../')

    def test_cabecalho_menu_e_rodape_v02_reutilizados(self):
        _, page, _ = self.page()
        precedent = (ROOT / 'metodologia/index.html').read_text(encoding='utf-8')
        for tag in ('header', 'footer'):
            pattern = rf'<{tag}\b.*?</{tag}>'
            expected = re.search(pattern, precedent, re.S).group().replace(' aria-current="page"', '')
            self.assertEqual(re.search(pattern, page, re.S).group(), expected)
        self.assertIn('class="skip" href="#conteudo"', page)
        self.assertIn('href="../empresa/">Empresa</a>', page)

    def test_check_recusa_saida_antiga_ausente_e_crlf_sem_escrever(self):
        module, page, _ = self.page()
        source = COPY.read_text(encoding='utf-8')
        with tempfile.TemporaryDirectory(prefix='empresa-test-', dir=ROOT.parent) as tmp:
            module.SAIDA = Path(tmp) / 'index.html'
            self.assertEqual(module.verificar_ou_gravar(source, check=True), 1)
            self.assertFalse(module.SAIDA.exists())
            for content in (b'stale\r\n', page.replace('\n', '\r\n').encode()):
                module.SAIDA.write_bytes(content)
                before = (content, module.SAIDA.stat().st_mtime_ns)
                self.assertEqual(module.verificar_ou_gravar(source, check=True), 1)
                self.assertEqual(before, (module.SAIDA.read_bytes(), module.SAIDA.stat().st_mtime_ns))
            self.assertEqual(module.verificar_ou_gravar(source), 0)
            self.assertEqual(module.SAIDA.read_bytes(), page.encode())
            self.assertEqual(module.verificar_ou_gravar(source, check=True), 0)

    def test_cli_check_nunca_escreve_em_nenhuma_pagina(self):
        self.module()
        pages = list(ROOT.glob('**/*.html'))
        before = {path: (path.read_bytes(), path.stat().st_mtime_ns) for path in pages}
        result = subprocess.run([sys.executable, '-B', str(SCRIPT), '--check'], capture_output=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(before, {path: (path.read_bytes(), path.stat().st_mtime_ns) for path in pages})


if __name__ == '__main__':
    unittest.main()
