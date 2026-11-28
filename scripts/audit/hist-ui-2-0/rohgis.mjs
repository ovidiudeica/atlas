// HIST-UI.2.0: pure deterministic RoHGIS classification. No canonical writes.
export const inputs = {
  "rohgis": {
    "path": "public/data/historical/v1/rohgis/catalog-1930.json",
    "gitBlob": "85ba8e4dbefec8389f80392d0f5ccd5082bf3d11"
  },
  "urban": {
    "path": "public/data/historical/v1/rohgis/urban-classification-1930.json",
    "gitBlob": "c8a4a117187a142c3fdb457190ffe20f4b675505"
  },
  "plasa": {
    "path": "docs/historical/reconciliation/HIST-OHM-TREE.10-PLASA-NOMINAL-AUDIT.json",
    "gitBlob": "963dfb48882cc2ea6f38360239f2bd28b60809b8"
  },
  "reconciliation": {
    "path": "public/data/historical/v1/reconciliation/ohm-rohgis-1930.json",
    "gitBlob": "3c8beaed234a62dfb474bd62654a82ebc2bd1a42"
  }
};
export function classifyRoHGIS(d){
 const urban=new Map(d.urban.records.map(e=>[e.versionId,e])),plasa=new Map(d.plasa.records.map(e=>[e.versionId,e])),reconciliation=new Map(d.reconciliation.rohgisDispositions.map(e=>[e.id,e]));
 const entries=d.rohgis.versions.map(v=>{
  const u=urban.get(v.versionId),p=plasa.get(v.versionId),r=reconciliation.get(v.entityId);
  if(!r||(v.kind==='urban_unit'&&!u)||(v.kind==='plasa'&&!p))throw Error('Missing source audit '+v.versionId);
  if(v.kind==='urban_unit'&&!['municipiu','oraș'].includes(u.subtype))throw Error('Unknown urban subtype '+v.versionId);
  const type=v.kind==='judet'?'county_judet':v.kind==='plasa'?'plasa':v.kind==='urban_unit'?(u.subtype==='municipiu'?'municipality':'town'):null;
  if(!type)throw Error('Unknown source type '+v.versionId);
  return {id:v.versionId,entityId:v.entityId,sourceName:v.nameRo,sourceKind:v.kind,sourceRank:v.sourceRank??null,proposedType:type,classificationBasis:u?'existing_urban_subtype_attestation_not_legal_certification':'existing_source_rank_or_kind',scope:'politico_administrative_candidate',geometryId:v.geometryId,period:{start:v.start,end:v.end,kind:'snapshot_year',status:v.temporalStatus},clusterHint:'romania',parentId:v.parentId,parentageEvidenceStatus:v.parentageEvidenceStatus,identityStatus:'source_identity_not_cross_family_certified',boundaryCertified:v.boundaryCertified,crossFamilyIdentityCertified:v.crossFamilyIdentityCertified,urbanEvidenceLevel:u?.evidenceLevel??null,urbanLegalSubtypeCertified:u?.legalSubtypeCertified??null,plasaNominalStatus:p?.matchStatus??null,plasaLegalNameCertified:p?.legalNameCertified??null,reconciliationDisposition:r.disposition,crossFamilySharedGeometryId:r.crossFamilySharedGeometryId};
 });
 const stats={versions:entries.length,sourceEntities:new Set(entries.map(e=>e.entityId)).size,geometryAssets:new Set(entries.map(e=>e.geometryId)).size,types:Object.fromEntries([...new Set(entries.map(e=>e.proposedType))].sort().map(k=>[k,entries.filter(e=>e.proposedType===k).length])),parentage:Object.fromEntries([...new Set(entries.map(e=>e.parentageEvidenceStatus))].sort().map(k=>[k,entries.filter(e=>e.parentageEvidenceStatus===k).length])),plasaNominalStatuses:d.plasa.summary.statuses,legalBoundaryCertified:entries.filter(e=>e.boundaryCertified).length};
 return {schema:'atlas-hist-ui-2-0-rohgis-review-v1',policy:'1930 source snapshot only. State membership and source attribute parentage are distinct; OCR-attested urban subtype and nominal plasa reviews are not legal certification. No new identity, boundary, name or continuity admission.',stats,entries};
}
