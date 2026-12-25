# magnetic: Magnetic as StateUI

Magnetic, the AI app builder, as StateUI documents: its system seed (owner 1) and the build that makes it. This folder
is its own git repo (`punyts/magnetic`) inside the punyts workspace; read `../CLAUDE.md` first. It holds no server
code: statenet-server (`../statenet-server`) serves it with `--product ../magnetic`. It is not an npm workspace and has no
dependencies: `npm run clone:magnetic` in the workspace clones it, and its build and test use the workspace's root
`node_modules` (`npm test --prefix magnetic` from the root). Design:
`../docs/design/statenet-server.md`, `magnetic-pages-stateui.md`, `statenet-seed.md` (stage 4).

## What is here
- `seed/`: the system seed, one JSON file per part (`component/`, `model/`, `theme/`, `data/`; `kept.json` names
  the datasets a start fills only while they are empty). Never edit it by hand: it is the build's output.
- `seed.embeddings.json`: the seed's vectors, written by `statenet-server seed-embeddings --product ../magnetic`.
- `scripts/buildSystemSeed.mjs` and `scripts/system/`: each page as an app, made through stateui-mcp's tools as an
  agent would (`npm run system:build` after `npm run build` in the workspace; `-- --shots <dir>` writes screenshots,
  `-- --only a,b` builds and checks only those pages).
- `test/systemSeed.test.ts`: the seed is the build of its sources, every part has its starter id, the facts the edge
  writes are fields of the editor's models, every page is translated.
- `knowledge/`: the corpus of the agent's `knowledge_search` (`chunks.json`, `vectors/<kind>.json`), written by
  `npm run knowledge:build` from the workspace's `docs/research` (`scripts/knowledge/`); never edit it by hand.
  `test/knowledge.test.ts` checks it is the build. Design: `../docs/design/magnetic-knowledge.md`.
- `brand/`: the logo; statenet's `src/edge/http/logo.ts` must match `logo.svg`.

## Rules
- A page's sources change, then `npm run system:build`, then `npm test`; commit the sources and `seed/` together.
- The edge reads pages, ids and contracts by name (statenet's `src/edge/pages/contracts.ts`, `src/edge/editor/EditorApp.ts`): renaming
  an app, a node id or a record changes statenet in the same piece of work.
- Texts are in en, de, fr and es (`scripts/system/texts.mjs` and the pages' `TEXTS`); the admin page is English only.
