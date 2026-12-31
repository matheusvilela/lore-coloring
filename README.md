# lore-coloring

App de colorir com as letras do *Alphabet Lore*, para celular, tablet e desktop.
Três alfabetos na mesma tela: as 26 letras latinas, os 40 jamo coreanos e as
33 letras russas — a bandeira no canto da grade troca.

**Versão publicada:** https://matheusvilela.github.io/lore-coloring/

## Como rodar local

Pré-requisitos: **Node 22** (o repositório traz um `.nvmrc`; o Vite 8 aceita
`^20.19` ou `>= 22.12`) e **npm**. O projeto usa npm: o `package-lock.json` é a
fonte da verdade. Não use yarn nem pnpm — os lockfiles deles (`yarn.lock`,
`pnpm-lock.yaml`) estão no `.gitignore` justamente para que um `yarn` acidental
não entre no repositório.

```sh
git clone git@github.com:matheusvilela/lore-coloring.git
cd lore-coloring
nvm use        # lê o .nvmrc (linha 22)
npm ci         # instala exatamente o que está no package-lock.json
npm run dev    # abre em http://localhost:5173/lore-coloring/
```

A barra no fim da URL não é opcional: o app é servido em `/lore-coloring/`
(caminho do GitHub Pages, definido em `vite.config.ts`).

Para abrir no celular na mesma rede: `npm run dev -- --host` e use o endereço
"Network" que o Vite imprime.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento com hot reload |
| `npm run build` | checagem de tipos (`tsc --noEmit`) + build de produção em `dist/` |
| `npm run preview` | serve o `dist/` em `http://localhost:4173/lore-coloring/` |
| `npm run typecheck` | só a checagem de tipos |
| `npm run test:e2e` | Playwright: desktop (1280×900) e celular (Pixel 7) |
| `npm run build:assets` | regenera `public/letras/**`, `public/coreano/**` **e** `public/russo/**` (precisa de `potrace` + `sharp`) |
| `npm run crop:coreano` | refaz os 40 recortes a partir de `assets-src/coreano/sheet.png` |
| `npm run split:audio -- <audio>` | regenera `public/audio/{A..Z}.mp3` do áudio-fonte (precisa de `ffmpeg`) |
| `npm run split:audio:russo -- <pasta>` | regenera `public/audio/russo/*.mp3` dos áudios-fonte (precisa de `ffmpeg`) |
| `npm run split:audio:coreano -- <pasta>` | regenera `public/audio/coreano/*.mp3` dos áudios-fonte (precisa de `ffmpeg`) |

`node scripts/build-assets.mjs coreano` (ou `latin`/`russo`) regenera um idioma só.

Antes de `dev` e `build` roda `scripts/preflight.mjs`, que falha com mensagem
clara se o Node estiver fora da faixa do Vite 8 ou se faltar `npm ci`.

### Controles

- **Dedo**: pinta com a ferramenta escolhida; **pinça com dois dedos** amplia
  (1×–4×) e arrasta a folha. O primeiro dedo de uma pinça não deixa risco.
- **Teclado**: `←`/`→` trocam de letra, `Ctrl/Cmd+Z` desfaz, `0` volta o zoom.
- **Trackpad**: pinça (equivale a `ctrl` + roda) amplia a folha.
- **Alfabeto**: na grade, o botão da bandeira (ao lado da lixeira) troca entre
  português, coreano e russo; a escolha fica salva.
- **Som**: o botão de alto-falante fala a letra atual (latim, coreano e
  russo); apertar de novo reinicia. **Segurar o dedo parado no desenho**
  (pincel, giz ou balde) também fala a letra, sem deixar tinta; arrastar pinta
  normalmente. Os clipes latinos são recortes do vídeo
  ["Alfabeto Lore em Português"](https://www.youtube.com/watch?v=oYgaTMQyE_Q),
  do canal SuperSmartClub; os russos são uma coletânea de quatro canais
  (GameMoviesPlay, Dumb Ways To Die In Rio, Cole's Russian Alphabet Lore
  Remastered e FEDETALES THE INVASION); os coreanos vêm do Purple S
  ("Korean Alphabet Lore SFX"), de Juan Jose (reupload da série do INJEF) e do
  canal 한글 로어 친구들 — créditos e trechos em `scripts/russo-audio.json` e
  `scripts/coreano-audio.json` (decisões D18, D19, D21 e D22 em
  `docs/decisoes.md`). Para regenerá-los, baixe os áudios dos vídeos e rode
  `npm run split:audio -- <arquivo-de-audio>` (latim),
  `npm run split:audio:russo -- <pasta-com-as-fontes>` (russo) ou
  `npm run split:audio:coreano -- <pasta-com-as-fontes>` (coreano).

### Testes

```sh
npx playwright install chromium   # uma vez
npm run test:e2e
```

O Playwright sobe e derruba o `preview` sozinho — não é preciso ter servidor
rodando.

## Estrutura

- `docs/decisoes.md` — decisões de produto e arquitetura (fonte da verdade)
- `assets-src/letras/` — sprites originais (raster, 329×251)
- `assets-src/coreano/` — folha colorida dos jamo + os 40 recortes
- `assets-src/russo/` — as 33 fontes russas (11 reaproveitadas do latim)
- `public/letras/{A..Z}/` — artefatos de runtime gerados e commitados
- `public/coreano/{jamo}/` — idem para o coreano, carregado pela troca de alfabeto
- `public/russo/{letra}/` — idem para o russo (D20)
- `public/audio/{A..Z}.mp3` — clipes de som das letras latinas (D18)
- `public/audio/russo/{id}.mp3` — clipes de som das letras russas (D21)
- `public/audio/coreano/{id}.mp3` — clipes de som dos jamo coreanos (D22)
- `src/canvas/` — motor de pintura (camadas, comandos, undo, balde)
- `e2e/` — testes de ponta a ponta
