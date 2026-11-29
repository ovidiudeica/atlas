// HIST-UI.2.0: pure deterministic HistoGIS classification. No canonical writes.
export const inputs = {
  "histo": {
    "path": "docs/historical/archive/histogis-v9.0/supplemental-index.json",
    "gitBlob": "9098784476402638b0a54fcc49f78ef59854cabd"
  },
  "pilot": {
    "path": "docs/historical/archive/histogis-v9.0/pilot-catalog.json",
    "gitBlob": "07f31853ae4e3d2e6c3a74551cfc7f379fd4cac0"
  },
  "admissions": {
    "path": "public/data/historical/v1/admissions.json",
    "gitBlob": "01b267604884fbd79228e407bd4e8be9a2fe22f7"
  },
  "normative": {
    "path": "public/data/historical/v1/boundary-parentage-review.json",
    "gitBlob": "cb9fb0dd659bab1f5bd2562e14acd7197c7b205d"
  },
  "georef": {
    "path": "public/data/historical/v1/georeferencing-3c-results.json",
    "gitBlob": "cfc65b32b38ab7c2fe0090b7f280aca06b7e2ffa"
  }
};
export function classifyHistoGIS(d){
 const types={'District Captaincy':'district_captaincy','Statutory City':'statutory_city','County':'county_type_review','Seat':'seat','District':'district','Grand Principality':'grand_principality','Kingdom':'kingdom_type_review','Duchy':'duchy'};
 const ids=new Map(d.pilot.versions.map(v=>[v.id,v])),att=new Map();
 for(const a of d.admissions.identityAttestations){if(!att.has(a.historicalVersionId))att.set(a.historicalVersionId,[]);att.get(a.historicalVersionId).push(a);}
 const entries=d.histo.entries.map(e=>{
  const p=ids.get(e.id);if(!p||p.geometryId!==e.geometryId||p.entityId!==e.entityId||p.sourceOriginalType!==e.sourceType)throw Error('Pilot/supplemental mismatch '+e.id);
  if(!types[e.sourceType])throw Error('Unknown source type '+e.id);
  const evidence=att.get(e.id)||[],qualified=evidence.filter(a=>a.evidenceStatus==='qualified');
  const reasons=[];
  if(e.sourceType==='Kingdom'&&qualified.some(a=>a.verifiedHistoricalType==='Duchy'))reasons.push('SOURCE_KINGDOM_VS_DOCUMENTARY_DUCHY');
  if(e.sourceType==='County'&&qualified.some(a=>a.verifiedHistoricalType!=='County'))reasons.push('SOURCE_TYPE_VS_DOCUMENTARY_TYPE_REVIEW');
  if(e.sourceType==='County')reasons.push('COUNTY_TRANSLATION_AND_INSTITUTIONAL_TYPE_REVIEW');
  if(e.sourcePeriod.start===null||e.sourcePeriod.end===null)reasons.push('INCOMPLETE_SOURCE_INTERVAL');
  const clusterHint=e.region==='transylvania'?'transylvania':e.region==='bukovina'?'habsburg':null;
  if(!clusterHint)throw Error('Unknown source regional grouping '+e.id);
  return {id:e.id,entityId:e.entityId,sourceName:e.displayName,sourceType:e.sourceType,proposedType:types[e.sourceType],scope:'politico_administrative_candidate',geometryId:e.geometryId,period:e.sourcePeriod,sourceStatus:e.status,identityStatus:qualified.length?'documentary_attestation_at_stated_date_only':'source_candidate_or_in_review',identityAttestations:evidence.map(a=>({id:a.id,status:a.evidenceStatus,verifiedType:a.verifiedHistoricalType,scope:a.scope,attestedAt:a.attestedAt})),boundaryCertified:false,clusterHint,reviewFlags:reasons};
 });
 if(ids.size!==entries.length||new Set(entries.map(e=>e.id)).size!==ids.size)throw Error('Pilot versions not accounted for exactly once');
 const relations=d.histo.relations.map(r=>({id:r.id,parentVersionId:r.parentId,childVersionId:r.childId,start:r.start,end:r.end,sourceOnly:r.sourceOnly,qualifiedHistoricalParentage:r.qualifiedHistoricalParentage,topologicalReviewRequired:r.topologicalReviewRequired,outsideParentPercent:r.outsideParentPercent}));
 const hierarchy=d.normative.legalHierarchy;
 const normativeNodes=hierarchy.regions.flatMap(r=>[{id:r.id,name:r.originalName,kind:'kreis',parentId:r.lawParentId,sourceHistoricalVersionId:r.sourceHistoricalVersionId??null,geometryId:null,sourceGeometryAssociationOnly:true,activeAdministrationVerified:false,boundaryCertified:false},...r.children.map(c=>({id:c.id,name:c.originalName,kind:'political_district',parentId:c.parentId,sourceHistoricalVersionId:c.sourceHistoricalVersionId??null,geometryId:null,sourceGeometryAssociationOnly:true,activeAdministrationVerified:c.activeAdministrationVerified,boundaryCertified:false}))]);
 const stats={versions:entries.length,sourceEntities:new Set(entries.map(e=>e.entityId)).size,geometryAssets:new Set(entries.map(e=>e.geometryId)).size,types:Object.fromEntries([...new Set(entries.map(e=>e.proposedType))].sort().map(k=>[k,entries.filter(e=>e.proposedType===k).length])),sourceRelations:relations.length,topologyHold:relations.filter(r=>r.topologicalReviewRequired).length,qualifiedIdentityAttestations:d.admissions.identityAttestations.filter(a=>a.evidenceStatus==='qualified').length,identityAttestationsInReview:d.admissions.identityAttestations.filter(a=>a.evidenceStatus==='in_review').length,normativeSnapshotNodes:normativeNodes.length,qualifiedHistoricalParentage:relations.filter(r=>r.qualifiedHistoricalParentage).length};
 return {schema:'atlas-hist-ui-2-0-histogis-review-v1',policy:'Existing HistoGIS pilot and supplemental versions are the same source inventory, not additive. Source types retained; dated documentary attestations do not certify full intervals. Cluster hints are editorial, not hierarchy. Normative snapshot nodes are separate from source versions and do not inherit polygon identity.',stats,entries,relations,documentaryRelationAttestations:d.admissions.relationAttestations.map(a=>({id:a.id,sourceRelationId:a.sourceRelationId,status:a.evidenceStatus,kind:a.kind,attestedAt:a.attestedAt,directAdministrativeParentCertified:a.directAdministrativeParentCertified})),normativeSnapshot:{attestedAt:hierarchy.attestedAt,evidenceId:hierarchy.evidenceId,claimStatus:hierarchy.claimStatus,effectiveOperationConfirmed:hierarchy.effectiveOperationConfirmed,completeDurationConfirmed:hierarchy.completeDurationConfirmed,nodes:normativeNodes},boundaryHolds:d.georef.eightCases.map(x=>({childName:x.childName,parentName:x.parentName,decision:x.decision,legalBoundaryCertified:x.legalBoundaryCertified}))};
}
