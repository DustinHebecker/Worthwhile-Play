# Architecture decision records

Short, durable records of decisions that are not obvious from the code. New ADR: copy the structure (Context, Decision, Consequences), next number, status `Accepted`/`Superseded by NNNN`. Changes to the spec, shared contracts or the backlog require an ADR.

| ADR | Title |
|---|---|
| [0001](0001-monorepo-typescript-vanilla-dom.md) | TypeScript monorepo, pnpm, Vite, framework-free DOM |
| [0002](0002-game-module-contract.md) | GameModule contract, seeded determinism and save envelope |
| [0003](0003-localization-ui-vs-content.md) | 16 UI locales, separate content languages |
| [0004](0004-cloudflare-workers-static-assets.md) | Cloudflare Workers Static Assets (superseded) |
| [0005](0005-legal-notice-outside-git.md) | Legal-notice data injected at build time |
| [0006](0006-multi-agent-workflow.md) | Orchestrator and feature agents |
| [0007](0007-license.md) | Source-available license (PolyForm Perimeter 1.0.0) |
| [0008](0008-cloudflare-pages.md) | Cloudflare Pages (supersedes 0004) |
| [0009](0009-strategy-engine-api.md) | Shared strategy engine and its API |
| [0010](0010-communication-and-reading-evaluation.md) | Deterministic evaluation for reading and communication exercises |
| [0011](0011-per-locale-game-content.md) | Per-locale game content, loaded by an optional `preload` hook |
| [0012](0012-game-library.md) | Per-game library for things players create |
| [0013](0013-decks-made-with-an-ai.md) | Decks made with an AI: a guide link and direct import links |
| [0014](0014-adventure-engine.md) | Adventure engine: declarative content, checker-proven completability |
| [0015](0015-setup-in-game.md) | Games whose first screen is their own setup (`setupInGame`) |
| [0016](0016-shared-playing-cards.md) | Shared playing-card package (`@wp/cards`) |
| [0017](0017-start-screen-settings.md) | One start screen with host-drawn settings (amends 0002, narrows 0015) |
| [0021](0021-mutation-budget.md) | Mutation-testing budget: changed lines on PRs, a rotating weekly sample, full runs on demand |
| [0022](0022-rc-racing.md) | RC-Racer: three.js in the game chunk, own arcade physics, tracks as data |
| [0023](0023-rc-flight.md) | RC Flyer: own flight model, places as solids with distances, shared `@wp/scene3d` |
| [0024](0024-snow-glide.md) | Snow glide: one body for riding, falling and gliding; the mountain as a function of the way |
| [0025](0025-one-device-together.md) | Games for several people at one device: `metadata.players`, `@wp/party`, secrets, content rules |
