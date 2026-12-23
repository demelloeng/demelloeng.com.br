import html
import json
import re
import subprocess
import sys
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITEMAP_NS = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
GUIDE_SLUGS = (
    'projeto-terraplanagem-a-distancia',
    'projeto-terraplanagem-plato-terreno',
    'quanto-custa-projeto-terraplanagem',
    'projeto-corte-e-aterro-online',
    'terraplanagem-e-drenagem-para-loteamento',
)


def structured_data(path: Path):
    return [
        json.loads(source)
        for source in re.findall(r'<script type="application/ld\+json">(.*?)</script>',
                                 path.read_text(encoding='utf-8'), re.S)
    ]


def text_of(fragment: str) -> str:
    text = ' '.join(html.unescape(re.sub('<[^>]*>', ' ', fragment)).split())
    return re.sub(r' ([,.;:!?])', r'\1', text)


class GuiasContracts(unittest.TestCase):
    def test_generator_matches_committed_html_and_pricing(self):
        subprocess.run([sys.executable, 'scripts/gerar-guias-v01.py', '--check'],
                       cwd=ROOT, check=True)

    def test_all_guides_are_in_sitemap_allowlist_and_llms(self):
        locs = {
            entry.findtext('s:loc', namespaces=SITEMAP_NS)
            for entry in ET.parse(ROOT / 'sitemap.xml').findall('s:url', SITEMAP_NS)
        }
        allow = {
            line.split('#', 1)[0].strip()
            for line in (ROOT / '.github/pages/allowlist.txt').read_text(encoding='utf-8').splitlines()
            if line.split('#', 1)[0].strip()
        }
        llms = (ROOT / 'llms.txt').read_text(encoding='utf-8')
        llms_full = (ROOT / 'llms-full.txt').read_text(encoding='utf-8')

        self.assertIn('assets/css/guias-v01.css', allow)
        self.assertIn('guias/index.html', allow)
        self.assertIn('https://demelloeng.com.br/guias/', locs)
        self.assertIn('https://demelloeng.com.br/guias/', llms)
        self.assertIn('https://demelloeng.com.br/guias/', llms_full)

        for slug in GUIDE_SLUGS:
            url = f'https://demelloeng.com.br/guias/{slug}/'
            self.assertIn(f'guias/{slug}/index.html', allow)
            self.assertIn(url, locs)
            self.assertIn(url, llms_full)

    def test_guides_schema_faq_and_orthography(self):
        prices = json.loads(subprocess.check_output(
            ['node', 'scripts/precos-servicos.mjs'], cwd=ROOT, encoding='utf-8'
        ))
        terra = prices['projeto-terraplanagem']
        expected_floor = f"A partir de R$ {terra['valor'].replace('.', ',')} por m² de {terra['base_m2']}."

        for slug in GUIDE_SLUGS:
            path = ROOT / 'guias' / slug / 'index.html'
            source = path.read_text(encoding='utf-8')
            with self.subTest(guide=slug):
                self.assertNotIn('terraplenagem', source.lower())
                self.assertNotRegex(source, r'98512[-\s.]?4056|41\s?985124056')
                nodes = [n for g in structured_data(path) for n in g['@graph']]
                types = {n['@type'] for n in nodes}
                self.assertTrue({'Article', 'BreadcrumbList', 'FAQPage'} <= types)
                faq, = [n for n in nodes if n['@type'] == 'FAQPage']
                visible = [
                    (text_of(q), text_of(a))
                    for q, a in re.findall(
                        r'<details class="rico-pergunta"[^>]*><summary>(.*?)</summary>(.*?)</details>',
                        source, re.S
                    )
                ]
                self.assertEqual(visible, [(item['name'], item['acceptedAnswer']['text']) for item in faq['mainEntity']])
                if slug == 'quanto-custa-projeto-terraplanagem':
                    self.assertIn(expected_floor, source)
                    self.assertTrue(any(expected_floor in item['acceptedAnswer']['text'] for item in faq['mainEntity']))


if __name__ == '__main__':
    unittest.main()
