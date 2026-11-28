# ATLAS-CORE.1 — Shared infrastructure audit and first consolidation

Date: 2026-11-28. Architectural reference: [ATLAS-MASTER-ARCHITECTURE](../architecture/ATLAS-MASTER-ARCHITECTURE.md). Static baseline: main `f5d75076f3515b8824eb22fea841b5a10f87e091`. Dependency: ATLAS-ARCH.1 PR #175; its original workflow run 572 passed 388/389 tests, failing a maintenance assertion for the Phase 5 wording in PROJECT.md. That wording was restored in `0fc071a650442606ed90f4145ee23e3a683026d4` without weakening the maintenance assertion.

## Findings and disposition

| Area | Observed implementation | Decision |
| --- | --- | --- |
| Module registry | App.tsx (1,864 lines at baseline) declared six IDs and bilingual labels, moduleReset.mjs independently declared the keys, moduleReset.d.mts independently declared the ID union | Consolidate live registry, ownership key order and types; expose an immutable five-module target separately |
| Navigation | Desktop and mobile use the same App.tsx module definitions; short labels derived by first word and truncation | Preserve existing live rail in CORE.1; explicit compact target labels; migrate desktop/mobile together in a separate PR |
| Reset / selection | moduleReset.mjs deduplicates displayed IDs and isolates ownership; App.tsx maintains historical state separately | Preserve all six live keys, ordering, defaults and reset contracts; no alias application until migration |
| Administrative data | territories.ts has gzip JSON loading, shard cache, failed-shard retry, lookup normalization, bbox and display features | Reuse rather than rewrite; keep detailed versus simplified source identity and retry semantics |
| Historical data | HistoricalGeodataBrowser.tsx (751 lines) owns catalog loads, search, temporal tree projection, rendering and cards; initial Promise.all couples source families and a separate supplemental loader exists | Audit dependency graph; isolate optional sources only after validating mandatory parent/evidence inputs. No relaxation of qualification gates |
| Search | territories.ts normalize and historical foldedSearch are separate | Define shared normalization and per-module search adapters in a later focused change; preserve current alias and ID matching and test parity |
| Card UI | EntityCardSection.tsx provides a layout-only reusable section; historical card remains separate | Extend reusable layout without merging semantic fields or evidentiary states |
| CSS | styles.css (1,012 lines) includes accumulated overrides | Inventory effective cascade and browser snapshots before extracting shared tree/panel/card styles; no bulk cleanup |
| Export and permalink | phase5.mjs implements original detailed administrative exports and validated URL state | Keep existing URLs and exports intact; extend only after module-specific identity and provenance contracts |
| Temporal | Historical year state, year filter and source-specific date semantics are separate from administrative navigation | Specify date precision, interval overlap and exact-date semantics before changing behavior (HIST-UI.2.0 / ATLAS-TIME.1) |
| Performance | Existing lazy geometry shards and historical panel loader are present; no current browser benchmark performed here | Instrument initial load, cold/warm module open, search, selected geometry and failure recovery before introducing caches or formats |

## Implemented first consolidation

- `src/data/moduleRegistry.mjs` and declaration: one shared immutable live six-module definition, key order and type contract; an explicit five-module target with bilingual full/compact names and Communities last.
- App imports the live definitions; moduleReset derives fresh independent arrays from live keys and re-exports the same keys. No change to navigation labels/order, map logic, selection/reset behavior, persisted URL state or source data.
- `targetModuleId` provides an explicit planned alias `ethnographic -> regions`; it is not used by the live UI/reset logic. Unknown IDs return null. It is not a complete migration function.
- Static contract follows the extracted registry; focused tests cover key ordering, immutability, bilingual target, alias and independent ownership. Existing reset and ACTUAL hash regression tests remain unchanged.

## Next scoped implementation: ATLAS-CORE.1b / navigation migration

After protected integration of #175 and this change, activate the five-module target in both desktop and mobile; replace truncated labels with explicit short labels (check width and accessible full labels); move Communities last; combine the two regional panel entries. Migrate any legacy ethnographic state only when applicable, with explicit collision/union semantics and reset ownership, not automatic semantic reassignment of data. Verify unknown IDs, old links, local/global reset, simultaneous selections, language, keyboard, mobile, browser smoke and no ACTUAL changes. Maintain the OSM/OSMB-only regional geometry rule; this work authorizes no geometry admission.

Then move to HIST-UI.2.0 inventory classification and temporal contracts, with shared tree and card components extracted incrementally based on working use cases. Measure performance before promising speed improvements. Preserve one map and no paid infrastructure. Do not create a speculative generic geometry registry or duplicate the historical source catalogue.

## Verification and limits

This audit is based on source inspection and the prior CI logs, not a new live browser audit. New branch CI, TypeScript build, accessibility, performance and browser tests are required before integration. No new geometry, data, source qualification, rights, HOLD changes or archival modifications. No claim that the five-module migration is deployed or that this stage improved measured runtime performance.
