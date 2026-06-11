# ui/ — visualizador do cofre

App **Next.js (App Router + TS)** que mostra a memória cross-surface do cofre:
quem decidiu o quê, em qual superfície, e como as memórias se conectam.

## Como roda

```bash
cd ui
npm install
npm run dev        # http://localhost:3000 (use -p 3007 se a 3000 estiver ocupada)
```

> A 3000 costuma estar ocupada nesta máquina — então use `npx next dev -p 3007`.

A página lê o **mesmo arquivo** que o servidor MCP grava (`../.cofre/data.json`).
Pra popular com a narrativa de demo: rode `npm run seed` na raiz do projeto.

## O que tem

- **Diagrama de fluxo vivo** — as 3 superfícies (Chat/Cowork/Code) orbitando o
  cofre, com pacotes de contexto fluindo nos dois sentidos.
- **Swimlanes por superfície** — uma coluna por superfície, com conexões curvas
  desenhadas entre as memórias que se referenciam (continuidade cross-surface).
- **Drawer de detalhe** — clique numa memória pra ver de onde ela continua
  (referencia) e o que continua a partir dela (referenciado por).
- Busca + filtro por tipo (decisão/descoberta/estado/nota/tarefa).

## Estrutura

```
app/        layout, page (server: lê o cofre), globals.css (design system dark)
components/ FlowDiagram (SVG animado), Dashboard (client: swimlanes + drawer)
lib/        shared.ts (tipos/constantes puros) · cofre.ts (server-only: lê o arquivo)
```
