# @punyts/magnetic

Magnetic is an AI app builder on StateUI: people sign in, describe an app, and watch an agent build it as a live
StateUI app. This package is its server: the browser edge of `@punyts/statenet/edge` composed over Postgres, and the
`magnetic` command the Docker image runs. The design is `docs/design/magnetic-v1.md` in the workspace.

What it builds on:

- `@punyts/statenet/edge`: the routes, pages, texts, the editor's server and the agent service (statenet's README,
  "The browser edge");
- `@punyts/statenet-pg` and `/edge`: the database, migrations, roles, the node's and the edge's stores;
- `@punyts/stateui-pg`: StateUI's workspace tables, the part read model, embeddings and search;
- `@punyts/stateui-mcp` and `@punyts/stateui-components`: the agent's browser and the component library.

## API

- `pgEdgeBackend(db, { embedder, embedEveryMs, report, agentBrowsers })`: the edge's `EdgeBackend`. Its stores are
  statenet-pg's and stateui-pg's workspace tables; its node pieces are statenet-pg's (`PgAuthorityKeys`,
  `PgDirectory`, `aggregateStorage` with `workspaceSaves`, local claims, the part-change feed); search over the
  embeddings comes with an embedder (`Search`, `CatalogEmbeddings`, `RecordSimilarity`, the agent's `parts_search`,
  `chat_recall` and `data_similar`, logic's `similar`); the component library is `@punyts/stateui-components`
  (`componentLibrary()`).
- `chromiumAgentBrowsers()`: the agent's headless browsers, one Chromium (stateui-mcp's `SharedChromium`) with a
  context per workspace signed in as its agent, each preview a `BrowserPreview` over the workspace's hub.
- `startPgEdge(options)`: `startEdge` over `pgEdgeBackend`, with `database`, `embedder` and `agentBrowser` beside the
  edge's options; it answers the running edge with `database`, `index` and `similarity`.
- `ALL_MIGRATIONS`: statenet-pg's, the edge's and stateui-pg's, in order. `AGGREGATE_READS`.
- `@punyts/magnetic/testing`: `edgeTestDatabase()` and `roleDatabases(test)` (the hosted roles over a test schema).

## The command

`magnetic [serve|migrate|import|reindex|seed-embeddings|feedback|aggregate|relay-certificate]`; `magnetic --help` lists
every option.
Its environment variables are `EDGE_*`, such as `EDGE_DATABASE_URL`, `EDGE_SECRET_KEY`, `EDGE_PUBLIC_ORIGIN`;
`EDGE_MAIL_SERVICE` names the service in the emails and is needed with `EDGE_MAIL_FROM`. The service's name, the
beta's places, the amounts of agent use to buy, the server orgs' names and the operator and privacy contact are not
options: they are the system owner's dataset `settings`, which admins edit on Admin, Settings (`/admin/settings`).

It reports the advisory locks it holds as `magnetic.lock` (the key's kind, `files` or `errors`, and the `ms` waited).

From the workspace root: `npm run db`, `npm run edge:build`, then `npm run edge` (dev users alice and bob, the mock
provider and agent), `npm run edge:beta` (the beta as hosted, `docker/beta.dev.env`) or `npm run edge:live` (the
real Claude API with `ANTHROPIC_API_KEY` from the root `.env`). Open `http://127.0.0.1:4300/`.

## Develop

```bash
npm run build
npm test              # needs the test database; the route tests run over HTTP
npm run test:browser  # the agent's browser and the editor in Chromium (src/server/*.browser.test.ts)
```

The test database is `PUNYTS_TEST_DATABASE_URL`, or the one `npm run db` starts in Docker
(`postgres://magnetic:magnetic@127.0.0.1:5433/magnetic`). The workspace's Playwright suite (`e2e/`, `npm run e2e`
from the root) runs the edge from this package's `dist`.

`brand/` holds the logo's art.
