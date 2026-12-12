import {projectInstitutionalForest} from './historicalInstitutionalForest.mjs';
import {projectInstitutionalContexts} from './historicalInstitutionalContexts.mjs';
const copy=x=>structuredClone(x);
function freeze(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x}
const imm=x=>freeze(copy(x));
const key=(f,n)=>f+':'+n;
const list=x=>Array.isArray(x)?x:[];
function checkedQuery(q){
 if(!q||typeof q!=='object'||!['all','year','date'].includes(q.mode)||Object.keys(q).some(k=>!['mode','year','date'].includes(k)))throw Error('Invalid generic source filter');
 if(q.mode==='all')return {mode:'all',year:null,date:null};
 if(!Number.isInteger(q.year)||q.year<1||q.year>9999)throw Error('Invalid year');
 if(q.mode==='year'){if(q.date!=null)throw Error('Mixed year/day reference');return {mode:'year',year:q.year,date:null};}
 if(typeof q.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(q.date)||Number(q.date.slice(0,4))!==q.year||!Number.isFinite(Date.parse(q.date+'T00:00:00Z'))||new Date(q.date+'T00:00:00Z').toISOString().slice(0,10)!==q.date)throw Error('Invalid exact day');
 return {mode:'date',year:q.year,date:q.date};
}
export function createInstitutionalReviewAdapter({inventory,parentage,documentaryParents,admissions}){
 const i=imm(inventory),p=imm(parentage),d=imm(documentaryParents),a=imm(admissions);
 if(i.versions.length!==758||i.reviewGroups.length!==697||i.documentaryNodes.length!==12||i.normativeSnapshot.nodes.length!==41||i.relations.ohmGroupMembership.length!==97||p.links.length!==97||p.retractedLinks.length!==1||d.nodes.length!==12||a.bridges.length!==5||a.geometryDecisions.length!==0)throw Error('Institutional source scope drift');
 const byId=new Map(p.links.map(x=>[x.id,x]));if(byId.size!==97)throw Error('Duplicate native membership ID');
 const docs=new Map(d.nodes.map(x=>[x.id,x]));if(docs.size!==12)throw Error('Duplicate documentary node');
 const sourceVersions=i.versions.map(v=>({id:key(v.family,v.sourceRecord.id),native:{family:v.family,nativeId:v.sourceRecord.id},name:v.sourceRecord.sourceName,reviewKey:v.reviewKey,sourceType:v.sourceRecord.sourceType,proposedType:v.sourceRecord.proposedType,reference:v.sourceRecord.period,legalInterval:null,identityCertified:v.identityCertified===true,boundaryCertified:v.sourceRecord.boundaryCertified===true,geometryPolicy:v.family==='HISTOGIS'?'WITHDRAWN':'SOURCE_REFERENCE_ONLY',nativeRecord:v}));
 const relations=i.relations.ohmGroupMembership.map(r=>{
  const nativeRecord=byId.get(r.id);if(!nativeRecord||nativeRecord.childSourceGroup!==r.child||nativeRecord.parentSourceGroup!==r.parent||nativeRecord.start!==r.start||nativeRecord.end!==r.end)throw Error('Membership identity mismatch '+r.id);
  const locators=list(nativeRecord.evidence).map((e,n)=>({sourceId:'OHM:membership:'+r.id+':'+n,nativeLocator:String(e.detail??e.url??e.type),visibility:'PUBLIC',...(e.url?{url:e.url}:{})}));
  return {id:r.id,subjectGroup:r.child,objectGroup:r.parent,type:'QUALIFIED_GROUP_MEMBERSHIP_ONLY',reference:{start:r.start,end:r.end},identityCertified:false,boundaryCertified:false,legalInterval:null,qualifiedVersionParent:false,locators,nativeRecord};
 });
 const catalog=imm({sourceVersions,reviewGroups:i.reviewGroups.map(g=>({id:g.reviewKey,kind:'EDITORIAL_SOURCE_REVIEW_GROUP',sourceVersionIds:g.sourceVersionIds,identityCertified:false,nativeRecord:g})),documentaryNodes:i.documentaryNodes.map(x=>({id:x.id,geometryAvailable:false,nativeRecord:docs.get(x.id),reviewRecord:x})),normativeNodes:i.normativeSnapshot.nodes.map(n=>({id:n.id,parentId:n.parentId,reference:i.normativeSnapshot.attestedAt,qualifiedDirectParent:false,geometryAvailable:false,activeAdministrationVerified:false,nativeRecord:n})),groupMembership:relations,retracted:p.retractedLinks,legacySourceRelations:i.relations.histogisSource,legacyDocumentaryRelations:i.relations.histogisDocumentary,legacyIdentityAttestations:a.identityAttestations,legacyRelationAttestations:a.relationAttestations,legacySourceOverlap:a.bridges,boundaryHolds:i.boundaryHolds});
 const rels=new Map(relations.map(r=>[r.id,r]));
 function project(q){
  q=checkedQuery(q);const nativeProjection=projectInstitutionalContexts(i,q),f=nativeProjection.forest;
  const scopeId='SOURCE_FILTER:'+q.mode+':'+(q.date??q.year??'all');
  const nodes=f.nodes.map(n=>({id:n.id,type:n.kind==='documentary'?'DOCUMENTARY_BRANCH':'SOURCE_GROUP',perspectiveId:scopeId,label:n.record?.names?.ro??n.sourceKey??n.id,children:n.children,versionId:null,relationId:null}));
  const groups=nativeProjection.contexts.map(c=>({id:'EDITORIAL:'+c.id,type:'EDITORIAL_GROUP',perspectiveId:scopeId,label:c.ro,children:Object.values(c.sections).flat(),versionId:null,relationId:null}));
  const groupEdges=f.edges.map(e=>({child:e.child,parent:e.parent,relationId:e.link.id,kind:'QUALIFIED_GROUP_MEMBERSHIP_ONLY',qualifiedVersionParent:false,source:rels.get(e.link.id)}));
  if(groupEdges.some(x=>!x.source))throw Error('Unresolved group membership provenance');
  return imm({scopeId,query:q,navigationNodes:[...nodes,...groups],qualifiedGroupEdges:groupEdges,sourceCandidates:f.candidates,ambiguous:f.ambiguous,normativeNodes:f.normativeNodes,documentaryWindows:f.documentaryWindows,retracted:catalog.retracted,nativeProjection});
 }
 return Object.freeze({catalog:()=>catalog,project});
}
