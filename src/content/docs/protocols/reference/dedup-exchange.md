---
title: "Dedup Reconciliation Rules"
description: "Two-phase SHA-256 reconciliation and targeted fetch pairing rules"
---

<!-- GENERATED FROM spec/relations/dedup_exchange.xml — DO NOT EDIT DIRECTLY -->

## Avoiding Unchanged Refetches

Subscribers compare sparse non-empty `bucket_digest` summaries first, query `inventory_entry` lists only for mismatched bucket indices, tombstone locally held URIs absent from the remote bucket inventory, and fetch full payloads solely for missing or strictly newer versions (`remote.version > local.version`).

## Exchanges

### `check_ex`

- **Request:** `nodus_sync_dedup.reconcile_check` → **Answer:** `sync_error_body` (idempotent, ordering: stateless)
- Single-RTT check suitable for lightweight caches and periodic polls.

### `buckets_ex`

- **Request:** `nodus_sync_dedup.reconcile_buckets` → **Answer:** `sync_error_body` (idempotent, ordering: stateless)
- Deterministic SHA-256 bucket digests sorted by entity_uri so scan order never affects equality.

### `inventory_ex`

- **Request:** `nodus_sync_dedup.reconcile_inventory` → **Answer:** `sync_error_body` (idempotent, ordering: stateless)
- Issued only for bucket indices whose count or digest differed from local state.

### `fetch_ex`

- **Request:** `nodus_sync_dedup.fetch_entities` → **Answer:** `fetch_entity` (idempotent, ordering: stateless)
- Chunked to provider max_fetch_items; returns tombstoned stubs for deleted URIs.
