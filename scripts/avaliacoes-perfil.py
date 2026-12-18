"""Avaliações do Perfil da Empresa no Google (API Business Profile) para o site.

Não é a Places API: a trava de não guardar dado da Places (28/11/2026) não vale aqui.
Só biblioteca padrão. O token fica fora do repositório, protegido pelo DPAPI do Windows,
em %LOCALAPPDATA%/DEMELLO/Site/avaliacoes-perfil.dpapi.

  python scripts/avaliacoes-perfil.py autorizar --cliente <client_secret.json>
      Gesto de Marcos: abre o navegador dele, login marcos@demelloeng.com.br, "Permitir".
  python scripts/avaliacoes-perfil.py testar
      Primeira chamada: conta, localização (casada pelo Place ID), resumo e avaliações.
  python scripts/avaliacoes-perfil.py foto
      Renova a foto estática: lê o Worker ao vivo (sem token), grava
      assets/js/avaliacoes-google-perfil.mjs e regenera o bloco e o JSON-LD da Home.
      Só quando Marcos pedir: o carrossel já é ao vivo; a foto serve à leitura sem JavaScript.
"""
from __future__ import annotations

import argparse
import base64
import ctypes
import ctypes.wintypes
import hashlib
import http.server
import json
import os
import secrets
import subprocess
import sys
import threading
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path

ESCOPO = 'https://www.googleapis.com/auth/business.manage'
CONTA = 'marcos@demelloeng.com.br'
PLACE_ID = 'ChIJcxQHw0vl3JQRnwC8YeftM30'
AUTH = 'https://accounts.google.com/o/oauth2/v2/auth'
TOKEN = 'https://oauth2.googleapis.com/token'
WORKER = 'https://demello-avaliacoes-perfil.ma-demello.workers.dev'
RAIZ = Path(__file__).resolve().parent.parent
FOTO = RAIZ / 'assets' / 'js' / 'avaliacoes-google-perfil.mjs'
COFRE = Path(os.environ.get('LOCALAPPDATA', '')) / 'DEMELLO' / 'Site' / 'avaliacoes-perfil.dpapi'


class _Blob(ctypes.Structure):
    _fields_ = [('cbData', ctypes.wintypes.DWORD), ('pbData', ctypes.POINTER(ctypes.c_char))]


def _dpapi(dados: bytes, proteger: bool) -> bytes:
    entrada = _Blob(len(dados), ctypes.cast(ctypes.create_string_buffer(dados, len(dados)), ctypes.POINTER(ctypes.c_char)))
    saida = _Blob()
    funcao = ctypes.windll.crypt32.CryptProtectData if proteger else ctypes.windll.crypt32.CryptUnprotectData
    if not funcao(ctypes.byref(entrada), None, None, None, None, 0, ctypes.byref(saida)):
        raise OSError('DPAPI falhou')
    try:
        return ctypes.string_at(saida.pbData, saida.cbData)
    finally:
        ctypes.windll.kernel32.LocalFree(saida.pbData)


def _post(url: str, campos: dict) -> dict:
    pedido = urllib.request.Request(url, urllib.parse.urlencode(campos).encode(), method='POST')
    with urllib.request.urlopen(pedido, timeout=30) as resposta:
        return json.load(resposta)


def _get(url: str, token: str) -> dict:
    pedido = urllib.request.Request(url, headers={'Authorization': f'Bearer {token}'})
    try:
        with urllib.request.urlopen(pedido, timeout=30) as resposta:
            return json.load(resposta)
    except urllib.error.HTTPError as erro:
        corpo = erro.read().decode('utf-8', 'replace')[:600]
        sys.exit(f'HTTP {erro.code} em {url.split("?")[0]}\n{corpo}')


def autorizar(cliente: Path) -> None:
    dados = json.loads(cliente.read_text(encoding='utf-8'))
    instalado = dados.get('installed')
    if not instalado:
        sys.exit('O arquivo precisa ser de um cliente OAuth do tipo "App para computador" (chave "installed").')
    verificador = secrets.token_urlsafe(64)
    desafio = base64.urlsafe_b64encode(hashlib.sha256(verificador.encode()).digest()).rstrip(b'=').decode()
    estado = secrets.token_urlsafe(16)
    recebido: dict = {}

    class Retorno(http.server.BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            consulta = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
            if 'code' in consulta or 'error' in consulta:
                recebido.update(consulta)
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write('<p>Pronto. Pode fechar esta aba e voltar ao Claude.</p>'.encode())

        def log_message(self, *_):
            pass

    servidor = http.server.HTTPServer(('127.0.0.1', 0), Retorno)
    retorno = f'http://127.0.0.1:{servidor.server_port}'
    url = AUTH + '?' + urllib.parse.urlencode({
        'client_id': instalado['client_id'], 'redirect_uri': retorno, 'response_type': 'code',
        'scope': ESCOPO, 'access_type': 'offline', 'prompt': 'consent', 'state': estado,
        'code_challenge': desafio, 'code_challenge_method': 'S256', 'login_hint': CONTA, 'hd': 'demelloeng.com.br',
    })
    print('Abrindo o navegador para o login do Google. Entre com', CONTA, 'e clique em "Permitir".')
    print('Se o navegador não abrir, copie este endereço:\n' + url)
    threading.Thread(target=lambda: webbrowser.open(url), daemon=True).start()
    while not recebido:
        servidor.handle_request()
    servidor.server_close()
    if recebido.get('error') or recebido.get('state') != estado:
        sys.exit(f'Autorização recusada ou inválida: {recebido.get("error", "estado diferente")}')
    token = _post(TOKEN, {
        'client_id': instalado['client_id'], 'client_secret': instalado['client_secret'], 'code': recebido['code'],
        'code_verifier': verificador, 'grant_type': 'authorization_code', 'redirect_uri': retorno,
    })
    if 'refresh_token' not in token:
        sys.exit('O Google não devolveu refresh_token. Repita a autorização.')
    COFRE.parent.mkdir(parents=True, exist_ok=True)
    COFRE.write_bytes(_dpapi(json.dumps({
        'client_id': instalado['client_id'], 'client_secret': instalado['client_secret'],
        'refresh_token': token['refresh_token'],
    }).encode(), proteger=True))
    print('Autorização gravada em', COFRE)


def token_de_acesso() -> str:
    if not COFRE.exists():
        sys.exit(f'Sem autorização em {COFRE}. Rode: python scripts/avaliacoes-perfil.py autorizar --cliente <json>')
    cofre = json.loads(_dpapi(COFRE.read_bytes(), proteger=False))
    return _post(TOKEN, {**cofre, 'grant_type': 'refresh_token'})['access_token']


def localizar(token: str) -> tuple[str, str]:
    contas = _get('https://mybusinessaccountmanagement.googleapis.com/v1/accounts', token).get('accounts', [])
    for conta in contas:
        locais = _get(f'https://mybusinessbusinessinformation.googleapis.com/v1/{conta["name"]}/locations'
                      '?readMask=name,title,metadata&pageSize=100', token).get('locations', [])
        for local in locais:
            if local.get('metadata', {}).get('placeId') == PLACE_ID:
                return local['name'], local.get('title', '')
    sys.exit(f'Nenhuma localização com o Place ID {PLACE_ID} nas {len(contas)} conta(s) acessíveis.')


def testar() -> None:
    token = token_de_acesso()
    local, titulo = localizar(token)
    print('Localização:', local, '·', titulo)
    resumo = _get(f'https://businessprofilereviews.googleapis.com/v1alpha/{local}/reviewSummary', token)
    print('Resumo:', resumo.get('averageRating'), 'de 5 ·', resumo.get('reviewCount'), 'avaliações')
    lista = _get(f'https://businessprofilereviews.googleapis.com/v1alpha/{local}/reviews?pageSize=50', token)
    for item in lista.get('reviews', []):
        texto = (item.get('comment') or '').strip()
        print(f'- {item.get("reviewer", {}).get("displayName")} · {item.get("starRating")} estrelas · '
              f'{item.get("createTime", "")[:10]} · {"com texto" if texto else "sem texto"}')


def modulo_da_foto(dados: dict, lida_em: str) -> str:
    if dados.get('disponivel') is not True or not dados.get('avaliacoes'):
        sys.exit('O Worker não trouxe avaliações agora; a foto atual fica como está.')
    foto = {
        'disponivel': True, 'origem': 'perfil', 'nota': dados['nota'], 'total': dados['total'],
        'perfil': dados['perfil'], 'ordem': dados['ordem'],
        'avaliacoes': [{'autor': a['autor'], 'nota': a['nota'], 'texto': a['texto'], 'data': a['data']}
                       for a in dados['avaliacoes']],
    }
    corpo = json.dumps(foto, ensure_ascii=False, indent=2)
    return ('// Foto das avaliações do Perfil da Empresa no Google (API Business Profile), lida em '
            f'{lida_em} pelo Worker demello-avaliacoes-perfil.\n'
            '// Gerada por `python scripts/avaliacoes-perfil.py foto`; não editar à mão.\n'
            '// Serve à leitura sem JavaScript (bloco estático e JSON-LD da Home) e de reserva se o Worker falhar.\n'
            f'export const avaliacoesPerfil = {corpo};\n')


def foto() -> None:
    from datetime import date
    pedido = urllib.request.Request(WORKER, headers={'Origin': 'https://demelloeng.com.br', 'User-Agent': 'DEMELLO-site-foto/1.0'})
    with urllib.request.urlopen(pedido, timeout=30) as resposta:
        dados = json.load(resposta)
    FOTO.write_text(modulo_da_foto(dados, date.today().isoformat()), encoding='utf-8', newline='\n')
    print(f'Foto: {dados["nota"]} de 5 · {dados["total"]} avaliações · {len(dados["avaliacoes"])} com texto')
    subprocess.run(['node', str(RAIZ / 'scripts' / 'gerar-avaliacoes-estaticas.mjs')], check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest='comando', required=True)
    sub.add_parser('autorizar').add_argument('--cliente', type=Path, required=True)
    sub.add_parser('testar')
    sub.add_parser('foto')
    args = parser.parse_args()
    {'autorizar': lambda: autorizar(args.cliente), 'testar': testar, 'foto': foto}[args.comando]()


if __name__ == '__main__':
    main()
