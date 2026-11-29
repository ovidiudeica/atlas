// HIST-UI.3a.1 — deterministic read-only audit from a checkout of the audit branch.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>readFileSync(resolve(root,p));
const load=p=>JSON.parse(read(p));
const blob=p=>{const b=read(p);return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
function validate(j,e,cat,src){
 const checks=[];const ok=(name,p)=>{if(!p)throw Error("FAIL "+name);checks.push(name)};const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 ok("baseline",j.baseline==="f954dd335182af8223477fdc39094030258ab982"&&e.baseline===j.baseline);
 for(const f of ["OHM","ROHGIS","HISTOGIS"]){const a=j.versions.filter(v=>v.family===f);ok(f+" input blob",src[f].sha===j.inputs[f].blob);ok(f+" exact source records",eq(a.map(v=>v.sourceRecord),src[f].data.entries));}
 ok("OHM documentary nodes",eq(j.documentaryNodes,src.OHM.data.documentary));ok("OHM active and retracted relations",eq(j.relations.ohmGroupMembership,src.OHM.data.relations)&&eq(j.relations.ohmRetracted,src.OHM.data.retractedLinks));
 ok("HistoGIS source and documentary relations",eq(j.relations.histogisSource,src.HISTOGIS.data.relations)&&eq(j.relations.histogisDocumentary,src.HISTOGIS.data.documentaryRelationAttestations));
 ok("HistoGIS normative and boundary holds",eq(j.normativeSnapshot,src.HISTOGIS.data.normativeSnapshot)&&eq(j.boundaryHolds,src.HISTOGIS.data.boundaryHolds));
 const vmap=new Map(j.versions.map(v=>[v.sourceRecord.id,v]));ok("758 unique versions",j.versions.length===758&&vmap.size===758);ok("743 original geometry references",new Set(j.versions.map(v=>v.sourceRecord.geometryId)).size===743);
 const keys=new Set(j.versions.map(v=>v.family+":"+v.sourceKey));ok("694 source identity/group keys",keys.size===694);
 const groupIds=j.reviewGroups.flatMap(g=>g.sourceVersionIds);ok("697 unique review groups",j.reviewGroups.length===697&&new Set(j.reviewGroups.map(g=>g.reviewKey)).size===697);
 ok("lossless homogeneous partition",groupIds.length===758&&new Set(groupIds).size===758&&j.reviewGroups.every(g=>g.sourceVersionIds.every(id=>vmap.get(id)?.reviewKey===g.reviewKey&&vmap.get(id)?.sourceKey===g.sourceKey&&vmap.get(id)?.family===g.family&&vmap.get(id)?.sourceRecord.proposedType===g.proposedType)));
 const mix=new Map();for(const v of j.versions){const k=v.family+":"+v.sourceKey;if(!mix.has(k))mix.set(k,new Set());mix.get(k).add(v.sourceRecord.proposedType);}
 ok("type split only for heterogeneous source groups",j.versions.every(v=>v.reviewKey===`review:${v.family}:${v.sourceKey}${mix.get(v.family+":"+v.sourceKey).size>1?":"+v.sourceRecord.proposedType:""}`));
 ok("no invented legal or geometry intervals",j.versions.every(v=>v.identityCertified===false&&[v.existenceFrom,v.existenceTo,v.geometryValidFrom,v.geometryValidTo].every(x=>x===null))&&j.reviewGroups.every(g=>g.identityCertified===false));
 const expected=j.versions.filter(v=>v.family==="ROHGIS"&&["judet","plasa"].includes(v.sourceRecord.sourceKind)),cm=new Map(cat.versions.map(v=>[v.versionId,v]));ok("393 evidence rows",expected.length===393&&e.rows.length===393&&new Set(e.rows.map(a=>a[2])).size===393);
 ok("individual triple key and locator joins",e.rows.every(a=>{const v=vmap.get(a[2]),x=cm.get(a[2]);return expected.includes(v)&&x&&a[0]===x.kind&&a[1]===x.entityId&&a[1]===v.sourceRecord.entityId&&a[3]===x.geometryId&&a[3]===v.sourceRecord.geometryId&&a[4]===x.nameRo&&a[5]===x.sourceParentLabel&&a[6]===String(x.sourceRecordId)&&a[7]===v.institutionalAttestation.status&&a[9]===x.sourceCollectionPeriod&&a[10].length>0}));
 const counts={};for(const a of e.rows){const k=a[0]+"|"+a[7];counts[k]=(counts[k]||0)+1;}
 ok("inherited evidence counts",counts["judet|OFFICIAL_NOMINAL_TEXT_ATTESTATION"]===71&&counts["plasa|OFFICIAL_NOMINAL_TEXT_ATTESTATION"]===52&&counts["plasa|OFFICIAL_NOMINAL_VARIANT_CANDIDATE"]===1&&counts["plasa|INHERITED_STATISTICAL_REGISTER_CANDIDATE"]===269&&Object.keys(counts).length===4);
 ok("date only for nominal attestations",e.rows.every(a=>a[7]==="OFFICIAL_NOMINAL_TEXT_ATTESTATION"?["1930-01-01","1930-02-01"].includes(a[8]):a[8]===""));
 ok("counter-indication preserved",e.rows.some(a=>a[6]==="283"&&a[12]==="MO 25/1930: Criuleni în Orhei; nu Mășcăuți"&&a[7]==="INHERITED_STATISTICAL_REGISTER_CANDIDATE"));
 let h=2166136261,s=JSON.stringify(e.rows);for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;ok("local CSV projection fingerprint",h.toString(16)==="362da890"&&s.length===105909);
 return checks;
}
const cp='docs/historical/classification/';
const j=load(cp+'HIST-UI.3a-INSTITUTIONAL-REVIEW.json');
const e=load(cp+'HIST-UI.3a.1-EVIDENCE-LOCATORS.json');
const cat=load('public/data/historical/v1/rohgis/catalog-1930.json');
const src=Object.fromEntries(['OHM','ROHGIS','HISTOGIS'].map(f=>{const p=cp+'HIST-UI.2.0-'+f+'.json';return [f,{data:load(p),sha:blob(p)}]}));
const checks=validate(j,e,cat,src);
if(createHash('sha256').update(JSON.stringify(e.rows)).digest('hex')!==e.projectionSha256||e.projectionSha256!=='9208a168b7de2e7c97aec6dbe23660cdd7d846ec4c1d228e05ff2b312e836610')throw Error('SHA256 evidence projection mismatch');
console.log(JSON.stringify({status:'PASS',checks:[...checks,'SHA256 evidence projection']},null,2));
