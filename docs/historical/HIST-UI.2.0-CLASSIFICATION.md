# HIST-UI.2.0 — Historical inventory classification and cluster preparation

Baseline: `d45b017f71688e9ba0748072f9ae4daf8ed78540` (ATLAS-CORE.1b). Governing architecture: [ATLAS-MASTER-ARCHITECTURE](../architecture/ATLAS-MASTER-ARCHITECTURE.md).

## Scope and reproducibility

This is a review-layer classification, not a new canonical catalogue. All 758 source versions currently presented by the historical browser are accounted for exactly once. OHM has 139 versions, 76 provisional groups and 125 registered assets; RoHGIS has 565 versions, 565 source identities and 565 assets; HistoGIS has 54 versions, 53 source identities and 53 assets. Total: 694 source group/identity keys, 743 existing geometry IDs. No cross-family deduplication or institutional identity equivalence is inferred. The original HistoGIS pilot catalogue matches the 54 supplemental source version IDs, entity IDs, types and geometry IDs and is not counted twice. The 12 OHM documentary parents and 41 normative 1851 structure nodes are separately inventoried, not added to the polygon version count; these sets are not asserted to be 53 distinct legal institutions.

The three deterministic generators in `scripts/audit/hist-ui-2-0/` record exact input Git blob IDs and reproduce the review JSONs in [classification/](classification/). Tests pin the input blobs, reproduce every row and enforce separation of source type, proposed review type, geometry ID, evidence status, temporal scope and parentage. Review outputs stay in docs, not public runtime data.

## Classification

| Source | Review types (source-level, not canonical admission) |
| --- | --- |
| OHM | 19 județe, 77 comitat versions, 9 kingdom, 8 principality, 2 grand principality, 2 united principalities, 3 duchy, 4 district, 1 military district, 3 military frontier, 2 banate, 2 governorate, 4 oblast, 1 union republic, 1 voivodeship, 1 jurisdiction type review |
| RoHGIS | 71 județe, 322 plăși, 20 proposed municipii, 152 proposed orașe; 1930 snapshot only |
| HistoGIS | 16 county-type reviews, 14 seats, 4 districts, 16 district captaincies, 1 statutory city, 1 grand principality, 1 duchy, 1 source Kingdom/type conflict |

The current inventory is nominally politico-administrative or a candidate for that scope. No row is identified as exclusively geographical solely from its source name. No automatic transfer to Regions is warranted. A failed or unqualified identity remains in review; no historical polygon is admitted in Regions. REGIONS.1 requires the separate exclusive contemporary OSM/OSMB coordinate lineage.

## Proposed editorial cluster inventory

Counts refer to source version rows, not unique institutions or qualified children. OHM cluster hints use an explicit root/formation mapping or registered parent group references. These are editorial routes only: a historical parent link for one documentary interval is not an affiliation for every version in that group. HistoGIS hints use source regional grouping and the identified political context; they are not qualified administrative membership. RoHGIS uses the 1930 state root.

| Stable proposed cluster key | RO | EN | Single-hint rows |
| --- | --- | --- | ---: |
| romania | România | Romania | 595 |
| moldavia | Țara Moldovei | Moldavia | 2 |
| wallachia | Țara Românească | Wallachia | 4 |
| transylvania | Formațiunile politico-administrative ale Transilvaniei | Transylvanian political formations | 40 |
| hungary | Regatul Ungariei | Kingdom of Hungary | 61 |
| habsburg | Sistemele politico-administrative habsburgice | Habsburg political systems | 32 |
| russian_empire | Imperiul Rus | Russian Empire | 2 |
| soviet | Uniunea Sovietică | Soviet Union | 5 |
| czechoslovakia | Cehoslovacia | Czechoslovakia | 1 |
| Multi-hint: habsburg + transylvania | Revizuire / referințe multiple | Review / multiple references | 4 |
| Unresolved | Cercetare (not a territorial parent) | Research | 12 |

Total 758. No geometric assets for folders. Multiple references point to the same source version; no duplicate source rows or assets. The occupation administration of Transnistria is an editorial Romania reference, not proof of sovereignty, annexation or ordinary county structure. No Ottoman or RASSM row is added from outside the inspected active catalogues. Later clusters may be created on evidence.

## Priorities and exceptions

1. **Bucovina:** OHM group contains three duchy versions and one military district version. Keep source IDs and geometry references, propose distinct institutional types; do not unify them with geographical Bucovina. Districtul Bucovina is already a separate source group. HistoGIS version 9936 source type Kingdom conflicts with a qualified Duchy attestation at a specific date; retain both and review identity/interval before any canonical change. Do not automatically equate OHM and HistoGIS.
2. **Transylvania:** two principality and two grand-principality OHM versions in one provisional group; four multi-hint rows. Separate institutional phase review from historical geography and avoid invented Habsburg or Transylvania parent edges. The 1851 normative structure contains 5 Kreise and 36 political districts, attested at gazette publication (1851-05-16); activation and duration are not established. Existing geometry associations are not admitted as boundaries.
3. **Romania / United Principalities:** two source versions require state-phase and bilingual name review. Nine Kingdom versions remain source candidates. Preserve source warnings including wartime territorial depiction; no occupation-to-sovereignty conversion.
4. **Suceava and Neamț:** preserve the retracted 1930 Suceava parent assertion, separate the older Moldavian county from the later Bukovinian county, and retain the Neamț reconciliation restriction. No equality or geometry sharing from name/overlap.
5. **Eight unresolved OHM comitat groups (12 versions):** Bereg-Ugocsa, Békés-Csanád, Caraș, Cenad, Severin, Torontal, Ung, Zaránd. No qualified parent links in the current register; no assignment based on name, source folder or overlap. Thirteen OHM versions also lack end dates; do not infer termination from 1930 or carry forward.
6. **RoHGIS:** 71 county/state references carry documentary state membership; 494 lower-unit references are source attributes (322 plăși and 172 urban units), not fully certified direct parentage. Preserve all nominal and urban evidence levels; 229 normalized plăși names, 75 variant candidates, 15 OCR ambiguity HOLD, 2 seat/unit HOLD, 1 other contemporary candidate in the baseline nominal audit. These 17 nominal HOLDs are not a substitute for the later 33-position documentary reconciliation; that archived research is not reopened or altered here.
7. **HistoGIS:** 13 qualified identity attestations and 6 in review, dated scope only. Four documentary relation attestations are retained separately from source hierarchy. Of 52 source relations, 44 are not topology-held and 8 remain HOLD; none is qualified historical direct parentage by that source register. Eight original boundary cases remain unchanged. No upstream source-rights requalification.

## Temporal and relationship contracts for the next implementation

- Preserve source intervals and precision exactly; partial or unknown dates are not invented. A year overlap query is not equivalent to an exact-day query; any multi-parent/multi-version ambiguity requires an explicit date or review state. A 1930 snapshot is not a continuous historical interval. An attestation date is not an institutional birth/death.
- Project only existing qualified, time-bounded direct administrative relationships as qualified tree edges within the documented window and the applicable perspective. OHM 97 active group-level links qualify membership only, not all source versions or geometry identity. Do not extend them to version-level or legal boundary certification. Retracted links excluded.
- Maintain separate review branches for source-reported associations, topology holds, unqualified parents, and proposed types. A normative-only 1851 structure must retain that exact perspective and status. Other political relationships (occupation, possession, claims, succession, etc.) are non-tree unless explicitly qualified for the selected hierarchical perspective.
- Clusters are navigation containers, not entities, administrative parents, or sources. Build one catalogue projection, use existing IDs and shared geometry assets. Future canonical reconciliation requires individual evidence. Keep module reset, map and cross-module policies.

## Acceptance / next step

HIST-UI.2.0 implements review registers and regression checks only; no application, public data, geometry, canonical identity, evidence register or archived research changes. The 33 later documentary HOLD positions remain unresolved; their individual archive contents were not restored for this classification. No live browser change and no new legal/historical qualification claimed.

HIST-UI.2.1 should implement the cluster navigation projection using these classifications, explicitly keeping review routes for unqualified nodes and without changing source hierarchy/evidence. A focused temporal projection contract is required before switching the tree; preserve existing source browser access and tests until equivalent coverage and selection are demonstrated. CI and protected integration remain required.
