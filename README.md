# Aduana FileSync

Padroniza os documentos dos processos com os nomes do Sigraweb.

- **Robô no Sigraweb** (`aduana-filesync.user.js`, Tampermonkey): solte os documentos na tela do processo, confira e anexe todos de uma vez.
- **Página** (`index.html`): renomeia arquivos e arruma pastas antigas, no Chrome ou Edge.

Ao baixar pelo Sigraweb (avulso ou ZIP), o robô também entrega os arquivos com o nome padrão.

Padrão do nome: tipo + processo sem ano, como `DUIMP-AI0000.pdf`.

A leitura é feita no computador de quem usa. O robô só envia arquivos ao próprio Sigraweb, depois do clique em Anexar.

## Alterar
Os fontes ficam em `src/`. Rode `npm i pdfjs-dist@3.11.174` e `python3 build.py` dentro de `src/`, copie `index.html` e `aduana-filesync.user.js` para a raiz e aumente o `@version` do robô, para o Tampermonkey atualizar.
