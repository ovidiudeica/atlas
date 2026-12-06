import projection from './historical1922Projection.mjs';
export function validate1922(d) {
 const fail = m => {throw Error(m)};
 if(d.schema!=='atlas-historical-documentary-1922-offline-v1'||d.reference_year!==1922||d.date_precision!=='year_attestation'||d.publication!=='NOT_AUTHORIZED'||d.legal_validity_certified!==false||d.geometry_admitted!==0||d.proposal1920Excluded!==true) fail('Invalid documentary scope');
 if(!Array.isArray(d.legalEvents)||d.legalEvents.length||!Array.isArray(d.actualBridge)||d.actualBridge.length) fail('Prohibited links/events');
 if(!Array.isArray(d.entities)||d.entities.length!==76||new Set(d.entities.map(e=>e.id)).size!==76) fail('Count/ID mismatch');
 const groups=Object.values(d.editorial_groups); if(groups.length!==4||groups.some(g=>g.kind!=='EDITORIAL_ONLY'||g.legalParent!==false)) fail('Editorial groups only');
 const expected={VR:34,BU:11,BA:9,TR:22};
 for(const [key,count] of Object.entries(expected)) {
  const g=d.editorial_groups[key]; const rows=d.entities.filter(e=>e.source_group===g?.label);
  if(g?.count!==count||rows.length!==count||rows.some((e,i)=>e.row_in_group!==i+1||!e.id.startsWith('l3-doc-1922-'+key.toLowerCase()+'-')))fail('Group coverage/ordering');
 }
 for(const e of d.entities){
  if(!/^l3-doc-1922-(vr|bu|ba|tr)-[a-z0-9-]+$/.test(e.id)||e.type!=='county'||e.attestation_year!==1922||e.status!=='DOCUMENTARY_ATTESTATION_ONLY'||e.boundaryCertified!==false||e.sourceVisualVerified!==true||e.validFrom!==null||e.validTo!==null||e.legalParentId!==null||e.geometryId!==null||e.reportedSeat.dateCertified!==false||e.reportedSeat.referenceWindow!=='1919–1925') fail('Unsafe entry '+e.id);
  if(!e.name||e.nameEn!==e.name+' County'||!e.reportedSeat.name||e.sources?.length!==2||e.sources.some(s=>s.referenceYear!==1922||s.row!==e.row_in_group||s.printedPage!==e.printed_page||!s.url.startsWith('https://dspace.bcucluj.ro/bitstream/')))fail('Source locator '+e.id);
  if(e.sources[0].edition!==1923||e.sources[1].edition!==1924||e.sources[0].pdfPage!==e.printed_page+24||e.sources[1].pdfPage!==e.printed_page+21)fail('Edition or page mismatch');
  if(e.existence!=='ATTESTED_OFFICIAL_TABLE'||e.membership!=='ROMANIA_DOCUMENTED_DIRECT_PARENT_NOT_CERTIFIED'||![0,1].includes(e.reportedSeat.officialUrbanSeatCount))fail('Qualification mismatch');
  if(Object.hasOwn(e,'geometry')||Object.hasOwn(e,'parentId')||Object.hasOwn(e,'actualId')||Object.hasOwn(e,'eventId'))fail('Unauthorized fields');
 }
 return true;
}
validate1922(projection);
export function isDocumentary1922Time(time){return time?.mode==='year'&&time.year===1922;}
export function documentary1922AtTime(time){return isDocumentary1922Time(time)?projection.entities:[];}
export const documentary1922Groups=Object.freeze(Object.entries(projection.editorial_groups).map(([id,g])=>Object.freeze({id,...g})));
export function toDocumentary1922Entry(record){
 if(!projection.entities.includes(record))throw Error('Unqualified 1922 record');
 return {id:record.id,documentary1922:record,sourceFamily:'DOCUMENTARY_1922',sourceGroup:record.source_group,
  displayName:{ro:'Județul '+record.name,en:record.nameEn},sourceType:'county_judet',
  sourcePeriod:{start:null,end:null,kind:'undated',sourceOnly:true},
  geometryId:'',featureId:'',geometryShard:'',sourceDriveFileId:null,sourcePath:'Anuarele statistice 1923 și 1924',
  sourceFileSha256:'',geometryValidSource:false,sourceFilename:'Anuarul statistic',sourceRelationId:null,
  provenance:'1922 documentary attestation; source-specific identity',status:'source_candidate_not_certified',sourceTagWarnings:[]};
}
