# @punyts/magnetic

Magnetic is an AI app builder on StateUI: people sign in, describe an app, and watch an agent build it as a live
StateUI app. This package is Magnetic as StateUI: its system seed, which `@punyts/statenet-server` serves as its
product (`statenet-server serve --product <this folder>`). It has no server code.

- `seed/`: the system seed (owner 1): every page as a StateUI app (Your apps, sign-in, the editor, Admin, an org's
  settings, agent use, connections, data, requests, the error and busy pages), Magnetic's theme, the settings dataset
  (`settings`, filled only while empty) and the `personSettings` model the server checks people's settings against.
- `seed.embeddings.json`: the seed's search vectors for the server's model, so a server copies them instead of
  embedding them.
- `scripts/buildSystemSeed.mjs`, `scripts/system/`: the sources the seed is built from, through stateui-mcp's tools
  (`npm run system:build`).
- `brand/`: the logo.

The design is `docs/design/statenet-server.md` and `docs/design/magnetic-pages-stateui.md` in the workspace.

## License

FSL-1.1-ALv2, the Functional Source License 1.1 with Apache-2.0 as the future license. See `LICENSE`. Anyone may use, change and redistribute this software for any purpose except a competing product or service; each release becomes Apache-2.0 two years after it is made available. The punyts libraries it uses are Apache-2.0.
