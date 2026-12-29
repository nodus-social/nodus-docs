---
title: "Streaming & Lease Rules"
description: "Lease lifecycle, prev_to_seq continuity, 410 recovery, and AP suppression pairing rules"
---

<!-- GENERATED FROM spec/relations/stream_exchange.xml — DO NOT EDIT DIRECTLY -->

## Continuity & AP Deduplication

Every `stream_batch` carries the peer's previous `to_seq` as `prev_to_seq`. When `prev_to_seq > last_applied_seq`, the subscriber buffers incoming batches in a bounded ring and executes `pull_delta` before draining contiguously. On HTTP `410 cursor_expired`, the subscriber runs `nodus_sync_dedup.reconcile_buckets` -> `reconcile_inventory` -> `fetch_entities`, then resumes `pull_delta` from `reconcile_seq`.

Revoking a lease via `delete_lease` or allowing `expires_at` to elapse immediately restores standard outbound ActivityPub delivery for the peer.

## Exchanges

### `create_lease_ex`

- **Request:** `nodus_sync_stream.create_lease` → **Answer:** `sync_lease`, `sync_error_body` (non-idempotent, ordering: per_peer)
- Enforces full_sync_policy allowlist and max_active_leases_per_peer.

### `delta_ex`

- **Request:** `nodus_sync_stream.pull_delta` → **Answer:** `delta_event`, `sync_error_body` (idempotent, ordering: per_lease_seq)
- Returns coalesced mutations by default; emits 410 cursor_expired when after_seq < log_floor_seq.

### `stream_ex`

- **Request:** `nodus_sync_stream.open_stream` → **Answer:** `nodus_sync_stream.stream_batch`, `nodus_sync_stream.stream_gap`, `nodus_sync_stream.stream_heartbeat` (idempotent, ordering: per_lease_seq)
- Instant serialize-once multiplexed delivery over SSE or WebSocket upgrade.

### `snapshot_ex`

- **Request:** `nodus_sync_stream.pull_snapshot` → **Answer:** `sync_error_body` (idempotent, ordering: snapshot_anchored)
- Captures snapshot_seq on page 1 and echoes it through all remaining scopes.
