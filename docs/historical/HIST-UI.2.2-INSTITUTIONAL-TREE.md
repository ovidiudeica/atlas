# HIST-UI.2.2 — Institutional presentation and time-scoped group relationships

Dependency: HIST-UI.2.1 PR #179, CI #582 success, merge `6bc0bedf63282dd59a2f19105a2a9abe75ff3983`. Reference: [ATLAS-MASTER-ARCHITECTURE](../architecture/ATLAS-MASTER-ARCHITECTURE.md), [HIST-UI.2.0 classification](HIST-UI.2.0-CLASSIFICATION.md), [HIST-UI.2.1 clusters](HIST-UI.2.1-CLUSTERS.md).

## Implemented scope

The historical browser now exposes the following institutional type slices (presentation keys only, not new canonical identity IDs):

| Original OHM source group | Bilingual type slice | Original version IDs |
| --- | --- | --- |
| Bucovina | Ducatul Bucovinei / Duchy of Bukovina | ohm-r2684081, ohm-r2746379, ohm-r2746401 |
| Bucovina | Districtul militar al Bucovinei / Military District of Bukovina | ohm-r2746380 |
| Transilvania | Principatul Transilvaniei / Principality of Transylvania | ohm-r2690518, ohm-r2747433 |
| Transilvania | Marele Principat al Transilvaniei / Grand Principality of Transylvania | ohm-r2829384, ohm-r2878295 |

Both original mixed groups remain explicit geometry-free *presentation reference containers* (not new documentary institutions) because parentage was admitted at the original group scope. A group has no quick geometry checkbox or single-version selection. Each type slice provides its source versions, exact source date strings and existing map controls; selecting a version opens the institutional label and preserves the original source name, ID, type, period, caveats, asset and selection. The slices contain no parent edge, geometry identity or qualification of their own. The existing children, if any, are separately labeled as group-level documentary relationships. No automatic conversion of OHM group-level evidence to type-level or version-level evidence.

The separately existing Districtul Bucovina remains distinct. Gubernia Basarabia and Principatele Unite contain different numeric source-level tags but these are not evidence of institutional identity splits; leave them as separate review issues. HistoGIS 9936 retains the source Kingdom designation and discloses the already documented Duchy type conflict at attestation date, without cross-source identity equivalence. No HistoGIS or RoHGIS parent evidence is promoted.

## Temporal relationship presentation

`annualGroupEvidence` collects the original qualified membership rows overlapping the reference calendar year, in original exact-date order. Each displayed group exposes the exact start/end dates, documentary parent and linked evidence. Where multiple windows occur, mark annual parent unresolved and list all windows rather than choosing one. With annual filtering, keep evidence-bearing group rows even if their source geometry is not date-qualified; selection/visibility gates remain unchanged. Existing validated group forest and 97 active registered links remain unchanged; retracted Suceava is not restored. A documentary window is not the whole year, a source period, an institutional birth/death or a certified boundary. The card's membership label is explicitly group scoped.

For example, Bucovina's registered 1861–1866 parent window is 1861-02-26 to 1866-12-31; the Partium references end on 1860-12-26 and are not carried into 1861. Do not infer legal authority for an entire year. The all-versions view still uses the reference year's existing group-level hierarchy; the exact-date hierarchy/map contract and independent all-period perspective are deferred to ATLAS-TIME.1. No new legal/institutional identities, legal parentage, geometry, boundary or rights admissions. The 41 normative 1851 review nodes remain separately inventoried but not promoted into this tree. All 33 documentary HOLDs and eight topology HOLDs remain unchanged.

## Verification and acceptance

The new pure helper is exercised against the pinned current OHM source and membership registers. Tests assert four typed slices covering eight source versions exactly once, reference identity, geometry preservation, unknown types fail to review, group-level evidence across sixteen reference years, dates, no retraction resurrection, and an artificial two-parent transition year without arbitrary selection. Chromium cases check the mixed source group's absent checkbox, three duchy versions versus one military district version, cross-type shared asset visibility, card label, 1800 grand-principality and exact Partium evidence. Existing CI and publication gates still apply.

Scope is a conservative presentation refactor, not full canonical historical identity reconciliation. No public data or ACTUAL changed. Future exact-date temporal navigation and version-qualified parentage require separate evidence contracts. Existing historic source loaders and map callbacks remain intact.
