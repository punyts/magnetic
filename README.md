# @punyts/magnetic

Magnetic is an AI app builder on StateUI: people sign in, describe an app, and watch an agent build it as a live
StateUI app. The design is `docs/design/magnetic-v1.md` in the workspace.

Its server moved into the statenet libraries (docs/design/statenet-seed.md, stage 5c):

- `@punyts/statenet/edge`: the routes, pages, texts, the editor's server and the agent service (statenet's README,
  "The browser edge");
- `@punyts/statenet-pg/edge`: the stores in Postgres;
- `@punyts/stateui-pg/serve`: the composer and the `stateui-pg` command, which the Docker image runs (stateui-pg's
  README, "Serve", lists the commands and the `EDGE_*` environment);
- the workspace's `e2e/`: the Playwright suite, and `.github/workflows/ci.yml`: the checks.

This package keeps the changelog, the licence and `brand/` (the logo's art).
