# ATLAS-CORE.1b — Five-module navigation migration

Baseline: main 9adf437209e1f5add8d3b9fe86725e77f8c182e1, after protected merges #175 and #176. Governing document: [ATLAS-MASTER-ARCHITECTURE.md](ATLAS-MASTER-ARCHITECTURE.md).

## Implementation scope

Activate TARGET_MODULES as the live desktop/mobile navigation and ownership registry. Order: administrative, historical, regions, reform, communities. Retain the original IDs for those five modules, use approved bilingual full/short labels, and remove the separate ethnographic navigation and selection key. The consolidated Regions panel is currently a placeholder, not a claim of regional data availability. REGIONS.1 will implement thematic catalogues under the exclusive contemporary OSM/OSMB geometry rule. No geometry or evidence is reclassified.

The former ethnographic ID is retained in the legacy compatibility registry, with explicit targetModuleId('ethnographic') -> 'regions' and rejection of unknown IDs. The existing application stores no module or regional selection in a permalink or local storage; there is no persisted ethnographic selection to migrate. Do not silently interpret an obsolete key as live geometry ownership. Any future imported legacy state requires source eligibility and explicit migration.

Keep default Romania/Moldova, existing historical source tree and cards, administrative geometry and reset semantics, original exports and permalink contract. Full module names may wrap in panel headers; the icon-first rail remains compact. Test order, full accessible labels, planned panels and default visibility in both languages on desktop/mobile, while retaining existing browser coverage.

## Research queue housekeeping

At owner request, the four research-only draft PRs were closed without merge. Their branch heads are retained because they contain work not in main. This does not certify or withdraw research.

| PR | Research branch | Head |
| --- | --- | --- |
| #170 | research/rassm-historical-evidence | 7f906900931de83a08b3b0abed0fa6fb9ae1f9b9 |
| #171 | research/rassm-osm-reconstruction | c1ae63080dc16a07d38648d68b98a01fa7fe7dc2 |
| #172 | research/historical-evidence | b3a314f4383e7688d0b8ad1b05122b6926a22b3e |
| #173 | research/ohm-documentary | df97d745e5f6c3f1671bec01c4dade7826bd04ff |

Original private bundles are described in the PR bodies, but their current availability and the consolidated branch heads have not been independently restored in this stage. Do not delete these branches until exact-head backup and restore are verified. Keep existing tags pending an individual reference audit; tags are not working branches. No archive or canonical data modified.

## Acceptance

Protected PR CI including static regression, TypeScript build, existing and added browser tests must pass before merge. Production Pages audit remains a separate gate. This document records a candidate implementation, not a deployed release.
