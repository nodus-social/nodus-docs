---
title: "NSP v1 Dedup Contract"
description: "Level 1 stateless eventless reconciliation and targeted fetch endpoints"
---

<!-- GENERATED FROM spec/contracts/sync_dedup.xml — DO NOT EDIT DIRECTLY -->

> Pure wire contract (`part="protocol"`) generated from `spec/contracts/sync_dedup.xml`. Verified against `server-sdk/crates/sync-protocol` via `protocol.json`.

## interface `nodus_sync_dedup` (`http`)

Authenticated Level 1 reconciliation endpoints requiring no lease or event log

### `reconcile_check` — `POST /federation/sync/v1/reconcile/check`

1-RTT version-vector check classifying items as unchanged, changed, deleted, or missing

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `items` | `array<inventory_entry>` | no | Peer items with last-seen versions |

### `reconcile_buckets` — `POST /federation/sync/v1/reconcile/buckets`

Return deterministic SHA-256 digests for non-empty buckets within scope and filter

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `scope` | `sync_scope` | no | Target public scope |
| `filter` | `sync_filter` | no | Origin or watch filter |
| `bucket_count` | `uint` | yes | Bucket count (default 256, max 4096) |

### `reconcile_inventory` — `POST /federation/sync/v1/reconcile/inventory`

Return lightweight (entity_kind, entity_uri, version) entries for mismatched buckets only

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `scope` | `sync_scope` | no | Target public scope |
| `filter` | `sync_filter` | no | Origin or watch filter |
| `bucket_count` | `uint` | no | Bucket count agreed in reconcile_buckets |
| `buckets` | `array<uint>` | no | Mismatched bucket indices |

### `fetch_entities` — `POST /federation/sync/v1/fetch`

Hydrate only missing or outdated public entities and tombstones

| Parameter | Type | Optional | Description |
| --- | --- | --- | --- |
| `items` | `array<fetch_item_ref>` | no | Entity references to hydrate |
