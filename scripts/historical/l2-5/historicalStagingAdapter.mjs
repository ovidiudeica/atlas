// Offline sidecar only. No runtime import, network calls, writes or event materialization.
import {createHash} from 'node:crypto';
export const FIELDS=['entityId','versionId','nameRo','kind','parentId','geometryId','geometryShard','sourceRecordId','sourceHashSha256','sourceDriveFileId','sourceCollectionPeriod','sourceParentLabel','start','end','temporalStatus','parentageEvidenceStatus','boundaryCertified','crossFamilyIdentityCertified'];
export const PIN={commit:'6f3277e520e75cef43b675d7bcfb4e3910fb7315',blob:'85ba8e4dbefec8389f80392d0f5ccd5082bf3d11',projection:'0eee3f074ecb02dd19e0c501e49efb2666a8a2bee5e98c7e7113f5fa021e8d06'};
const root='ohm:provisional-entity:Regatul%20Rom%C3%A2niei', sha=s=>createHash('sha256').update(s).digest('hex');
const require=(x,msg)=>{if(!x)throw Error(msg)};
const uniq=(rows,key,n)=>{require(Array.isArray(rows)&&rows.length===n,`count ${key}`);const m=new Map(rows.map(x=>[x[key],x]));require(m.size===n&&!m.has(undefined),`duplicate/missing ${key}`);return m};
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function countyProjection(c){const v=c.versions.filter(x=>x.kind==='judet').sort((a,b)=>a.entityId<b.entityId?-1:a.entityId>b.entityId?1:0);uniq(v,'entityId',71);const common=FIELDS.filter(k=>v.every(x=>x[k]===v[0][k]));const keys=FIELDS.filter(k=>!common.includes(k));return {common:Object.fromEntries(common.map(k=>[k,v[0][k]])),keys,rows:v.map(x=>keys.map(k=>x[k]))}};
export function validateSource(c,{projectionOnly=false}={}){
 require(c.schema==='hist-ohm-tree4-rohgis-1930-catalog-v1'&&c.yearFilterRestriction==='ONLY_1930'&&c.documentaryStateRoot===root,'production schema/filter/root');
 require(sha(JSON.stringify(countyProjection(c)))===PIN.projection,'county projection drift');
 if(!projectionOnly){
  const m=uniq(c.versions,'entityId',565);uniq(c.versions,'geometryId',565);require(c.admittedSnapshot==='1930'&&c.historicalLegalBoundariesCertified===false&&c.sourceFamily==='ROHGIS','production snapshot');
  const counts={judet:71,plasa:322,urban_unit:172};for(const [kind,n] of Object.entries(counts))require(c.versions.filter(v=>v.kind===kind).length===n,'rank counts');
  for(const v of c.versions){require(v.start==='1930-01-01'&&v.end==='1930-12-31'&&v.temporalStatus==='DOCUMENTARY_1930_SNAPSHOT_ONLY'&&v.versionId===v.entityId+':version:1930'&&v.boundaryCertified===false&&v.crossFamilyIdentityCertified===false,'source temporal/certification drift');require(v.kind==='judet'?v.parentId===root:m.get(v.parentId)?.kind==='judet','parent');}
 }
 return true;
}
export function buildOfflineProposal(c,s,decisions,{projectionOnly=false}={}){
 validateSource(c,{projectionOnly});require(s.schema==='atlas-historical-l2-5-staging-v1'&&s.offlineOnly===true&&s.publishEnabled===false&&s.runtimeEnabled===false&&s.sourceCatalog.commit===PIN.commit&&s.sourceCatalog.blobSha===PIN.blob&&s.sourceCatalog.yearFilterRestriction==='ONLY_1930','staging contract');
 require(Array.isArray(s.events)&&s.events.length===0,'effective event prohibited');
 const m=uniq(c.versions.filter(v=>v.kind==='judet'),'entityId',71), refs=uniq(s.existingVersions,'entityId',71), entities=uniq(s.entities,'entityId',71);
 for(const [id,v] of refs){require(m.has(id)&&entities.has(id)&&FIELDS.every(k=>v[k]===m.get(id)[k]),'reference mismatch '+id);require(entities.get(id).nameRo===v.nameRo,'identity mismatch');}
 for(const x of uniq(s.institutionalObservations,'entityId',71).values())require(refs.get(x.entityId)?.versionId===x.sourceVersionId&&x.asOfYear===1930&&x.validFrom===null&&x.validTo===null,'existence');
 for(const x of uniq(s.administrativeRelations,'childEntityId',71).values())require(refs.get(x.childEntityId)?.versionId===x.childVersionId&&x.parentEntityId===root&&x.asOfYear===1930&&x.validFrom===null&&x.validTo===null,'membership');
 const ev=uniq(s.evidence,'evidenceId',518);const dup=new Map();require(s.evidenceLinks.length===22,'links');const seen=new Set();for(const l of s.evidenceLinks){require(ev.has(l.ref_a)&&ev.has(l.ref_b)&&l.ref_a!==l.ref_b,'link orphan');const k=JSON.stringify([l.ref_a,l.ref_b,l.tip]);require(!seen.has(k),'duplicate link');seen.add(k);if(l.tip==='RELUARE_EXPLICITA'){require(!dup.has(l.ref_a),'duplicate alias');dup.set(l.ref_a,l.ref_b)}}require(dup.size===12,'alias count');for(const [id,x] of ev){require(x.duplicateOf===(dup.get(id)??null)&&!dup.has(x.duplicateOf)&&x.materializedEventId===null&&x.publication==='NOT_AUTHORIZED','alias/event/publication');}
 const q=new Set(s.quarantine.entityIds);require(q.size===2&&q.has('rohgis:county:1930:cahul')&&q.has('rohgis:county:1930:falciu')&&s.quarantine.runtimeEnabled===false,'quarantine');
 const d=new Map(decisions.map(x=>[x.assetId,x]));require(d.size===decisions.length,'duplicate decisions');
 const proposalGeometry=[];for(const x of uniq(s.geometryUseProposals,'entityId',18).values()){const v=m.get(x.entityId), decision=d.get(x.proposalId);require(v&&!q.has(x.entityId)&&v.versionId===x.sourceVersionId&&v.geometryId===x.existingGeometryId&&x.existingGeometryId==='rohgis:geom:'+x.wkbSha256.slice(0,24)&&v.sourceHashSha256===x.sourceSha256,'geometry reference');require(x.sourcePerspective===1930&&x.targetPerspective===1926&&x.validFrom===null&&x.validTo===null&&x.boundaryCertified===false&&x.runtimeEnabled===false&&x.publication==='NOT_AUTHORIZED','geometry temporal/promotion');require(x.assetFile==='offline_geometry/county_1926_temporal_reuse.gpkg'&&x.layer==='county_temporal_reuse','geometry restricted path');require(decision&&['PASS','CONDITIONAL','HOLD'].includes(decision.verdict),'decision missing');require(decision.verdict!=='PASS'||x.status==='ACCEPT_APPROXIMATION_OFFLINE','conditional bypass');if(decision.verdict==='PASS')proposalGeometry.push({...x,qaVerdict:'PASS',useKind:'APPROXIMATE_1926_REVIEW_ONLY'});}
 const statistics=[];for(const x of uniq(s.statisticalObservations,'observationId',16).values()){require(m.has(x.countyEntityId)&&x.observedOn==='1930-12-29'&&Number.isInteger(x.population)&&x.population>=0&&x.nonAdditive===true&&x.factType==='STATISTICAL_OBSERVATION_NOT_LEGAL_TRANSFER'&&x.administrativeEntityId===null&&x.administrativeRelationId===null&&x.publication==='NOT_AUTHORIZED','statistic');require(d.get(x.observationId)?.verdict==='PASS','stat decision');statistics.push(x)}
 for(const x of uniq(s.lineReferences,'referenceId',4).values())require(x.year===1930&&x.validFrom===null&&x.validTo===null&&x.runtimeEnabled===false&&x.publication==='NOT_AUTHORIZED'&&x.assetFile==='offline_geometry/sectoare_referinta_1930.geojson','line reference');
 for(const x of uniq(s.experimental,'experimentId',9).values())require(x.runtimeEnabled===false&&x.publication==='NOT_AUTHORIZED'&&x.status==='EXPERIMENTAL_NOT_ADMITTED'&&x.assetFile.startsWith('restricted/'),'experimental');
 // The sidecar contains no geometry coordinates, runtime versions, writes or public changes.
 return {schema:'atlas-historical-l2-5-review-sidecar-v1',offlineOnly:true,publishEnabled:false,runtimeEnabled:false,sourceCatalog:PIN,projectionOnlyTest:projectionOnly,productionFilter:'ONLY_1930',geometryProposals:proposalGeometry,statisticalObservations:statistics,evidence:s.evidence,evidenceLinks:s.evidenceLinks,events:[],restrictedExcluded:true};
}
// Review sidecar never supplies a source version for a year other than 1930.
export const productionVersionsAtYear=(catalog,year)=>year===1930?catalog.versions:[];
