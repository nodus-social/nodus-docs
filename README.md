# Nodus Documentation

Compilable, specification-checked documentation for the **Nodus** ecosystem, built with Deno, XML,
Preact, Tailwind v4, and deterministic inline SVG Mermaid diagrams (adapted from the `charterfall` /
`CanvasVR-protocol` compiler pipeline).

## Four Cleanly Separated Books

| Book                        | Source directory              | Audience                                                                                                                                                                             |
| --------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **1. Server Hosting**       | `documentation/hosting/`      | Operators & self-hosters (Nodus AIO, multi-role Docker, Caddy HTTP/3, env vars, ops)                                                                                                 |
| **2. Protocols**            | `documentation/protocols/`    | ActivityPub baseline, Misskey hybrid federation, Nodus Sync Protocol v1 (`nodus.sync.v1`), pure wire contracts (`contracts/`), exchange rules (`relations/`), and `verification.xml` |
| **3. Backend Development**  | `documentation/backend/`      | `nodus-backend` (Rust 2021), `nodus-server-sdk` (Rust 2024), storage migrations, services, backfill, media/auth/translation, and `nodus-recommender`                                 |
| **4. Frontend, APIs & SDK** | `documentation/frontend-sdk/` | Provided HTTP/SSE/WS APIs, `nodus-sdk` client state machine, and `nodus-web` Leptos SSR/CSR                                                                                          |

## Commands

Requires Deno `2.x`:

```sh
deno install --allow-scripts
deno task build       # validate XML and generate build/generated/ + update documentation/PLAN.md
deno task check       # verify build/generated/ matches documentation/ byte-for-byte
deno task test        # run XML, diagram, validator, and full-pipeline tests
deno task fmt         # format TypeScript and XML
deno task lint        # lint TypeScript pipeline and tests
deno task typecheck   # typecheck scripts and tests
deno task ci          # fmt:check, lint, typecheck, test, check
```

## Authoring Rules

- **`part="protocol"` stays pure.** Contract files under `documentation/protocols/contracts/` may
  declare only `<enum>`, `<message>`, and `<interface>`. Prose `<section>`, `<exchange>`,
  `<state-machine>`, `<formula>`, and `<invariant>` are rejected by the validator.
- **`part="relation"` owns `<exchange>` pairings.** Only `documentation/protocols/relations/` may
  declare `<exchange>`, verified against declared contract interfaces and calls.
- **100% `INV-*` verification coverage.** Every `<invariant id="INV-...">` declared in any book must
  be cited in `documentation/protocols/verification.xml`.
- **Diagrams compile deterministically.** Fenced `` ```mermaid `` blocks compile at build time into
  deterministic inline `<svg>` with integer coordinates.
