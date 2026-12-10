"""Contratos de publicação do portfólio aprovado, sem dependências externas."""
import hashlib
import importlib.util
from pathlib import Path
import unittest
import re
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parent.parent


class ExperienciaTests(unittest.TestCase):
    def module(self):
        spec = importlib.util.spec_from_file_location('experiencia', ROOT / 'scripts/gerar-experiencia-v02.py')
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    def test_geracao_fiel_e_deterministica(self):
        m = self.module()
        source = m.COPY.read_bytes()
        self.assertEqual(hashlib.sha256(source).hexdigest(), m.COPY_SHA256)
        page = m.montar(source.decode())
        self.assertEqual(page, m.montar(source.decode()))
        self.assertEqual(page.encode(), (ROOT / 'experiencia-tecnica/index.html').read_bytes())

    def test_recusa_alteracao_na_fonte_aprovada(self):
        m = self.module()
        with self.assertRaises(ValueError):
            m.montar(m.COPY.read_text(encoding='utf-8') + 'Texto não aprovado.')

    def test_portfolio_e_exclusoes(self):
        page = (ROOT / 'experiencia-tecnica/index.html').read_text(encoding='utf-8')
        self.assertEqual(page.count('data-block='), 7)
        self.assertEqual(page.count('class="projeto-principal"'), 4)
        self.assertEqual(page.count('class="projeto-complementar"'), 7)
        self.assertEqual(page.count('data-hidrantes-widget'), 1)
        self.assertNotIn('Modelo 3D.IFC', page)
        self.assertNotIn('modelo estrutural original', page)
        self.assertNotIn('three-d-stage.js', page)
        self.assertNotIn('unpkg.com', page)
        self.assertNotIn('1720261245965', page)
        source=self.module().COPY.read_text(encoding='utf-8').split('## B. METADADOS SEO CONSOLIDADOS',1)[0]
        self.assertEqual(set(re.findall(r'\b(?:17\d{11}|201\d{8})\b',source)),set(re.findall(r'\b(?:17\d{11}|201\d{8})\b',page)))
        for value in ['67.761,78','42.789,24','12.879,17','4.980,61','9.451,06','4.958,70','4.512,65','4.856,55']:
            self.assertIn(value,page)
        self.assertIn('1720261281228', page)
        self.assertIn('4.856,55 m²', page)


    def test_paragrafos_publicos_preservados(self):
        m = self.module()
        class Text(HTMLParser):
            def __init__(self): super().__init__(); self.parts=[]
            def handle_data(self, value): self.parts.append(value)
            def handle_endtag(self, tag): self.parts.append(' ')
        parsed = Text(); parsed.feed(m.montar(m.COPY.read_bytes().decode()))
        visible = ' '.join(' '.join(parsed.parts).split())
        public = m.COPY.read_text(encoding='utf-8').split('### BLOCO 01 — HERO',1)[1].split('## B. METADADOS SEO CONSOLIDADOS',1)[0]
        removed = {
            'A contagem inclui ARTs substituídas e não equivale a 60 projetos distintos. '
            'As fichas identificam os registros utilizados em cada trabalho.',
            'Os quantitativos representam serviços técnicos. Uma mesma edificação pode aparecer em mais de uma disciplina; '
            'essas áreas não formam uma área física total.',
            'Atividades de uma mesma disciplina sobre a mesma área não são multiplicadas. '
            'Central e tubulação de GLP permanecem separadas, assim como os volumes de corte e aterro.',
            'Conheça também um anteprojeto estrutural em concreto, um modelo preliminar de mezanino metálico '
            'e as instalações hidrossanitárias de uma residência.',
            'Esses exemplos apresentam outras aplicações das disciplinas. '
            'Não são identificados como modelos dos colégios deste portfólio.',
            'Para entender como as interfaces entre disciplinas são analisadas e as soluções são coordenadas:',
            'As ARTs identificam os serviços e as responsabilidades registrados em cada empreendimento. '
            'As fichas preservam essa atribuição, incluindo as referências a equipe e coautoria quando aplicáveis.',
            'O terreno natural foi reconstruído para a demonstração. O relevo tem exagero vertical de duas vezes, '
            'e as contenções são ilustrativas. A maquete não substitui levantamento topográfico, não representa '
            'um projeto executivo completo e não deve ser usada para conferir quantitativos.',
        }
        for paragraph in removed:
            self.assertNotIn(paragraph, visible)
        for paragraph in re.split(r'\n\s*\n', public):
            paragraph=paragraph.strip()
            if not paragraph or paragraph.startswith(('#','**','|','- ')) or paragraph=='---': continue
            normalized = ' '.join(paragraph.split())
            if normalized not in removed:
                self.assertIn(normalized, visible)

    def test_jsonld_casos_atribuidos_ao_responsavel_tecnico(self):
        """Decisão 4b de Marcos (09/12/2026): cada caso é do responsável técnico, nunca da empresa."""
        import html as html_lib
        import json
        page = (ROOT / 'experiencia-tecnica/index.html').read_text(encoding='utf-8')
        blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', page, re.S)
        self.assertEqual(len(blocks), 1)
        self.assertNotIn('#organization', blocks[0])
        graph = json.loads(blocks[0])['@graph']
        self.assertEqual([node['@type'] for node in graph], ['BreadcrumbList', 'CollectionPage'])
        collection = graph[1]
        self.assertEqual(collection['url'], 'https://demelloeng.com.br/experiencia-tecnica/')
        self.assertEqual(collection['mainEntity']['@type'], 'ItemList')
        elements = collection['mainEntity']['itemListElement']
        self.assertEqual(collection['mainEntity']['numberOfItems'], len(elements))
        self.assertEqual([e['position'] for e in elements], list(range(1, len(elements) + 1)))
        # Os casos são exatamente as fichas da página (4 em destaque e 7 complementares), na mesma ordem.
        cards = re.findall(r'<article class="projeto-(?:principal|complementar)"><h3>([^<]+)</h3>', page)
        self.assertEqual(len(cards), 11)
        self.assertEqual([e['item']['name'] for e in elements], [html_lib.unescape(c) for c in cards])
        person = 'https://demelloeng.com.br/#marcos-de-mello-silva'
        self.assertIn(f'"@id":"{person}"', (ROOT / 'empresa/trajetoria-do-fundador.html').read_text(encoding='utf-8'))
        visible = ' '.join(html_lib.unescape(re.sub(r'<[^>]+>', ' ', page.split('<main', 1)[1])).split())
        for element in elements:
            item = element['item']
            with self.subTest(caso=item['name']):
                self.assertEqual(element['@type'], 'ListItem')
                self.assertEqual(item['@type'], 'CreativeWork')
                self.assertEqual(item['creator'], {'@id': person})
                # Só o que a página publica: nome, local, disciplinas e texto da ficha. Nada de autor
                # institucional, cliente, data, valor, status, ART ou imagem.
                self.assertLessEqual(set(item), {'@type', 'name', 'description', 'about', 'spatialCoverage', 'creator'})
                self.assertEqual(item['spatialCoverage']['@type'], 'Place')
                self.assertIn(item['spatialCoverage']['name'], visible)
                self.assertIn(item['description'], visible)
                for discipline in item.get('about', []):
                    self.assertEqual(discipline['@type'], 'Thing')
                    self.assertIn(discipline['name'], visible)
        # As demonstrações BIM (representações; a de terraplanagem é ilustrativa) ficam fora da lista.
        self.assertNotIn('ilustrativ', blocks[0])
        self.assertNotIn('Colégio Djalma Marinho — terraplanagem', [e['item']['name'] for e in elements])

    def test_destinos_corrigidos_no_gerador(self):
        page = (ROOT / 'experiencia-tecnica/index.html').read_text(encoding='utf-8')
        self.assertIn('<a href="../servicos/projeto-terraplanagem/">Explorar a demonstração de terraplanagem.</a>', page)
        self.assertNotIn('projeto-terraplanagem'.replace('planagem', 'plenagem'), page)
        self.assertNotIn('5541985124056', page)
        self.assertIn('<a href="https://wa.me/554498202552">Prefere conversar? Fale pelo WhatsApp.</a>', page)

    def test_check_nao_escreve(self):
        m=self.module()
        self.assertIn("if args.check:", (ROOT/'scripts/gerar-experiencia-v02.py').read_text(encoding='utf-8'))
        before=m.OUT.read_bytes()
        import subprocess,sys
        result=subprocess.run([sys.executable,'-B',str(ROOT/'scripts/gerar-experiencia-v02.py'),'--check'],capture_output=True)
        self.assertEqual(result.returncode,0,result.stdout+result.stderr)
        self.assertEqual(before,m.OUT.read_bytes())


if __name__ == '__main__':
    unittest.main()
