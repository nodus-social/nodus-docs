# Nodus Documentation

Hybrid documentation portal for **Nodus**:

- **Astro 7 + Starlight** (`src/content/docs/`) for clean, searchable Markdown/MDX across **5
  focused books**, with compile-time inline SVG Mermaid diagrams (`plugins/remark-mermaid-svg.mjs`
  reusing `scripts/diagrams/index.ts`).
- **Strict XML Protocol Spec Compiler** (`spec/` + `scripts/spec/` under Deno 2) validating pure
  wire contracts, exchange rules, and `INV-*` invariants — generating both Starlight reference pages
  (`src/content/docs/protocols/reference/*.md`) and **`spec/generated/protocol.json`**, which is
  embedded and verified by Rust conformance tests in `server-sdk/crates/sync-protocol` and
  `nodus-backend/services/sync-provider`.

## The Five Books

| Book                        | Path                             | Focus                                                                                                                                      |
| --------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **1. About Nodus**          | `src/content/docs/overview/`     | What Nodus is, comparisons vs Mastodon/Misskey, features, approaches & design decisions                                                    |
| **2. Server Hosting**       | `src/content/docs/hosting/`      | Nodus AIO, 8-role Docker Compose, Caddy HTTP/3 routing, env vars, operations                                                               |
| **3. Protocols**            | `src/content/docs/protocols/`    | ActivityPub baseline, Misskey hybrid federation, Nodus Sync Protocol v1 (`nodus.sync.v1`), generated XML wire contracts & invariant matrix |
| **4. Backend Development**  | `src/content/docs/backend/`      | `nodus-backend` (Rust 2021), `server-sdk` (Rust 2024), services, storage migrations, backfill, media/auth, archived recommender notes      |
| **5. Frontend, APIs & SDK** | `src/content/docs/frontend-sdk/` | HTTP/SSE/WS APIs, `nodus-sdk` state machine, 3rd-party client guide, `nodus-web` SSR/CSR, UI/a11y/mobile perf                              |

## Commands

Requires Deno `2.x` and Node `24.x`:

```sh
# 1. Validate XML spec, emit protocol.json + reference/*.md, sync into ../server-sdk
deno task spec:build
deno task spec:sync
deno task ci

# 2. Run / build the Astro Starlight portal
npm install
npm run dev
npm run build
npm run build:all   # spec:build + astro build
```

The published portal is the long-form reference; the root `ARCHITECTURE.md` holds the
implementation-facing data-flow and interactivity contract used by contributors and agents.
