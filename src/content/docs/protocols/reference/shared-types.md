---
title: "Shared NSP v1 Types"
description: "Canonical enums and wire DTOs matching server-sdk/crates/sync-protocol 1-to-1"
---

<!-- GENERATED FROM spec/contracts/shared_types.xml — DO NOT EDIT DIRECTLY -->

> Pure wire contract (`part="protocol"`) generated from `spec/contracts/shared_types.xml`. Verified against `server-sdk/crates/sync-protocol` via `protocol.json`.

## enum `conformance_level`

Protocol conformance levels advertised in sync_manifest

| Variant | Value | Meaning |
| --- | --- | --- |
| `dedup` | 0 | Stateless eventless reconciliation without leases or event log |
| `stream` | 1 | Stateful leases, 7-day event log, delta, stream, and snapshot |

## enum `full_sync_policy`

Policy governing instance_public full-sync leases

| Variant | Value | Meaning |
| --- | --- | --- |
| `allowlist` | 0 | Default: only operator-allowlisted peer domains |
| `open` | 1 | Any verified non-blocked peer domain |
| `disabled` | 2 | Full-sync leases rejected |

## enum `sync_scope`

Subscribable public data scopes in dependency order

| Variant | Value | Meaning |
| --- | --- | --- |
| `emojis` | 0 | Public custom emojis |
| `profiles` | 1 | Public actor profiles |
| `groups` | 2 | Public feed groups |
| `libraries` | 3 | Public libraries |
| `statuses` | 4 | Public statuses |
| `deletes` | 5 | Public deletion tombstones |
| `threads` | 6 | Public thread structure |
| `interactions` | 7 | Globally coalesced status counters |
| `graphs` | 8 | Public follow/boost graphs |
| `public_timeline` | 9 | Public timeline feed stream |

## enum `sync_op`

Mutation kind carried on delta_event

| Variant | Value | Meaning |
| --- | --- | --- |
| `upsert` | 0 | Create or update entity state |
| `delete` | 1 | Explicit removal |
| `tombstone` | 2 | Versioned tombstone preserving deletion |
| `counters` | 3 | Coalesced interaction counter update |

## enum `entity_kind`

Entity discriminator for versions and reconciliation buckets

| Variant | Value | Meaning |
| --- | --- | --- |
| `status` | 0 | Public status or note |
| `account` | 1 | Public actor profile |
| `thread` | 2 | Public thread |
| `graph` | 3 | Public relationship edge |
| `group` | 4 | Public feed group |
| `library` | 5 | Public library |
| `emoji` | 6 | Custom emoji |

## enum `filter_mode`

Scope matching mode on leases, snapshots, and reconciliation

| Variant | Value | Meaning |
| --- | --- | --- |
| `watch` | 0 | Match only listed actor and entity URIs |
| `instance_public` | 1 | Match all policy-permitted public entities |

## enum `gap_action`

Recovery directive carried inside stream_gap

| Variant | Value | Meaning |
| --- | --- | --- |
| `pull_delta` | 0 | Fill missed range via POST /delta |
| `reconcile` | 1 | Execute Level 1 SHA-256 reconciliation |

## enum `compression_codec`

Negotiated wire compression codec for NSP v1 batches and HTTP bodies

| Variant | Value | Meaning |
| --- | --- | --- |
| `identity` | 0 | Uncompressed JSON |
| `zstd` | 1 | Zstandard frame compression |
| `gzip` | 2 | Gzip compression fallback |

## enum `payload_tier`

Control-stream payload sizing policy for delta events

| Variant | Value | Meaning |
| --- | --- | --- |
| `ref_only` | 0 | Emit metadata and payload_ref only; receiver fetches bodies out-of-band |
| `inline_compact` | 1 | Inline payloads up to max_inline_bytes; spill larger objects to payload_ref |
| `inline_full` | 2 | Inline payloads up to the hard frame cap while keeping media out-of-band |

## enum `sync_error_code`

Canonical non-2xx NSP error codes

| Variant | Value | Meaning |
| --- | --- | --- |
| `invalid_request` | 0 | Malformed JSON or missing fields |
| `invalid_range` | 1 | after_seq exceeds up_to_seq |
| `signature_invalid` | 2 | HTTP Signature or Digest failure |
| `clock_skew` | 3 | Missing or stale Date header |
| `peer_suspended` | 4 | Peer domain is blocked |
| `scope_denied` | 5 | Requested scope not granted |
| `policy_denied` | 6 | Blocked by full_sync_policy |
| `lease_not_found` | 7 | Unknown or unowned lease |
| `lease_limit_reached` | 8 | Active lease cap exceeded |
| `stream_limit_reached` | 9 | Active stream cap exceeded |
| `cursor_expired` | 10 | after_seq older than log_floor_seq |
| `lease_expired` | 11 | Lease expired or revoked |
| `unsupported_version` | 12 | Unsupported protocol version |
| `limit_exceeded` | 13 | Batch or filter size exceeds policy |
| `rate_limited` | 14 | Honor Retry-After cooldown |
| `peer_paused` | 15 | Domain pause active |
| `sync_unavailable` | 16 | Transient provider storage failure |

## struct `transport_caps`

Transport capabilities advertised in sync_manifest

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `http3` | `bool` | no | Edge proxy supports HTTP/3 (QUIC) |
| `http2` | `bool` | no | Supports HTTP/2 |
| `sse` | `bool` | no | Supports Server-Sent Events stream |
| `websocket` | `bool` | no | Supports WebSocket upgrade |
| `rfc9220_ws_over_h3` | `bool` | no | Supports RFC 9220 WebSocket over HTTP/3 |
| `webtransport` | `bool` | no | Supports WebTransport over HTTP/3 where configured |
| `multiplexed_session` | `bool` | no | Supports multi-lease session multiplexing on /session |
| `encodings` | `array<compression_codec>` | no | Supported frame and body compression codecs |
| `webtransport_endpoint` | `string` | yes | Optional WebTransport endpoint URL when distinct from base_url |
| `alt_svc` | `string` | yes | Alt-Svc header value when HTTP/3 is active |

## struct `sync_endpoints`

Endpoint paths advertised in sync_manifest

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `leases` | `string` | no | Base path for lease lifecycle endpoints |
| `lease_ack` | `string` | no | Path template for REST ACK windows and selective NACKs |
| `delta` | `string` | no | Path for coalesced delta catch-up |
| `stream` | `string` | no | Path for live SSE/WS stream |
| `session` | `string` | no | Path for multiplexed multi-lease WS/WebTransport session |
| `snapshot` | `string` | no | Path for cold-start snapshot pagination |
| `reconcile_check` | `string` | no | Path for 1-RTT version check |
| `reconcile_buckets` | `string` | no | Path for SHA-256 bucket digests |
| `reconcile_inventory` | `string` | no | Path for mismatched bucket inventory |
| `fetch` | `string` | no | Path for targeted entity fetch |

## struct `sync_policy`

Operational limits advertised in sync_manifest

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `full_sync_policy` | `full_sync_policy` | no | Access rule for instance_public leases |
| `event_retention_secs` | `uint64` | no | Retained event log window (default 604800) |
| `interactions_coalesce_ms` | `uint64` | no | Global dirty-status grouping window (default 3000) |
| `default_batch_window_ms` | `uint64` | no | Default live batch delay (0 for instant fan-out) |
| `max_batch_window_ms` | `uint64` | no | Maximum allowed live batch delay |
| `default_lease_ttl_secs` | `uint64` | no | Default lease TTL (default 86400) |
| `max_lease_ttl_secs` | `uint64` | no | Maximum lease TTL (default 604800) |
| `max_active_leases_per_peer` | `uint` | no | Max concurrent leases per peer domain |
| `max_active_streams_per_peer` | `uint` | no | Max concurrent SSE/WS streams per peer |
| `max_watched_actors` | `uint` | no | Max watched actor URIs per lease |
| `max_watched_entities` | `uint` | no | Max watched entity URIs per lease |
| `max_delta_events` | `uint` | no | Max events per delta page |
| `max_snapshot_page` | `uint` | no | Max items per snapshot page |
| `max_fetch_items` | `uint` | no | Upper bound on items per fetch call |
| `max_reconcile_check_items` | `uint` | no | Upper bound on items per reconcile/check call |
| `max_batch_events` | `uint64` | no | Maximum events packed into one live delta_batch |
| `max_batch_bytes` | `uint64` | no | Maximum serialized bytes packed into one live delta_batch |
| `max_inline_bytes` | `uint64` | no | Default inline payload byte cap before spilling to payload_ref |
| `max_nack_ranges` | `uint64` | no | Maximum selective NACK ranges allowed per ack_window_request |
| `max_relay_hops` | `uint64` | no | Hard cap on forwarding hops for relayed events |
| `default_credit_frames` | `uint64` | no | Default initial frame credit per attached lease |
| `default_credit_bytes` | `uint64` | no | Default initial byte credit per attached lease |

## struct `sync_manifest`

Discovery document returned by GET /.well-known/nodus-sync

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `protocol` | `string` | no | Constant nodus.sync.v1 |
| `conformance` | `array<conformance_level>` | no | Supported conformance levels |
| `instance` | `string` | no | Canonical HTTPS base URL |
| `origin_host` | `string` | no | Authoritative federation host |
| `transports` | `transport_caps` | no | Supported transport capabilities |
| `scopes` | `array<sync_scope>` | no | Supported public scopes |
| `policy` | `sync_policy` | no | Provider operational policy |
| `endpoints` | `sync_endpoints` | no | API endpoint paths |
| `log_floor_seq` | `uint64` | no | Oldest retained event sequence |
| `log_head_seq` | `uint64` | no | Newest committed event sequence |

## struct `sync_filter`

Subscription filter evaluated on both live fan-out and historical queries

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `mode` | `filter_mode` | no | watch or instance_public |
| `actors` | `array<string>` | no | Watched actor URIs in watch mode |
| `entities` | `array<string>` | no | Watched entity URIs in watch mode |
| `origin_only` | `bool` | no | Export only entities whose origin_host equals publisher |
| `include_replies` | `bool` | no | Include reply statuses |
| `include_reblogs` | `bool` | no | Include reblog statuses |
| `exclude_tags` | `array<string>` | no | Case-insensitive excluded hashtags |
| `allow_relay` | `bool` | no | Opt in to receiving bounded non-origin relay hints |
| `max_relay_hops` | `uint64` | no | Maximum accepted relay hop count (clamped to provider policy) |
| `relay_origins` | `array<string>` | no | Optional allowlist of origin domains accepted via relay |

## struct `sync_lease`

Active subscription lease state

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Opaque nsp_ prefixed ULID |
| `peer_domain` | `string` | no | Verified subscriber domain |
| `granted_scopes` | `array<sync_scope>` | no | Approved scopes |
| `denied_scopes` | `array<sync_scope>` | no | Denied scopes |
| `filter` | `sync_filter` | no | Active event filter |
| `batch_window_ms` | `uint64` | no | Live batch delay (0 for instant) |
| `suppress_ap_push` | `bool` | no | Skip redundant public AP pushes while active |
| `payload_tier` | `payload_tier` | no | Inline vs reference payload delivery tier |
| `max_inline_bytes` | `uint64` | no | Per-lease inline payload byte cap before spilling to payload_ref |
| `max_events_per_sec` | `uint64` | yes | Optional token-bucket event pacing cap |
| `max_bytes_per_sec` | `uint64` | yes | Optional token-bucket byte pacing cap |
| `created_at` | `timestamp` | no | Lease creation timestamp |
| `expires_at` | `timestamp` | no | Lease expiry timestamp |
| `cursor_seq` | `uint64` | no | Last acknowledged sequence watermark |

## struct `seq_range`

Inclusive sequence range used in selective NACK recovery

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `from_seq` | `uint64` | no | First missing sequence (inclusive) |
| `to_seq` | `uint64` | no | Last missing sequence (inclusive) |

## struct `ack_window_request`

Deterministic contiguous ACK watermark with optional selective NACKs

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Target lease identifier |
| `ack_through_seq` | `uint64` | no | Highest contiguous sequence durably applied |
| `nack_ranges` | `array<seq_range>` | no | Bounded missing sequence holes requested for retransmission |

## struct `credit_grant`

Receiver-advertised flow-control credits for one lease

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Target lease identifier |
| `add_frames` | `uint64` | no | Additional delta_batch frames allowed |
| `add_bytes` | `uint64` | no | Additional serialized bytes allowed |
| `max_rate_events_per_sec` | `uint64` | yes | Optional dynamic event pacing update |

## struct `payload_ref`

Out-of-band reference for spilled or ref_only event payloads

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `entity_kind` | `entity_kind` | no | Entity discriminator |
| `entity_uri` | `string` | no | Canonical entity URI |
| `version` | `uint64` | no | Version matching the referenced payload |
| `byte_size` | `uint64` | no | Canonical UTF-8 JSON byte length |
| `sha256` | `string` | no | Lowercase hex SHA-256 of canonical payload |

## struct `relay_meta`

Bounded loop-free forwarding metadata for non-origin relay hints

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `hop_count` | `uint64` | no | Current hop distance from origin (0 at origin) |
| `max_hops` | `uint64` | no | Hard hop ceiling for this event |
| `expires_at` | `timestamp` | no | TTL timestamp after which peers must not forward |
| `origin_seq` | `uint64` | no | Sequence number on the origin publisher |
| `via` | `array<string>` | no | Ordered forwarding peer domains |
| `dedup_hint` | `string` | no | SHA-256(origin_host, entity_kind, entity_uri, version) |
| `origin_proof` | `string` | yes | Optional origin signature enabling inline relay bodies |

## struct `delta_event`

Single ordered mutation event emitted by the provider

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `seq` | `uint64` | no | Monotonic log sequence number |
| `occurred_at` | `timestamp` | no | Commit timestamp |
| `scope` | `sync_scope` | no | Event scope |
| `op` | `sync_op` | no | Mutation operation |
| `entity_kind` | `entity_kind` | no | Entity discriminator |
| `entity_uri` | `string` | no | Canonical entity URI |
| `actor_uri` | `string` | yes | Author actor URI |
| `origin_host` | `string` | no | Authoritative host |
| `version` | `uint64` | no | Monotonic per-entity version |
| `payload` | `json` | no | Public JSON payload, null on ref_only, or tombstone |
| `payload_ref` | `payload_ref` | yes | Out-of-band reference when payload is omitted or spilled |
| `relay` | `relay_meta` | yes | Forwarding metadata present on relayed events |
| `idempotency_key` | `string` | yes | Deterministic replay key (origin:kind:uri:version) |

## struct `delta_batch`

Live stream envelope preserving per-peer prev_to_seq continuity

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `lease_id` | `string` | no | Target lease identifier |
| `from_seq` | `uint64` | no | First event sequence in batch |
| `to_seq` | `uint64` | no | Last event sequence in batch |
| `prev_to_seq` | `uint64` | no | Previous batch to_seq emitted to this peer |
| `coalesced` | `bool` | no | Whether redundant updates were collapsed |
| `encoding` | `compression_codec` | yes | Frame compression codec applied to this batch |
| `wire_bytes` | `uint64` | yes | Serialized payload size counted against byte credits |
| `events` | `array<delta_event>` | no | Ordered events |

## struct `bucket_digest`

SHA-256 summary of sorted (entity_uri, version) pairs in one bucket

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `bucket` | `uint` | no | Deterministic SHA-256 bucket index |
| `count` | `uint64` | no | Unique entity count in bucket |
| `digest` | `string` | no | Lowercase hex SHA-256 digest |

## struct `inventory_entry`

Lightweight version entry returned during reconciliation

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `entity_kind` | `entity_kind` | no | Entity discriminator |
| `entity_uri` | `string` | no | Canonical entity URI |
| `version` | `uint64` | no | Current entity version |

## struct `fetch_item_ref`

Entity reference without version or payload

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `entity_kind` | `entity_kind` | no | Entity discriminator |
| `entity_uri` | `string` | no | Canonical entity URI |

## struct `fetch_entity`

Hydrated public entity or tombstone returned by POST /fetch

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `entity_kind` | `entity_kind` | no | Entity discriminator |
| `entity_uri` | `string` | no | Canonical entity URI |
| `actor_uri` | `string` | yes | Author actor URI |
| `origin_host` | `string` | no | Authoritative host |
| `version` | `uint64` | no | Entity version |
| `tombstoned` | `bool` | no | True if entity has been deleted |
| `payload` | `json` | no | Public payload or null when tombstoned |

## struct `sync_error_body`

Canonical non-2xx JSON error envelope

| Field | Type | Optional | Description |
| --- | --- | --- | --- |
| `error` | `string` | no | Human-readable diagnostic |
| `code` | `sync_error_code` | no | Machine-readable error code |
| `retry_after_secs` | `uint64` | yes | Cooldown seconds for 429/503 |
| `log_floor_seq` | `uint64` | yes | Current floor on cursor_expired |
| `log_head_seq` | `uint64` | yes | Current head sequence |
| `recovery` | `string` | yes | Recommended recovery hint (e.g. reconcile) |
