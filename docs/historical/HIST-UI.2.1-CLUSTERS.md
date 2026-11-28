# HIST-UI.2.1 — Politico-institutional navigation clusters

Baseline: main `49f018ace70e4f3b85c8491fe0a4c25747ce4446`, merged HIST-UI.2.0 PR #178 (CI #580). Governing reference: [ATLAS-MASTER-ARCHITECTURE](../architecture/ATLAS-MASTER-ARCHITECTURE.md); classification: [HIST-UI.2.0](HIST-UI.2.0-CLASSIFICATION.md).

## Implementation

The existing candidate branch is continued, not replaced. The cluster projection partitions the roots of the already validated, reference-year OHM forest; it retains each node, original source version, existing child edge and evidence reference. It never re-parents a child or creates a qualified relationship. HistoGIS candidate trees are preserved under clearly marked source-review subsections of their corresponding clusters. No source collection is a top-level cluster. RoHGIS 1930 remains under the existing Kingdom of Romania anchor; source-reported lower-unit parentage is not upgraded. The 1930 shortcut opens the Romania cluster. The same navigation is rendered on desktop and mobile.

Nine editorial cluster IDs and bilingual labels plus a research/unresolved folder are defined in historicalClusters.mjs; their hints are checked against the HIST-UI.2.0 registers. There is no geometry, selection checkbox, legal identity or temporal sovereignty associated with a cluster. Initial Romania folder is expanded; searches open matching folders and keep the existing filtered forest. Unknown root IDs fall back to review, not an invented institution. Unattached counties/comitates are visibly separated inside the relevant editorial cluster (or research if no hint). The four multi-hint Transylvania versions retain the existing provisional source group: when it is a root, use the explicit Transylvanian political-formation folder, otherwise preserve its documented parent edge. Mark the multiple hints as editorial; no duplicate tree nodes or geometry assets.

This is an incremental navigation migration, not the final identity/temporal-tree refactor. The existing annual overlap and 1 July map-selection semantics are intentionally unchanged. Documentary nodes retain evidence windows; the 41 normative 1851 review nodes are not promoted into the active hierarchy. OHM mixed-type groups (especially Bucovina and Transylvania), RoHGIS and HistoGIS cross-family identity conflicts, source-reported relationships, all topology holds and the archived 33 documentary HOLD positions remain in their existing status. Individual type/identity presentation, exact-date and all-period semantics, and any new canonical admissions require later scoped work. Existing current UI source/date metadata and source-specific controls remain where required to preserve access.

The source-specific OHM, RoHGIS and supplemental geometry loaders and map/visibility/reset callbacks are unchanged. No canonical asset, geometry, source manifest, legal boundary, source licence, ACTUAL data, or research archive is modified. Regional geometry policy remains exclusive contemporary OSM/OSMB; no transfer is performed.

## Verification

Focused tests compare the entire mapping to the classification registers and verify lossless root partition, preserved node identity and edges across fourteen representative reference years, 139 OHM and 54 HistoGIS source versions without duplication, 1930 anchor and retracted Suceava relation, unknown/unresolved fallbacks, search and date restrictions. Existing browser scenarios are updated to assert cluster navigation, absence of geometry checkboxes on folders, Bucovina search and shared assets, documentary nodes, RoHGIS and HistoGIS access, and desktop/mobile behavior. A full protected CI and a post-merge Pages audit are still necessary. No live deployment is claimed here.

## Next step

HIST-UI.2.2: refine the temporal tree projection and individual node presentation, separating distinct institutional types without conflating identities and preserving qualified and candidate relationship scopes. Define the date/ambiguity contracts before changing annual behavior. Maintain separate review access and no geometry changes.
