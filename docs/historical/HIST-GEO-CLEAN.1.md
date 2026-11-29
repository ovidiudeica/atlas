# HIST-GEO-CLEAN.1 — HistoGIS v9.0 polygon withdrawal

Decision: the first development phase admits historical geometry from OHM and RoHGIS only. ACTUAL is outside this change. The withdrawal concerns the published polygon payload, not independent historical research.

## Custody
- Original Drive archive: https://drive.google.com/file/d/1isx1J5jeTsftZsmXbXjr40Aw-1U8VECq/view
- Folder: HistoGIS/01_Versiune_oficiala.
- File: histogis-data-v9.0.zip; 41,517,662 bytes; 2,457 ZIP entries; all CRC checks passed.
- SHA-256: 1e108156d8d21f5e47dc91849050f1e12e5d642f13095407f70270883004a5cd. Exact match to original source archive digest in HIST-OHM-TREE.12a.
- Removed polygon payload: public/data/historical/v1/supplemental/histogis-v9-regional.geojson (331,858 bytes; Git blob 3331fc364075edbef32742adf01f54e4ee6c6171).
- Baseline: bdaba2e65b0133aea3b89ebd295152c8502d6f34. No Git history rewrite, no Drive mutation. Historical commit remains reproducible.

## Disposition
53 HistoGIS source geometry assets and 54 geometry-version uses withdrawn. The original supplemental index and pilot catalogue are archival evidence and are NOT active geometry admission lists. All historical source identifiers, names, source periods, attribution, review flags, documentary relations, independent evidence, normative snapshot and audit registers remain unchanged. The 54 records remain searchable as source references in institutional navigation with an explicit bilingual withdrawal label, no geometry or card-selection control, and source attribution. Legacy geometric browse, global geometry search/comparison, and the supplemental loader cannot open the retired polygons; direct load attempts reject before requesting geometry. No new equivalence or legal boundary is certified.

The admitted geometry inventory consists of 139 OHM source versions (125 assets) and 565 RoHGIS versions (565 assets), total 704 geometry versions and 690 geometry assets. 758 review records and 697 review groups remain as documentary/semantic inventory, not an active polygon count. The historical geometry gate excludes all other families in phase one.

## Acceptance
- Verify only the HistoGIS shard is deleted; all other geometry and original source/qualification registers unchanged.
- Test zero active supplemental geometry entries and reject all 54 retired source-version load attempts with zero network requests.
- Browser: no HistoGIS geometry controls, no supplemental GeoJSON requests, no global geometry search/comparison results, retained archival references in RO/EN, unchanged OHM/RoHGIS and ACTUAL regressions.
- Protected integration only after terminal successful CI on the exact candidate and visual review. Publication requires separate post-merge verification that the retired shard is no longer served and the retained assets match the verified build.
