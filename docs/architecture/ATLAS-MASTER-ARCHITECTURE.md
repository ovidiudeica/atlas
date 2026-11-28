# Territorial Atlas — Master Architecture

**Decision:** ATLAS-ARCH.1  
**Approved product direction:** 2026-11-28  
**Document status:** normative architectural baseline; implementation is incremental and subject to protected integration.  
**Scope:** Atlas Teritorial / Territorial Atlas, repository `ovidiudeica/atlas`, one bilingual public website.

This document records the accepted project direction and is the reference for future human and Codex contributions. It supersedes earlier six-module plans and incompatible presentation proposals, but does not supersede data certificates, evidence decisions, source rights, or protected release requirements. An architectural decision is not evidence that a feature is already deployed.

## 1. Mission and product scope

Build an integrated geographical, historical, documentary and analytical atlas centred on Romania, the Republic of Moldova and the wider historically relevant territories and communities. Use one interactive map, one coherent interface, a common technical core and semantically distinct modules. Publish stable increments rather than waiting for complete historical coverage. Keep English as the initial website language and RO/EN controls; documentation in this repository is written in English.

## 2. Module registry and fixed order

| Order | Full Romanian label | Full English label | Compact RO / EN |
| --- | --- | --- | --- |
| 1 | Administrativ și statistic | Administrative & Statistical | Administrativ / Administrative |
| 2 | Istoric politico-administrativ | Political & Administrative History | Istoric / Historical |
| 3 | Regiuni istorice și culturale | Historical & Cultural Regions | Regiuni / Regions |
| 4 | Reformă administrativ-teritorială | Administrative-Territorial Reform | Reformă / Reform |
| 5 | Comunități românești istorice | Historical Romanian Communities | Comunități / Communities |

The fifth module is always last. Historical Regions and Ethnographic Areas are consolidated into module 3. Do not introduce new top-level modules for features that fit these scopes. Preserve existing internal module IDs and deep links wherever possible; use explicit compatibility migrations for retired identifiers, including the former ethnographic module. Display labels are not identity keys.

Descriptive names: Historical Political and Administrative Geography (Geografie politico-administrativă istorică); Historical and Cultural Geography (Geografie istorică și culturală). The fifth module's extended scope includes Romanian and Eastern Romance communities; the long scope description is distinct from its compact navigation label.

## 3. Administrative & Statistical

Current administrative and statistical units of Romania and the Republic of Moldova, retaining the accepted OSMB snapshot and SIRUTA/CUATM identity policies. Distinguish legal administrative hierarchy from statistical groupings and de facto structures. Keep one identity and geometry where administrative/statistical roles overlap. External administrative units may be referenced as contextual entities for other modules without automatically expanding the main administrative catalogue.

Preserve the accepted source-exception policy in [ADR-0002](ADR-0002-osmb-source-exceptions.md), including existing Brețcu/Ojdula handling, source IDs and four unresolved CUATM mappings. Current cartographic acceptance is not legal boundary certification. No changes to ACTUAL are implied by this architecture.

## 4. Political & Administrative History

### 4.1 Admission and semantic scope

Include historically attested political formations, institutions, territorial jurisdictions and administrative units: states, principalities, kingdoms, empires, provinces, governorates, oblasts, autonomous republics, counties, comitates, seats, districts, plăși, communes, settlements and other historically documented administrative forms. Historical possession, dependency or territorial jurisdiction may be admitted as a distinct type when documented; do not infer administrative status from a title, polygon or regional name.

Pure historical-geographical or cultural regions belong to module 3. A documented institution may have no geometry; provide its own card and no geometry checkbox. A polygon with unqualified politico-administrative identity remains in a source/research inventory, not in the qualified hierarchy. Preserve already integrated source candidates with explicit status and access in a review layer; no silent deletion or promotion.

### 4.2 Clusters and trees

Use multiple politico-institutional navigation clusters backed by one historical catalogue and one shared geometry registry. Clusters are editorial containers of documented political systems or institutional histories, not invented territorial entities, not administrative parents, and have no intrinsic polygon. Potential clusters include Romania, the Principality of Moldavia, Wallachia, historical Transylvanian political formations, Hungary, the Habsburg political systems, the Ottoman Empire, the Russian Empire, the Soviet Union and other documented polities. Exact membership and labels require inventory review; grouping successive formations does not establish legal continuity.

Do not use macro-geographical clusters such as Greater Transylvania / Țara Ardealului, or permanent Moldavia/Bessarabia/Bukovina and Wallachia/Dobruja groupings as administrative hierarchies. Do not create a cluster per GIS provider or a top-level county/comitate/district collection. Place units directly beneath their documented administrative parents at the relevant time. Do not insert geographic regions as fabricated intermediate levels. Editorial references may offer additional routes without duplicating entities or changing parentage.

Partium is not synonymous with Crișana; admit only its documented politico-territorial identities, periods and relations. Dobruja, Amlaș, Făgăraș, Severin and the Tatar territories referenced in medieval Wallachian titulature require individual status and temporal qualification; a ruler's possession is not automatically an ordinary administrative child. Distinguish the historical political entity from a similarly named region in module 3. Bucovina and Bessarabia appear here only through documented political/administrative forms (e.g. Duchy of Bukovina, Bessarabia Governorate), not as timeless regional parents. RASS Moldovenească follows its documented Soviet/Ukrainian hierarchy rather than an invented territorial continuity with the Principality of Moldavia.

Use dynamic trees projected from a temporal relationship graph; the underlying graph is not limited to tree edges. Unresolved parents or ambiguous annual changes must be separately identified, not guessed. Preserve candidate source relations distinctly from documentary admissions.

### 4.3 Time and relationships

Separate administrative subordination, political inclusion, sovereignty/suzerainty, vassalage, possession, personal union, occupation, claim, succession, annexation, transfer, split, merger and cross-module association. Only qualified hierarchical relations appropriate to the selected perspective and date create tree edges. Claims, occupations and suzerainty must not automatically imply legal or administrative inclusion.

Support a shared temporal navigator with year, exact date, all-period review and later period/comparison views. Define annual overlap vs exact-date semantics explicitly and apply consistently to tree, geometry, selection and relationship visibility. If multiple parents or versions occur within a year, require a date or expose ambiguity. Do not extrapolate incomplete intervals, convert a snapshot to continuous coverage, or treat documentary attestation as institutional birth/death. Retain precision, uncertainty, source intervals and evidence windows independently. Keep out-of-period selections clearly separated from the filtered display; compare mode is an explicit exception. No arbitrary initial year or timeline range is mandated before inventory review.

Preserve original OHM, RoHGIS, HistoGIS and other eligible historical source geometries, source IDs, evidence and rights. The 33 HOLD positions in the 1930 documentary reconciliation remain open unless separately qualified and authorised. No automatic cross-source identity reconciliation or geometry sharing based on resemblance.

## 5. Historical & Cultural Regions

### 5.1 Scope and thematic structure

Consolidate historical-geographical regions, ethnographic areas, ethnocultural areas, ethnolinguistic areas (dialects, subdialects, speech varieties and contact areas) and other documented cultural/regional categories. Examples include Moldavia, Wallachian geographical regions such as Muntenia and Oltenia, Transylvania, Banat, Crișana, Maramureș, Dobruja, Bukovina and Bessarabia, and ethnographic areas such as Țara Oașului and Țara Moților. These are illustrative, not approved boundaries or exhaustive inventories.

Organise by thematic clusters, not a mandatory administrative tree. Regions may overlap, have multiple memberships, alternative definitions and transition areas. Keep historical/cultural identity distinct from political/administrative identity even where their polygons coincide. Record author, definition, evidence date, interpretation, scope and uncertainty. Multiple documented interpretations may coexist without being silently unioned.

### 5.2 Mandatory OSM/OSMB-only geometry policy (owner decision, 2026-11-28)

**All published polygons and multipolygons in this module MUST use only OpenStreetMap (OSM) / OSM-Boundaries (OSMB) geometry and boundary data. They MUST respect contemporary geography and the standard OSM map.**

- Documentary sources (historical maps, atlases, ethnographic and linguistic studies, official documents, research) may establish the identity, interpretation, membership and intended extent of a region. They do not supply coordinate geometry for this module.
- Use eligible contemporary OSM/OSMB boundaries and features (e.g. administrative units, waterways, coastlines and other relevant geographic features) as the exclusive coordinate lineage. An existing eligible OSM asset may be reused; a documented composition of eligible OSM components may be dissolved/unioned or otherwise topologically assembled, provided the output boundaries are traceable to those components. Do not introduce synthetic connectors, arbitrary clipping lines, freehand tracing or non-OSM coordinates to close a boundary.
- Do not directly import OHM, RoHGIS, HistoGIS, historical raster digitisation or independent historical/ethnographic GIS polygons as region geometries. Non-OSM geometries may be documentary comparison inputs only, not coordinate donors. An ACTUAL exception or shared asset is not eligible merely because it exists in the registry: its geometry lineage must meet this module's exclusive OSM rule.
- Where documentary evidence cannot be represented faithfully using available OSM features, keep the case unresolved or show a documented region without geometry. Do not substitute an approximate modern unit silently or assert that OSM certifies a cultural boundary. Label the modern-geography representation as a reconstruction/interpretation where appropriate.
- Store OSM type/ID and version where available, OSMB snapshot/retrieval date, original component hashes, assembly recipe, output hash, source attribution, topology checks and documentary rationale. Derived geometry is not an original OSM relation; never invent an OSM relation ID. Preserve source geometry and allow only separate topology-safe display simplification.
- Standard OSM is the geographic reference/basemap, not proof of a regional identity or extent. Respect ODbL, attribution, applicable tile-provider terms and documented rights. Do not infer region membership from containment or modern borders alone.
- Historical/cultural time describes the evidence or interpretation; the cartographic coordinate reference remains contemporary OSM geography. Explicitly distinguish the two dates. Do not clip to Romania/Republic of Moldova merely because they are the main administrative scope.

This policy is specific to module 3. It does not retroactively convert historical political boundaries or other modules to contemporary OSM geometry. Exact assembly rules, snapshot choice and source eligibility must be reviewed when implementing REGIONS.1; no individual region is certified by this document.

## 6. Administrative-Territorial Reform

Represent explicitly prospective scenarios, not existing administrative units. Support comparisons against the accepted current baseline, aggregation of eligible units, scenario-specific identifiers, population, area, density and other indicators with dated sources. Preserve originals and keep simulations separate from ACTUAL. Make assumptions, constraints, aggregation methods and unresolved data visible. No automatic promotion of a proposal into the actual catalogue.

## 7. Historical Romanian Communities

A separate, last-position module for documented historical Romanian communities outside Romania and the Republic of Moldova, including Eastern Romance communities where justified (Aromanians, Megleno-Romanians, Istro-Romanians). Respect self-identification; linguistic relationship, ethnic identity, census category and historical origin are distinct. Recent diaspora is not the principal scope.

Geographical coverage is extensible: Ukraine (Northern Maramureș, Chernivtsi region, northern Bukovina, Hertsa, northern Bessarabia, Budjak and geographical Transnistria as documented), Bulgaria, Serbia, North Macedonia, Albania, Greece, Bosnia and Herzegovina, Croatia, Montenegro, Hungary, Poland, Czechia, Slovakia, Russia, Georgia, Kazakhstan and other evidenced areas. Distinguish geographical Transnistria outside Moldova from the contemporary Moldovan territorial issue. Country and regional examples are research scope, not qualified community claims.

Organise by geographic clusters, countries, documented territories, local communities and settlements. Differentiate autochthonous, cross-border, historically migrated, colonised, deported and historically attested/assimilated communities as supported by evidence. Use points, documented polygons, distributions and proportional demographic symbols; do not manufacture compact ethnic polygons by connecting scattered settlements. Distinguish historical presence from current presence. Record population, census date, geographic denominator, source, classification and method; retain cultural, language, historical, legal/minority status and institutional information where supported.

## 8. Common technical architecture

Use existing React/MapLibre/static publishing architecture and incremental refactoring, not a rewrite. One map, independent module selections, shared components and registries; semantically distinct catalogues behind a common interoperable model.

| Concept | Responsibility |
| --- | --- |
| Entity | Stable semantic identity, type, multilingual names and aliases |
| EntityVersion | Temporal state and precision |
| GeometryAsset | Immutable reusable coordinate asset and lineage |
| GeometryUse | Entity/version/module-specific use, date, role, provenance and qualification |
| Relationship | Typed, dated and evidenced relationship between identities |
| Event | Documented change, succession, split, merger or transfer |
| Source / Evidence | Bibliographic, digital and assertion-level traceability |
| Symbol | Documented emblem/flag, validity, rights |
| StatisticalObservation | Value, unit, reference date, territorial scope, methodology |
| Cluster | Editorial grouping with reference membership, never a fabricated parent |

One logical geometry registry across modules, with source-specific storage and lazy assets where necessary. Reuse only when verified equivalence and rights/lineage permit it; preserve alternatives and original bytes. No automatic identity merge from geometric equality. No duplicate polygons merely for a cluster or module. Geometry deduplication must not erase version or source identity. Shared assets must independently satisfy each consuming module's rules.

Cross-module links are typed, qualified associations, not automatic equivalence. Related entities in cards may navigate to other modules. Global search spans names, aliases, orthographies, languages, source IDs and relevant dates; local search remains available. Plan comparison of temporal/current/scenario layers, overlap and differences using appropriate CRS, with provenance and limits. Support explicit comparison selection, shareable views and source-faithful exports. Do not alter current selections when another module's filters change.

## 9. Interface and design

Map-first, compact and responsive. One shared module bar, collapsible panels, entity details on demand, EN/RO controls, concise labels and accessible icons. Retain independent expansion, checkbox geometry visibility, entity selection and explicit locate behaviour. Local module reset affects only that module; global reset restores initial Romania + Moldova display; Home is a viewport action. Preserve current map/basemap and simplification contracts unless separately changed. Avoid permanent explanatory texts and duplicate headings; sources, counts and help are available on demand.

Use a shared tree row/card/filter/search design system. Short names in trees, complete names and aliases in cards, locale-aware ordering (administrative seat first only when documented, then alphabetical), proper indentation and keyboard support. Distinguish selected, visible, no geometry, uncertain time, source candidate and documented membership. Do not rely solely on colour. Provide documentary entity cards independent of geometry. Cards have reusable collapsible sections: identity, chronology, organisation, statistics, symbols, geography/cartography, sources and technical metadata, with only applicable content. Global search and related entities open the right semantic identity.

Indicative map palette for validation, not yet fixed implementation tokens: administrative green, historical ochre, cultural violet, reform blue, communities terracotta. Use line styles, hatching, opacity and accessibility checks; keep existing production styles until separately reviewed.

## 10. Evidence, rights and quality

Qualify dimensions independently: historical existence, identity, administrative membership, interval, name, geometry, boundary accuracy, source rights and statistical scope. Use explicit statuses for documented, source-reported, candidate, unresolved and rejected where appropriate. A published source polygon is not a legally certified boundary. Source register must record author/title/date/version/retrieval, URL, licence, hashes and transformations; evidence must point to the relevant page, article, record or other locator.

Do not block the whole application on individual research HOLDs; make their status visible and keep them outside qualified claims. Preserve fail-closed validation for canonical admission and independent source loading/error handling where safe. No unauthorised paid acquisitions, recurring infrastructure or outbound institutional requests.

## 11. Performance, storage and delivery

Load initial map and minimal UI first; load module indexes, branches, geometries, detailed cards, symbols and analyses on demand. Cache by asset identity; deduplicate verified assets. Benchmark before adopting PMTiles/vector tiles or additional infrastructure. Keep research originals, facsimiles, large transport archives and verified backups in the research/archive environment (including Geodata GIS), with auditable manifests. Publish only required web assets, code, catalogues, source/evidence registers and appropriate documentation; no archive relocation/deletion is authorised here. Protect provenance, rights and reproducibility.

Suggested performance targets pending measured reproducible baseline: initial app under 3 s, cached module open under 200 ms, local search under 100 ms; zero avoidable redundant assets, duplicate canonical IDs, cycles in a qualified hierarchy and critical regressions. Zero unsupported assertions in the qualified catalogue. Aim for no mandatory recurring costs while free infrastructure suffices. Establish workload, device/network profile and measurement methodology before using speed targets as gates.

Risk-based change classes:
- A (presentation): build, relevant UI/regression tests and mandatory protected checks.
- B (functional): unit, integration, browser and regression tests, protected CI.
- C (canonical data/evidence): separate authorisation, source qualification, reproducibility, topology QA, protected promotion and publication audit as applicable.

Never bypass mandatory checks or weaken source/canonical protections to accelerate a release. UI changes do not authorise geometry or evidence edits. Keep stable increments and verify actual GitHub Pages deployment, desktop/mobile interaction and accessibility. Preserve rollback ability. No claim of live verification without current evidence.

## 12. Roadmap

| Stage | Scope |
| --- | --- |
| ATLAS-ARCH.1 | Record approved architecture, module order and semantics; reconcile documentation, then implement navigation changes in a separate scoped PR |
| ATLAS-CORE.1 | Audit/reuse shared components, contracts, state, registries and loading; avoid speculative rewrites |
| HIST-UI.2 | HIST-UI.2.0 inventory/classification and politico-institutional architecture; then cluster references, temporal trees, bilingual labels, cards, controls and cartographic refinement |
| ATLAS-TIME.1 | Common temporal/event/relationship infrastructure; design contracts before dependent historical UI, deliver incrementally |
| ATLAS-INTEROP.1 | Qualified links, global search and cross-module comparisons |
| REGIONS.1 | Consolidated thematic module under the exclusive OSM/OSMB geometry policy |
| REFORM.1 | Scenario modelling and statistical analysis |
| COMMUNITIES.1 | Documentary inventory, community data, demographics and map representations |
| ATLAS-RELEASE.1 | Stable release audit, performance, accessibility, documentation and protected publication |

Later incremental features include territorial event timelines, genealogy of entities, demographic analysis, spatial comparisons, shareable maps, exports, historical-map reference library and evidence-backed feedback. They are tools within the five modules, not additional primary modules.

## 13. Governance and precedence

Treat this document as the architectural reference for future contributors and Codex. Read it before planning changes; check existing implementation and applicable ADRs/tests; state scope, protected contracts and deviations in each PR. Any change to module scope/order, exclusive regional geometry policy, identity/provenance rules or canonical acceptance requires an explicit owner decision recorded here or in a linked superseding ADR. Keep documentation and actual release status distinct.

Existing data, geometry assets, identifiers, registers, evidence, rights, HOLD cases, backups and ACTUAL are unaffected by adoption of this architecture. Do not treat this document as authorisation to implement every roadmap item at once, merge without protected checks, or publish new data.
