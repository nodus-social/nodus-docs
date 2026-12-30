---
title: "Invariant Verification Matrix"
description: "Canonical registry of verified INV-* rules across all four Nodus books."
---

<!-- GENERATED FROM spec/invariants.xml — DO NOT EDIT DIRECTLY -->

Every invariant declared in `spec/invariants.xml` carries an explicit verification method enforced by `deno task spec:check`.

| ID | Book | Severity | Title | Verification / Enforcement |
| --- | --- | --- | --- | --- |
| `INV-AP-01` | Protocols | MUST | Digest Before Signature Verification | nodus-server-federation::prepare unit tests verify digest check and clock skew before key lookup. |
| `INV-AP-02` | Protocols | MUST | Control Activities Stay on ActivityPub | nodus-server-store::delivery::tests::ap_scope_mapping_only_suppresses_public_content_activities. |
| `INV-BE-01` | Backend | MUST | Edition 2021 and Zero Warnings | CI runs cargo fmt --check and cargo clippy --workspace --lib --bins -- -D warnings on nodus-backend. |
| `INV-BE-02` | Backend | MUST | API Never Names SQL Tables | All SQL queries and transactions live inside nodus-backend/crates/store. |
| `INV-FED-01` | Protocols | MUST | Per-Host Backfill Politeness | backfill/graph.rs host serialization + sync-listener::client::tests::retry_after_is_clamped_to_polite_bounds. |
| `INV-FED-02` | Protocols | MUST | No Premature Graph Diff-Stop | account_graph_backfill.completed_at IS NOT NULL checked before any diff-stop. |
| `INV-HOST-01` | Hosting | MUST | Private AIO Control Port | nodus-aio binds 127.0.0.1:8080; Docker socket control plane is never published externally. |
| `INV-HOST-02` | Hosting | MUST | Trusted Proxy Client IP Extraction | nodus-auth reads forwarded client IP headers strictly from NODUS_TRUSTED_PROXIES. |
| `INV-HOST-03` | Hosting | MUST | Forward-Only Readiness Gate | Store::ready() checks SELECT 1 and zero pending/failed rows in _sqlx_migrations. |
| `INV-SDK-01` | Frontend & SDK | MUST | Canonical nodus-protocol Consumption | nodus-web depends directly on nodus-protocol with zero direct nodus-mastodon references. |
| `INV-SYNC-01` | Protocols | MUST | Public-Only Sync Surface | crates/store/src/sync.rs enforces visibility='public', deleted_at IS NULL, public groups; sync_emit.rs guards writes. |
| `INV-SYNC-02` | Protocols | MUST | Origin-Only Anti-Loop Default | nodus-sync-protocol::types::tests::filter_respects_origin_only_and_watch_lists + sync-provider allowlist test. |
| `INV-SYNC-03` | Protocols | MUST | Monotonic Log Floor Compaction | store::sync::compact_expired atomically updates GREATEST(log_floor_seq, cutoff_seq). |
| `INV-SYNC-04` | Protocols | MUST | Credit-Based Backpressure Isolation | nodus-sync-protocol::flow::tests::credit_bucket_pauses_and_resumes_independently + sync-provider session test. |
| `INV-SYNC-05` | Protocols | MUST | Deterministic Idempotent Replay | nodus-sync-protocol::gap::tests::builds_ack_window_and_missing_ranges + store::sync idempotent apply. |
| `INV-SYNC-06` | Protocols | MUST | Bounded Loop-Free and Spoof-Safe Relaying | nodus-sync-protocol::flow::tests::relay_guard_blocks_loops_ttl_and_hops + codec::tests::unsigned_relay_forces_ref_only. |
| `INV-WEB-01` | Frontend & SDK | MUST | No Passive Loading Banners | #nodus-page SSR islands + prefetch.rs 0 ms cache-hit commit with skeleton placeholders only on cold/backfill SSR. |
| `INV-WEB-02` | Frontend & SDK | MUST | nodus-ui Guard Suite | cargo test -p nodus-ui passes a11y, button, typography, blurhash, and sensitive-overlay guard tests. |
