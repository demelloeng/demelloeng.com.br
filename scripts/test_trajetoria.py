"""Contratos do gerador da Trajetória do fundador V02: fonte íntegra, fidelidade, estrutura e vídeo opcional."""
from html.parser import HTMLParser
import importlib.util
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / 'scripts/gerar-trajetoria-v02.py'
COPY = ROOT / 'docs/arquivo/trajetoria-v02-20261210/COPY_TRAJETORIA_V01_20261210.md'


class Pagina(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.texto = []
        self.oculto = False

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
        self.oculto = tag in ('script', 'style')

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.oculto = False
        self.texto.append(' ')

    def handle_data(self, data):
        if not self.oculto:
            self.texto.append(data)


class TrajetoriaTests(unittest.TestCase):
    def modulo(self):
        spec = importlib.util.spec_from_file_location('trajetoria', SCRIPT)
        modulo = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(modulo)
        return modulo

    def fonte(self):
        return COPY.read_bytes().decode('utf-8')

    def test_html_versionado_e_deterministico(self):
        m = self.modulo()
        pagina = m.montar(self.fonte())
        self.assertEqual(pagina, m.montar(self.fonte()))
        self.assertEqual((ROOT / 'empresa/trajetoria-do-fundador.html').read_bytes(), pagina.encode('utf-8'))

    def test_fonte_alterada_falha_fechado(self):
        m = self.modulo()
        with self.assertRaises(ValueError):
            m.montar(self.fonte().replace('é punk', 'é difícil'))

    def test_todo_texto_da_fonte_aparece_na_pagina(self):
        m = self.modulo()
        pagina = m.montar(self.fonte())
        p = Pagina()
        p.feed(pagina)
        visivel = re.sub(r'\s+', ' ', ''.join(p.texto))
        c = m.ler_copy(self.fonte())
        for f in c['folhas']:
            for trecho in (f['titulo'], f['texto'], f['carimbo'], f['anos']):
                self.assertIn(trecho, visivel)
        for trecho in (c['sentenca'], c['cta']['titulo'], c['cta']['texto'], c['cta']['botao'],
                       'Trajetória técnica do requerente', '1ª de Bom Senso e Prazo Cumprido', 'Nº 010/2026'):
            self.assertIn(trecho, visivel)

    def test_estrutura_titulos_folhas_e_anexos(self):
        m = self.modulo()
        p = Pagina()
        p.feed(m.montar(self.fonte()))
        tags = [t for t, _ in p.tags]
        self.assertEqual(tags.count('h1'), 1)
        folhas = [a for t, a in p.tags if t == 'li' and a.get('class') == 'tj-folha']
        self.assertEqual([a['id'] for a in folhas], [f'fl-{i:02d}' for i in range(1, 13)])
        imagens = [a for t, a in p.tags if t == 'img' and 'fundador-' in a.get('src', '')]
        self.assertEqual(len(imagens), 9)
        for img in imagens:
            self.assertTrue(img['alt'])
            self.assertEqual(img.get('loading'), 'lazy')
            self.assertTrue((ROOT / 'empresa' / img['src']).resolve().is_file(), img['src'])

    def test_pele_gvl_pessoa_e_metadados_preservados(self):
        m = self.modulo()
        pagina = m.montar(self.fonte())
        self.assertIn('<body class="servicos-v02 trajetoria-v02 gvl">', pagina)
        self.assertIn('assets/css/institucional-gvl.css', pagina)
        self.assertIn('assets/css/trajetoria-gvl.css', pagina)
        self.assertNotIn('assets/css/style.css', pagina)
        self.assertIn('"@id":"https://demelloeng.com.br/#marcos-de-mello-silva"', pagina)
        self.assertIn('<link rel="canonical" href="https://demelloeng.com.br/empresa/trajetoria-do-fundador.html">', pagina)
        self.assertIn('<title>Trajetória do fundador | DEMELLO Engenharia</title>', pagina)

    def test_menu_e_rodape_v02_iguais_aos_das_institucionais(self):
        m = self.modulo()
        pagina = m.montar(self.fonte())
        precedente = (ROOT / 'metodologia/index.html').read_text(encoding='utf-8')
        for tag in ('header', 'footer'):
            padrao = rf'<{tag}\b.*?</{tag}>'
            esperado = re.search(padrao, precedente, re.S).group().replace(' aria-current="page"', '')
            self.assertEqual(re.search(padrao, pagina, re.S).group(), esperado)

    def test_sem_id_do_youtube_nao_ha_bloco_nem_terceiro(self):
        m = self.modulo()
        # O vídeo publicado (10/12/2026) é o JyULEB8npXs; sem ID, a página volta a não ter bloco nem terceiro.
        self.assertEqual(m.VIDEO['youtube_id'], 'JyULEB8npXs')
        m.VIDEO['youtube_id'] = None
        pagina = m.montar(self.fonte())
        # O link do canal no rodapé (ordem de Marcos, 28/12/2026) é só um link: nada do YouTube fora dele.
        canal = '<a href="https://www.youtube.com/@demelloengenharia" target="_blank" rel="noopener">YouTube</a>'
        self.assertEqual(pagina.count(canal), 1)
        self.assertNotIn('youtube', pagina.replace(canal, '').lower())
        self.assertNotIn('trajetoria-video.mjs', pagina)

    def test_com_id_a_fachada_nao_carrega_o_youtube_antes_do_clique(self):
        m = self.modulo()
        m.VIDEO['youtube_id'] = 'AbCdEfGhIjK'
        pagina = m.montar(self.fonte())
        self.assertNotIn('<iframe', pagina)
        self.assertNotIn('ytimg', pagina)
        self.assertIn('data-youtube="AbCdEfGhIjK"', pagina)
        self.assertIn('href="https://www.youtube.com/watch?v=AbCdEfGhIjK"', pagina)
        self.assertIn('trajetoria-video.mjs', pagina)
        self.assertIn('Ler a transcrição', pagina)
        self.assertNotIn('[duração]', pagina)
        m.VIDEO['youtube_id'] = 'curto'
        with self.assertRaises(ValueError):
            m.montar(self.fonte())

    def test_check_nao_escreve(self):
        with tempfile.TemporaryDirectory() as tmp:
            r = subprocess.run([sys.executable, '-B', str(SCRIPT), '--check'], cwd=tmp, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


if __name__ == '__main__':
    unittest.main()
