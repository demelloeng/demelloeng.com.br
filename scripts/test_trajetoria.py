"""Contratos da Trajetória do fundador V02: fonte íntegra, metadados e conteúdo copiados sem alteração, moldura V02 e --check sem escrita."""
import hashlib
import importlib.util
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / 'scripts/gerar-trajetoria-v02.py'
SAIDA = ROOT / 'empresa/trajetoria-do-fundador.html'


def carregar():
    spec = importlib.util.spec_from_file_location('gerar_trajetoria_v02', SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TrajetoriaV02(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = carregar()
        cls.fonte = cls.mod.FONTE.read_text(encoding='utf-8')
        cls.page = SAIDA.read_text(encoding='utf-8')

    def test_fonte_integra_e_saida_fiel_sem_escrita_no_check(self):
        self.assertEqual(hashlib.sha256(self.mod.FONTE.read_bytes()).hexdigest(), self.mod.FONTE_SHA256)
        antes = SAIDA.read_bytes()
        self.assertEqual(self.mod.verificar_ou_gravar(check=True), 0)
        self.assertEqual(SAIDA.read_bytes(), antes)
        self.assertNotIn(b'\r', antes)

    def test_metadados_jsonld_e_main_copiados_sem_alteracao(self):
        meta, jsonld, main = self.mod.partes(self.fonte)
        self.assertIn(meta, self.page)
        self.assertIn(jsonld, self.page)
        self.assertIn('<main id="conteudo">\n' + main + '\n</main>', self.page)
        self.assertIn('Trajetória técnica do requerente', self.page)
        self.assertEqual(self.page.count('"@type":"Person"'), 1)

    def test_moldura_v02_igual_a_empresa_e_camada_gvl(self):
        empresa = (ROOT / 'empresa/index.html').read_text(encoding='utf-8')
        for tag in ('header', 'footer'):
            padrao = rf'<{tag}\b.*?</{tag}>'
            self.assertEqual(re.search(padrao, self.page, re.S).group(), re.search(padrao, empresa, re.S).group())
        self.assertIn('<body class="servicos-v02 trajetoria-v02 gvl">', self.page)
        for css in ('servicos-v02.css', 'rodape-v02.css', 'home-grafite-vidro-luz.css', 'institucional-gvl.css'):
            self.assertIn(f'assets/css/{css}', self.page)
        self.assertNotIn('assets/css/style.css', self.page)
        self.assertNotIn('class="topbar"', self.page)


if __name__ == '__main__':
    unittest.main()
