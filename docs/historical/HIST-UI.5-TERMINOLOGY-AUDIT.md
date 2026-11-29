# HIST-UI.5 — Bilingual terminology audit

Baseline: `c62f95cc899b3c01fcf9baa0655ff3c4271251d4` (published HIST-UI.4).
Scope: presentation only. Source data, source keys, group partitions, version IDs, geometry IDs, temporal predicates, evidence status and parentage must not change.

## Exhaustive reviewed inventory

The sidecar `classification/HIST-UI.5-TERMINOLOGY-REVIEW.json` contains all 758 version IDs, exact source RO/EN strings, proposed institutional types, bilingual display strings and review status, plus 12 documentary nodes and 41 normative nodes.

| Family | Versions | RO label differs | EN label differs | Explicit unresolved toponyms |
|---|---:|---:|---:|---:|
| OHM | 139 | 58 | 61 | 0 |
| RoHGIS | 565 | 0 | 0 | 0 |
| HistoGIS | 54 | 52 | 4 | 2 |

Changes in RO and EN overlap; do not sum them as a count of unique affected identities. 193 runtime OHM/HistoGIS entries matched reviewed version IDs, geometry IDs, type and both display labels in direct execution of the shared terminology module. No reviewed version type is unmapped. RoHGIS proper names are not mechanically translated; administrative type labels are bilingual. Five unresolved historical toponyms remain original: Kockelburg, Kraszna, Uzdi-Szt.-Péter, Görgény-Szt.-Imre and Makfalva. For the 1851 normative snapshot 38 of 41 Romanian display labels differ; the structure and documentary-only status remain unchanged.

## Editorial rules

- Display strings are not canonical identity, legal status, cross-source equivalence or territorial evidence. Original source strings remain in the provenance/identity fields and audit sidecar.
- Retain proper names in their source form where there is no defensible editorial equivalent. Established historical German/Hungarian names may be retained as English-language proper names; translate institutional descriptors, not names arbitrarily.
- OHM group names and reviewed source-version types are the basis of the editorial layer; the 108 raw-type discrepancies are resolved for presentation by exact source-version ID, not by a new classification or geometry join.
- Distinguish county (județ), county (comitat), proposed urban subtype, and disputed types. Distinguish the duchy and military district of Bukovina, and principality and grand principality of Transylvania.
- Shared terminology covers the institutional tree, legacy tree, source cards, historical search results, active card heading and parent references. Original names remain searchable. A language change must not retain a previously localized parent string when bilingual names are available.
- All 11 editorial context IDs, ordering and membership remain unchanged; only labels differ. Normative 1851 labels retain original source forms in the register and in the interface.
- Historical HistoGIS and normative Romanian place-name equivalents are editorial suggestions, not individually certified historical administrative names. No claim of facsimile verification or external documentary identity certification. A full individual toponym qualification remains a separate historical research task.

## Targeted terminology cross-check

Bukovinian geographic literature records variants of the Kotzman name (Cosmeni, Cozmeni, Coțmeni), supporting retention of historical variants rather than treating spelling as legal identity: GeoReview/University of Suceava, https://georeview.usv.ro/wp-content/uploads/2023/06/Article.1-Vol.17-1.pdf ; Bukovina Society newsletter, https://bukovinasociety.org/wp-content/uploads/2018/12/BSA.PDF_Newsletter_2013-Vol.23-No.3-Sep.pdf ; University of Amsterdam, Bukovinian Toponyms appendix, https://pure.uva.nl/ws/files/1531482/126275_24.pdf . These are limited terminology cross-checks, not a comprehensive independent documentary audit.

## Acceptance

Run the existing full regression suite plus `tests/hist-ui-5-terminology.test.mjs`. Browser smoke must confirm the original English string United Romanian Principalities remains searchable while the Romanian displayed label is Principatele Unite; verify EN/RO switching and original HistoGIS name Radautz retained in the Rădăuți card. Compare exact diff against baseline, verify CI on the exact head and inspect captures before any protected merge. Current acceptance status: direct source-join checks passed; full Node/Chromium CI not yet certified.
