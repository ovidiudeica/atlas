# PRE7-CLEAN.1 — Historical runtime/archive separation

Baseline: cf76aa78e833ab79e3504b277721fc01a3d7814d (HIST-GEO-CLEAN.1 closed, CI #633, retired polygon HTTP 404).

## Custody and scope

The two original source registers are preserved byte-for-byte outside the public tree:

| Previous path | Archive path (relative to docs/historical/archive/histogis-v9.0/) | Git blob |
|---|---|---|
| public/data/historical/v1/catalog.json | pilot-catalog.json | 07f31853ae4e3d2e6c3a74551cfc7f379fd4cac0 |
| public/data/historical/v1/supplemental/index.json | supplemental-index.json | 9098784476402638b0a54fcc49f78ef59854cabd |

These are historical evidence snapshots. The original geometryAvailable declarations, IDs and source paths describe the archived research state, not active availability. Earlier documents retain their original historical citations. Reproduction scripts and tests resolve the relocated original bytes. The original HistoGIS archive in Drive remains untouched. No polygon file, ACTUAL data, OHM/RoHGIS data, institutional review inventory, temporal qualification, or documentary relation is changed.

## Runtime contract

- Geometry admission is independent of archival adapters. Only OHM and RoHGIS are admitted; availability requires the corresponding active catalogue entry. HistoGIS references have status withdrawn and no active geometry ID even if archival metadata contains one.
- Historical browser and institutional navigation no longer consume the supplemental geometry adapter. The offline validators, supplemental catalogue and tree utilities remain for evidence replay. The old pilot fetch function is retired. Source names, relations and evidence remain in the institutional review inventory.
- The active ACTUAL–Historical bridge is served separately at admin-bridge.json. Its empty link set matches the archived pilot's empty bridge; validation uses active runtime identities. No inferred identity or new link. OHM entity mapping must be qualified separately before a future bridge admission.
- Historical cards retain the existing OHM/RoHGIS structure pending HIST-UI.7b. No redesign in this PR.

## Acceptance

Isolated evaluation of the actual new availability function: 758/758 review records, 704 admitted source versions with 690 distinct geometry IDs, 54 withdrawn HistoGIS references, zero mismatches. Verify unchanged Git blobs of both archival registers, no other geographic changes, complete CI and Chromium regressions, active bridge requests and zero archive/supplemental requests. Build must exclude old public catalogue URLs; deployment must return 404/410 for both and match the active bridge bytes. Protected merge only on terminal green CI and inspected screenshots. Final publication verification separate.
