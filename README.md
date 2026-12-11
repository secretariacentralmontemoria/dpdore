# DPDORE — Sistema de Gestão Operacional (V10.1, instalável)

Aplicação web (HTML, CSS e JavaScript, sem servidor) para planeamento de redes IP e gestão operacional.
Esta versão pode ser **publicada no GitHub Pages** e **instalada** como aplicação (computador e telemóvel), com uso sem rede.

## Novidades da V10.1
- **Planeamentos — implementação:** estado (IMPLEMENTADO, EM IMPLEMENTAÇÃO, NÃO IMPLEMENTADO, STANDBY, CANCELADO), data da implementação, semana (automática), implementado por e observações.
- **Marcar implementação** em vários registos de uma vez (seleccione na tabela).
- **Campos adicionais** (administrador): texto, número, data, lista, texto longo e Sim/Não, em *Planeamentos → Campos adicionais*.
- **Painel:** novos indicadores (Implementados, Taxa de implementação), gráficos e a tabela «Planeado vs implementado, por responsável».
- **Instalável (PWA):** manifesto, service worker e ícones.

## Duas formas de usar
| Versão | Como abrir | Para quê |
|---|---|---|
| **Ficheiro único** `DPDORE_Sistema_Gestao_Operacional_V10_1.html` | duplo clique (ou enviar por WhatsApp/e-mail) | uso local, sem pasta e sem rede; não é instalável |
| **Pasta / GitHub Pages** (este repositório) | endereço `https://…github.io/…` | instalável como aplicação, com actualizações |

> Abrir o `index.html` da pasta a partir de dentro do ZIP, ou de um gestor de ficheiros do telemóvel, **não funciona**: o `index.html` precisa das pastas `css/` e `js/` ao lado. **Extraia sempre o ZIP inteiro** primeiro, ou use o ficheiro único.

Para recriar o ficheiro único depois de alterar o código: `python3 tools/build_single_html.py` (gera `dist/DPDORE_Sistema_Gestao_Operacional_V10_1.html`).

## Estrutura
```
index.html                 página (HTML5 semântico)
css/styles.css             estilos (variáveis :root, claro/escuro, mobile-first)
js/app.js                  lógica da aplicação
js/modules/implementacao.js  implementação dos planeamentos (V10.1)
js/pwa.js                  registo do service worker
js/data/seed.js            dados iniciais
js/vendor/                 Chart.js, SheetJS, JSZip, PptxGenJS
manifest.webmanifest       dados da aplicação instalável
sw.js                      service worker (cache / modo sem rede)
tools/build_single_html.py   gera a versão HTML de ficheiro único
icons/                     ícones 192, 512, maskable, apple-touch, favicon
.github/workflows/pages.yml  publicação automática no GitHub Pages
```

## Publicar no GitHub (repositório novo)
1. Em github.com, **New repository** (por exemplo `dpdore`), público ou privado conforme a conta permita Pages.
2. Carregue **todo o conteúdo desta pasta** para a raiz do repositório (inclua a pasta `.github` e o ficheiro `.nojekyll`).
   - Pelo site: *Add file → Upload files*, arrastando os ficheiros e pastas. Se a pasta oculta `.github` não subir, use o GitHub Desktop ou o `git`.
3. **Settings → Pages → Build and deployment → Source: GitHub Actions.** (Em alternativa: *Deploy from a branch* → `main` / `(root)`; neste caso o ficheiro `.github/workflows/pages.yml` não é necessário.)
4. Aguarde o separador **Actions** terminar. O endereço será `https://UTILIZADOR.github.io/NOME-DO-REPOSITORIO/`.
5. Abra o endereço. No Chrome/Edge aparece o ícone **Instalar** na barra de endereço (ou *⋮ → Instalar DPDORE*). No iPhone (Safari): *Partilhar → Adicionar ao ecrã principal*.

### Com `git`
```bash
git init -b main
git add .
git commit -m "DPDORE V10.1"
git remote add origin https://github.com/UTILIZADOR/dpdore.git
git push -u origin main
```

## Publicar uma nova versão
1. Substitua os ficheiros alterados no repositório.
2. Em `sw.js`, altere `VERSION` (por exemplo `dpdore-v10.1.1`) para os utilizadores receberem a versão nova.
3. Os utilizadores vêem um aviso e usam a versão nova ao fechar e voltar a abrir a aplicação.

## Dados e privacidade
- Os dados ficam **no navegador de cada utilizador** (IndexedDB/localStorage) e nas cópias de segurança. O GitHub guarda apenas o código.
- **Não coloque dados reais, palavras-passe nem cópias de segurança no repositório.**
- Todas as páginas `*.github.io` de um mesmo utilizador partilham a mesma «origem» do navegador. O DPDORE usa nomes de armazenamento próprios, mas, para evitar qualquer mistura com outras aplicações, o ideal é um domínio próprio ou uma conta/organização só para o DPDORE.
- Se uma versão antiga tiver ficado instalada com o título de outra aplicação, remova-a (Chrome: *chrome://apps* ou Definições → Aplicações) e instale de novo a partir do endereço novo. Esta versão tem identificador próprio (`dpdore-sistema-gestao-operacional`) e âmbito limitado à sua pasta.

## Importar os dados de implementação
No separador **Planeamentos**, *Importar Excel/CSV* → escolha o ficheiro (por exemplo `Planeamentos_para_importar_DPDORE.xlsx`) → modo **«Actualizar pelo ID e adicionar novos»**. As colunas `ESTADO IMPLEMENTAÇÃO`, `DATA IMPLEMENTAÇÃO`, `SEMANA_IMPLEMENTADA`, `IMPLEMENTADO POR` e `OBSERVAÇÕES` são reconhecidas automaticamente.

## Teste local
Abrir `index.html` directamente funciona (sem instalação). Para testar a instalação: `python3 -m http.server 8000` nesta pasta e abrir `http://localhost:8000`.
