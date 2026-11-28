# ATLAS-TIME.1 — Shared temporal query and historical navigation

Baseline: main `09175ab03e0696381d3b2bcd066d144d021800ca`, protected merge of HIST-UI.2.2 #180 after CI #584 success. Governing architecture: [ATLAS-MASTER-ARCHITECTURE](ATLAS-MASTER-ARCHITECTURE.md).

## Contract

One immutable query in App drives the historical browser and rendered historical map geometry. The reusable contract in `src/data/atlasTemporal.mjs` supports three modes:

| Mode | Source geometry | Documentary group parentage |
| --- | --- | --- |
| all | All original source versions, including incomplete dates, as research/source views | No simultaneous hierarchy across historical periods; every original documentary node is accessible and dated relations are listed separately |
| year | Bounded source periods intersecting the calendar year, including coarse-date possibilities; annual snapshots eligible in their recorded year only | Original documented day windows that overlap the selected year; multiple windows for a child remain unassigned at annual resolution |
| date | Day-precision query; only bounded source periods covering the day under all interpretations of their declared endpoint precision | Original validated, inclusive documentary windows containing the date; no extrapolation |

Civil date arithmetic uses the proleptic Gregorian calendar as a comparison convention; it is not a conversion or historical calendar adjudication. Preserve original year/month/day precision. Date bounds are calculated with real month length and leap years; never manufacture day precision from year/month endpoints. An incomplete start or end does not become an open interval. Source compatibility is NOT a legal boundary, identity, duration or historical certification. A RoHGIS 1930 snapshot describes a year, not a specific day; it is consultable as a review record in 1930 exact-day mode with its geometry disabled. HistoGIS snapshots with explicit day precision would be handled at that day, subject to existing candidate status. Other uncertain or incomplete versions remain accessible in all-period review; documentary evidence-bearing OHM rows remain accessible without geometry eligibility.

The annual mode replaces the previous mismatched OHM July 1 geometry cutoff with calendar-year overlap shared by source tree and map. Existing legacy APIs remain compatible for historical audit tests; the active UI explicitly passes the common query. Exact-date OHM projection uses only the original qualified membership windows, not an inferred institutional identity. Supplemental source-reported relations use the same temporal window and retain all prior topology guards and unqualified status. The all-period view disables temporal edge projection; RoHGIS retains its labeled 1930 source hierarchy, not a new documented affiliation. No cross-family merging.

## Interface and state

Historical panel has year, filter toggle, exact-date control and all-period action. The initial query is all periods; 1835 is merely the initial year-edit value. A complete valid year activates annual mode. Exact day activates date mode; partial year drafts are not committed. Query state survives opening/closing the historical panel. Existing shortcut sets annual 1930; local/global reset restores the original all-period baseline. No ACTUAL, other module state or navigation camera reset is implied by changing the date.

Map applies the same source eligibility predicate to both checked records and the selected detail record. An out-of-period selection remains inspectable but its geometry and locate action are suppressed. Checked intent is retained when changing the query and restored only if eligible. An exact shared geometry is rendered once, preserving source-version identities. Original parent evidence in a selected card is scoped to the query at selection; after a query change, stale evidence is suppressed and the card requests reselection to refresh. RoHGIS source-reported snapshot parent remains explicitly source-reported. Future automatic card relation refresh can be added without weakening these rules.

The timeline exposes the start/end markers of original documentary evidence windows, sorted by original date. 97 registered OHM links yield 194 markers in all-period mode; these are not 194 independently certified events. The selected year/day lists windows overlapping that query (markers can precede or follow it). No new succession, annexation, transfer, split or merger event is inferred from interval boundaries. A general certified event catalogue, period-to-period comparison UI and additional module temporal adapters remain later work.

## Acceptance and preserved contracts

New unit tests cover Gregorian comparison bounds, invalid dates, incomplete/coarse source precision, calendar overlap, exact 1860 Partium boundary and Bucovina 1861 membership, all-period inventory, retraction exclusion and consistency across OHM, RoHGIS and HistoGIS. Browser coverage exercises day switching, 1930 snapshot eligibility, checked intent, selected card locate guard and all-period restoration on desktop/mobile. Protected CI and independent post-merge Pages audit remain mandatory.

No changes to any public source data, canonical identities, geometry coordinates, source geometry IDs, ACTUAL, evidence registry, rights, archived 33 documentary HOLDs or 8 topology HOLDs. No source polygons moved to Regions; the exclusive contemporary OSM/OSMB geometry rule remains unchanged. The shared temporal contract can be adopted by other modules when their dated data exists; it does not change their current behavior.
