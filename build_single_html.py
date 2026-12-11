#!/usr/bin/env python3
"""Gera a versão HTML de ficheiro único do DPDORE (abre com duplo clique, sem pasta e sem rede).

Uso (na raiz do projecto):   python3 tools/build_single_html.py
Resultado:                   dist/DPDORE_Sistema_Gestao_Operacional_V10_1.html

Junta index.html + css/styles.css + os scripts (na mesma ordem do index.html).
Não inclui o manifesto, o service worker nem js/pwa.js: a instalação só existe na versão publicada (https).
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'dist' / 'DPDORE_Sistema_Gestao_Operacional_V10_1.html'


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding='utf-8')


def safe_js(code: str) -> str:
    """Impede que um '</script' dentro do código termine o bloco <script> do HTML."""
    return re.sub(r'</(script)', r'<\\/\1', code, flags=re.I)


def main() -> int:
    html = read('index.html')
    # 1) CSS
    html, n = re.subn(r'[ \t]*<link rel="stylesheet" href="css/styles\.css">\n',
                      lambda m: f'  <style>\n{read("css/styles.css").rstrip()}\n  </style>\n', html)
    if n != 1:
        sys.exit('Não encontrei a ligação a css/styles.css no index.html.')
    # 2) Sem manifesto / ícones externos / registo do service worker
    html = re.sub(r'[ \t]*<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n', '', html)
    html = re.sub(r'[ \t]*<script src="js/pwa\.js"></script>\n', '', html)
    # 3) Scripts por ordem
    def inline(m):
        return f'  <script>\n{safe_js(read(m.group(1)).rstrip())}\n  </script>\n'
    html, n = re.subn(r'[ \t]*<script src="(js/[^"]+)"></script>\n', inline, html)
    if n < 6:
        sys.exit(f'Só encontrei {n} scripts no index.html (esperados 6 ou mais).')
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(html, encoding='utf-8', newline='\n')
    print(f'OK  {OUT.relative_to(ROOT)}  ({OUT.stat().st_size/1048576:.2f} MB, {n} scripts)')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
