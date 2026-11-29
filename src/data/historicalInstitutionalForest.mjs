// HIST-UI.3b — review projection; never promotes source identity or boundary.
import {evidenceMatches,sourceTemporalStatus} from './atlasTemporal.mjs';

export function projectInstitutionalForest(inventory,q){
 const groups=new Map(), versions=new Map(inventory.versions.map(v=>[v.sourceRecord.id,v]));
 const nodes=new Map(), candidates=[], ambiguous=[], edges=[];
 function add(n){if(nodes.has(n.id))throw Error('Duplicate node '+n.id);nodes.set(n.id,{...n,children:[]});}
 for(const g of inventory.reviewGroups){
  const rows=g.sourceVersionIds.map(id=>{const v=versions.get(id);if(!v)throw Error('Missing version '+id);return v});
  const statuses=rows.map(v=>({id:v.sourceRecord.id,status:sourceTemporalStatus({sourceFamily:v.family,sourcePeriod:v.sourceRecord.period},q)}));
  const key=g.family+':'+g.sourceKey;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(g.reviewKey);
  add({id:g.reviewKey,kind:'review_group',sourceKey:g.sourceKey,family:g.family,type:g.proposedType,versions:statuses,identityCertified:false});
 }
 for(const d of inventory.documentaryNodes)add({id:d.id,kind:'documentary',record:d,versions:[]});
 // Keep original group scope even when its versions span multiple institutional types.
 const ohmEndpoint=k=>{
  if(nodes.has(k)&&nodes.get(k).kind==='documentary')return k;
  const ids=groups.get('OHM:'+k);
  if(!ids?.length)return null;
  const id='scope:OHM:'+k;
  if(!nodes.has(id))add({id,kind:'source_group_scope',sourceKey:k,reviewRefs:[...ids],versions:[],identityCertified:false});
  return id;
 };
 const retracted=new Set(inventory.relations.ohmRetracted.map(x=>x.id));
 const windows=inventory.relations.ohmGroupMembership.filter(x=>!retracted.has(x.id)&&x.kind==='direct_administrative_membership'&&x.evidenceStatus==='qualified_membership_only'&&evidenceMatches(x,q));
 const byChild=new Map();
 for(const l of windows){if(!byChild.has(l.child))byChild.set(l.child,[]);byChild.get(l.child).push(l);}
 const parentOf=new Map();
 for(const [child,links] of byChild){
  const c=ohmEndpoint(child);
  if(q.mode==='all'||links.length!==1){if(q.mode!=='all')ambiguous.push({child,links});continue;}
  const l=links[0],p=ohmEndpoint(l.parent);
  if(!c||!p||c===p){ambiguous.push({child,links,reason:'invalid_endpoint'});continue;}
  parentOf.set(c,{parent:p,link:l});
 }
 // Reject every edge in a cycle, not just whichever edge was encountered last.
 const cyclic=new Set();
 for(const start of parentOf.keys()){
  const path=[],seen=new Map();let x=start;
  while(parentOf.has(x)){
   if(seen.has(x)){for(const k of path.slice(seen.get(x)))cyclic.add(k);break;}
   seen.set(x,path.length);path.push(x);x=parentOf.get(x).parent;
  }
 }
 for(const [c,{parent:p,link}] of parentOf){
  if(cyclic.has(c)){ambiguous.push({child:c,links:[link],reason:'cycle'});continue;}
  nodes.get(p).children.push(c);edges.push({child:c,parent:p,kind:'qualified_group_membership',link});
 }
 // Candidate relations are navigable references, never qualified tree edges.
 const roh=inventory.versions.filter(v=>v.family==='ROHGIS');
 const rohMap=new Map(roh.map(v=>[v.sourceKey,v.reviewKey]));
 if(q.mode==='all'||q.year===1930)for(const v of roh){
  const r=v.sourceRecord;
  const p=rohMap.get(r.parentId)??(r.parentId==='ohm:provisional-entity:Regatul%20Rom%C3%A2niei'?ohmEndpoint('Regatul României'):null);
  candidates.push({child:v.reviewKey,parent:p,originalParent:r.parentId,kind:'rohgis_snapshot_reference',status:r.parentageEvidenceStatus,referenceYear:1930,qualifiedDirectParent:false});
 }
 for(const l of inventory.relations.histogisSource){
  if(q.mode!=='all'&&!evidenceMatches(l,q))continue;
  candidates.push({childVersion:l.childVersionId,parentVersion:l.parentVersionId,kind:'histogis_source_reference',topologyHold:l.topologicalReviewRequired,qualifiedDirectParent:false,link:l});
 }
 const normative=inventory.normativeSnapshot;
 const a=normative.attestedAt.at;
 const day=String(a.year)+'-'+String(a.month).padStart(2,'0')+'-'+String(a.day).padStart(2,'0');
 const showNorm=q.mode==='all'||q.mode==='year'&&q.year===a.year||q.mode==='date'&&q.date===day;
 const normativeNodes=showNorm?normative.nodes.map(n=>({...n,qualifiedDirectParent:false})):[];
 const childIds=new Set(edges.map(e=>e.child));
 for(const n of nodes.values())n.children.sort();
 return {nodes:[...nodes.values()],roots:[...nodes.keys()].filter(id=>!childIds.has(id)).sort(),edges,candidates,ambiguous,documentaryWindows:windows,normativeNodes,normativeAttestation:showNorm?normative.attestedAt:null,histogisDocumentary:inventory.relations.histogisDocumentary};
}
