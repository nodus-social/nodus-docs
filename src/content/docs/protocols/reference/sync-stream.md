---
title: "NSP v1 Stream Contract"
description: "Level 2 leases, coalesced delta catch-up, cold-start snapshot, and live SSE/WS stream"
---

<!-- GENERATED FROM spec/contracts/sync_stream.xml — DO NOT EDIT DIRECTLY -->

> Pure wire contract (`part="protocol"`) generated from `spec/contracts/sync_stream.xml`. Verified against `server-sdk/crates/sync-protocol` via `protocol.json`.

## interface `nodus_sync_stream` (`stream`)

Authenticated Level 2 endpoints backed by sync_lease and the 7-day sync_event log

### `create_lease` — `POST /federation/sync/v1/leases`

Open a scoped subscription lease with optional suppress_ap_push

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `requested_scopes` | `array<sync_scope>` | no | Requested public scopes |
| `filter` | `sync_filter` | no | Watch or instance_public filter |
| `requested_ttl_secs` | `uint64` | yes | Desired lease TTL |
| `suppress_ap_push` | `bool` | no | Suppress redundant public AP pushes while active |

### `get_lease` — `GET /federation/sync/v1/leases/{lease_id}`

Read an owned lease and its current cursor watermark

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Target lease identifier |

### `patch_lease` — `PATCH /federation/sync/v1/leases/{lease_id}`

Renew TTL or update scopes, filter, or AP suppression in place

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Target lease identifier |
| `filter` | `sync_filter` | yes | Updated filter |
| `requested_ttl_secs` | `uint64` | yes | Extended TTL |

### `delete_lease` — `DELETE /federation/sync/v1/leases/{lease_id}`

Revoke an active lease and resume standard ActivityPub pushes

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Target lease identifier |

### `pull_delta` — `POST /federation/sync/v1/delta`

Fetch a bounded, optionally coalesced historical event range

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Owned active lease |
| `after_seq` | `uint64` | no | Exclusive starting sequence |
| `up_to_seq` | `uint64` | yes | Inclusive upper sequence bound |
| `coalesce` | `bool` | no | Collapse redundant upserts/counters (default true) |

### `open_stream` — `GET /federation/sync/v1/stream`

Open live SSE or WebSocket upgrade stream anchored at after_seq or Last-Event-ID

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Owned active lease |
| `after_seq` | `uint64` | yes | Resume cursor |

### `open_session` — `GET /federation/sync/v1/session`

Open multiplexed multi-lease WS/WebTransport session with credits, ACK windows, and zstd negotiation

### `ack_lease` — `POST /federation/sync/v1/leases/{lease_id}/ack`

Submit contiguous ACK watermark and selective NACK ranges for SSE/HTTP-fallback peers

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Owned active lease |
| `ack_through_seq` | `uint64` | no | Contiguous applied watermark |
| `nack_ranges` | `array<seq_range>` | no | Bounded missing sequence holes |

### `pull_snapshot` — `POST /federation/sync/v1/snapshot`

Paginate public-only baseline state anchored at snapshot_seq

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Owned active lease |
| `scope` | `sync_scope` | no | Target public scope |
| `snapshot_seq` | `uint64` | yes | Anchor captured from first page |

### event `stream_batch`

Live delta_batch SSE/WS frame carrying pre-serialized event JSON

| Field | Type | Description |
| --- | --- | --- |
| `batch` | `delta_batch` | Continuity-chained live batch |

### event `stream_gap`

Provider overflow notice instructing pull_delta or reconcile

| Field | Type | Description |
| --- | --- | --- |
| `action` | `gap_action` | Recommended recovery action |
| `missed_from_seq` | `uint64` | First dropped sequence |
| `missed_to_seq` | `uint64` | Last dropped sequence |

### event `stream_heartbeat`

15s keep-alive carrying head_seq for drift detection

| Field | Type | Description |
| --- | --- | --- |
| `head_seq` | `uint64` | Current provider log head |
| `ts` | `timestamp` | Server UTC timestamp |

### event `stream_paused`

Per-lease pause notice emitted when receiver frame or byte credits reach zero

| Field | Type | Description |
| --- | --- | --- |
| `lease_id` | `string` | Paused lease identifier |
| `head_seq` | `uint64` | Current provider log head |
| `reason` | `string` | Pause cause (e.g. credits_exhausted) |

### event `stream_nack_batch`

Selective retransmission fulfilling a missing range from ack_window_request

| Field | Type | Description |
| --- | --- | --- |
| `batch` | `delta_batch` | Retransmitted delta_batch |
