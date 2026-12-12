import {rankSearchFields} from './atlasInterop.mjs';
import {createHistoricalModel,listPerspectives,resolvePerspective,getPerspective,nativeQuery,resolveQuery} from './unifiedHistorical.mjs';
export {listPerspectives,resolvePerspective,getPerspective,nativeQuery,resolveQuery};
const clone=x=>structuredClone(x);
function freeze(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x}
const imm=x=>freeze(clone(x));
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const arr=x=>Array.isArray(x)?x:[];
const native=(family,nativeId)=>({family,nativeId});
const qUnknown=(axis,reason)=>({axis,grade:'UNKNOWN',nativeGrade:'NOT_INDEPENDENTLY_CERTIFIED',decisionState:'UNKNOWN',evidence:[],reason});
const string=x=>typeof x==='string'&&x.length>0;
const key=(f,n)=>f+':'+n;
const sourceKey=(f,n)=>key(f,'source:'+encodeURIComponent(n));
const label=x=>typeof x==='string'?x:null;
function scalarFields(o,keys){return keys.flatMap(k=>{const x=o?.[k];return string(x)||typeof x==='number'?[[k,String(x)]]:[]})}
const gradeFields=['identity','existence','affiliation','membership','documentary','implementation','interval','geometry','geometryVerdict','rights','documentaryRights','dateGrade','sourceQualification','status','grade','temporalStatus','parentageEvidenceStatus'];
function rawGrade(value){return /^PASS(?:_|$)/.test(value)?'PASS':/^CONDITIONAL(?:_|$)/.test(value)?'CONDITIONAL':/^HOLD(?:_|$)/.test(value)?'HOLD':'UNKNOWN'}
const refFields=['source','locator','documentaryLocatorId','locatorId','printed_page','source_evidence','act','sourceReference','reference','date','sourceAssertionId','sourceVersionId','sourceRecordId','sourceExternalId','sourceFilename'];
function assertUnique(xs,k){const m=new Map();for(const x of xs){if(m.has(x[k]))throw Error('Duplicate '+k+' '+x[k]);m.set(x[k],x)}return m}
function makeGraph(scope,rows,extra={}) {
 const entities=new Map(),versions=new Map(),relations=new Map(),sources=new Map(),geometryUses=new Map(),unresolved=[],assertions=[],nativeEvidence=[];
 function addEntity(e,origin){if(!entities.has(e.id))entities.set(e.id,clone(e));else if(JSON.stringify(entities.get(e.id))!==JSON.stringify(e))assertions.push({kind:'ENTITY_VARIANT',id:e.id,origin,payload:clone(e)});}
 function addVersion(v,origin){if(!versions.has(v.id))versions.set(v.id,clone(v));else if(JSON.stringify(versions.get(v.id))!==JSON.stringify(v))assertions.push({kind:'VERSION_VARIANT',id:v.id,origin,payload:clone(v)});}
 function addSource(f,token,title,type='DOCUMENTARY_REFERENCE',rights=[]){
  token=String(token);const sid=sourceKey(f,token);if(!sources.has(sid))sources.set(sid,{id:sid,native:native(f,token),type,title,sourceEpoch:null,rights:clone(rights),visibility:'PUBLIC'});
  else for(const q of rights)if(!sources.get(sid).rights.some(x=>JSON.stringify(x)===JSON.stringify(q)))sources.get(sid).rights.push(clone(q));
  return sid;
 }
 function addUnresolved(kind,origin,target,reason){unresolved.push({kind,origin,target,reason});}
 function addRelation(rel,origin,nativeRelation=null){
  if(relations.has(rel.id)){assertions.push({kind:'RELATION_VARIANT',id:rel.id,origin,payload:clone(rel)});return;}
  relations.set(rel.id,clone(rel));
  if(nativeRelation)nativeEvidence.push({kind:'RELATION',id:rel.id,payload:clone(nativeRelation)});
 }
 for(const row of rows){
  const f=row.version.native.family,n=row.version.native.nativeId,raw=row.nativeRecord,origin=row.version.id;
  addEntity(row.entity,origin);
  for(const e of row.entityAssertions)addEntity(e,origin);
  const v=clone(row.version),ls=[];
  const rights=v.qualification.filter(q=>q.axis==='rights');
  const primary=addSource(f,raw.source??row.nativeLocator?.source??raw.sourceFilename??raw.act??('native:'+n),String(raw.source??row.nativeLocator?.source??raw.sourceFilename??raw.act??('Native record '+n)),'DOCUMENTARY_REFERENCE',rights);
  for(const [field,value] of scalarFields(raw,refFields))ls.push({sourceId:primary,nativeLocator:field+': '+value,visibility:'PUBLIC'});
  for(const l of row.locators)ls.push({...clone(l),sourceId:primary});
  if(row.nativeLocator){
   const loc=row.nativeLocator, sid=addSource(f,loc.id??('locator:'+n),String(loc.source??loc.stage??loc.file??loc.id??n),'NATIVE_LOCATOR',rights);
   for(const [field,value] of scalarFields(loc,['literal','locator','file','stage','source','sourceReference','locatorQuality','sourceRepublication']))ls.push({sourceId:sid,nativeLocator:field+': '+value,visibility:'PUBLIC'});
   nativeEvidence.push({kind:'LOCATOR',id:sid,payload:clone(loc)});
  }
  for(const ref of arr(raw.references))if(string(ref))ls.push({sourceId:primary,nativeLocator:'reference: '+ref,visibility:'PUBLIC'});
  for(const [i,src] of arr(raw.sources).entries()){
   if(!src||typeof src!=='object')continue;
   const sid=addSource(f,String(src.url??src.source??src.id??n+':source:'+i),String(src.title??src.url??src.source??src.edition??'Source '+(i+1)));
   for(const [field,value] of scalarFields(src,['url','source','edition','referenceYear','printedPage','printed_page','page','row','locator']))ls.push({sourceId:sid,nativeLocator:field+': '+value,visibility:'PUBLIC'});
   nativeEvidence.push({kind:'SOURCE',id:sid,payload:clone(src)});
  }
  v.sourceLocators=ls.length?ls:[{sourceId:primary,nativeLocator:'native record: '+n,visibility:'PUBLIC'}];
  for(const k of gradeFields)if(string(raw[k])&&!v.qualification.some(q=>q.nativeGrade===raw[k]))v.qualification.push({axis:k,grade:rawGrade(raw[k]),nativeGrade:raw[k],decisionState:'INHERITED',evidence:[],reason:'Native field '+k});
  if(raw.temporal?.operationalInterval&&!v.qualification.some(q=>q.axis==='continuousInterval'))v.qualification.push({axis:'continuousInterval',grade:rawGrade(raw.temporal.operationalInterval),nativeGrade:raw.temporal.operationalInterval,decisionState:'INHERITED',evidence:[],reason:'Native temporal.operationalInterval'});
  if(raw.boundaryCertified===false)v.qualification.push({axis:'boundaryPrecision',grade:'HOLD',nativeGrade:'BOUNDARY_CERTIFIED_FALSE',decisionState:'INHERITED',evidence:[],reason:'Native boundaryCertified=false'});
  for(const a of row.versionAssertions){const b=clone(a);b.sourceLocators=v.sourceLocators;addVersion(b,origin);}
  addVersion(v,origin);
  for(const [i,r] of row.relationships.entries()){
   const rr=clone(r);rr.sourceLocators=v.sourceLocators;
   const nativeRelation=row.nativeRelationships[i]??null;
   addRelation(rr,origin,nativeRelation);
   if(!rr.toVersionId&&nativeRelation?.object)addUnresolved('NATIVE_ENDPOINT',rr.id,nativeRelation.object,'Native target is an entity/anchor or outside exact perspective');
  }
  if(row.geometryUse){const g=clone(row.geometryUse);
   const gf=f==='L2'||f==='L5'?'ROHGIS':f;
   const geomSource=addSource(gf,'geometry-asset:'+g.assetId,'Geometry source asset '+g.assetId,'GEOMETRY_SOURCE',rights);
   g.sourceId=geomSource;const src=sources.get(geomSource);src.sourceEpoch=g.sourceEpoch;geometryUses.set(g.id,g);
  }
  nativeEvidence.push({kind:'ROW',id:origin,payload:clone(raw)});
 }
 // Exact target identifiers only. A documentary relation is not upgraded to direct parent.
 for(const r of relations.values()){
  if(!versions.has(r.fromVersionId))throw Error('Missing relation subject '+r.id);
  if(r.toVersionId&&!versions.has(r.toVersionId)){addUnresolved('OUT_OF_SCOPE_ENDPOINT',r.id,r.toVersionId,'Not materialized in this perspective');r.toVersionId=null;if(r.treeRole==='QUALIFIED_DIRECT_PARENT')r.treeRole='UNRESOLVED';}
 }
 // Resolve source-reported parent only when exactly one version endpoint is present.
 const byEntity=new Map();for(const v of versions.values()){const a=byEntity.get(v.entityId)??[];a.push(v.id);byEntity.set(v.entityId,a);}
 const rawById=new Map(rows.map(x=>[x.version.id,x.nativeRecord]));
 for(const r of relations.values())if(r.type==='SOURCE_PARENT_ASSERTION'){
  const raw=rawById.get(r.fromVersionId),target=raw?.parentId;
  const family=r.native.family, exact=key(family,target);
  const matches=versions.has(exact)?[exact]:byEntity.get(exact)??[];
  if(matches.length===1)r.toVersionId=matches[0];
  else addUnresolved('SOURCE_PARENT_ENDPOINT',r.id,target,'No unique same-scope source endpoint; no administrative parent inferred');
 }
 const directByChild=new Map();
 for(const r of relations.values())if(r.treeRole==='QUALIFIED_DIRECT_PARENT'){
  const a=directByChild.get(r.fromVersionId)??[];a.push(r);directByChild.set(r.fromVersionId,a);
 }
 for(const rs of directByChild.values())if(rs.length!==1)for(const r of rs){r.treeRole='UNRESOLVED';addUnresolved('MULTIPLE_DIRECT_PARENT',r.id,r.toVersionId,'No automatic choice');}
 const edges=new Map([...relations.values()].filter(r=>r.treeRole==='QUALIFIED_DIRECT_PARENT').map(r=>[r.fromVersionId,r]));
 for(const start of edges.keys()){const seen=new Set();let x=start;while(edges.has(x)){if(seen.has(x)){for(const y of seen){const r=edges.get(y);if(r){r.treeRole='UNRESOLVED';addUnresolved('PARENT_CYCLE',r.id,r.toVersionId,'Cycle or path to cycle; do not materialize');}}break;}seen.add(x);x=edges.get(x).toVersionId;}}
 for(const v of versions.values())if(!entities.has(v.entityId)){
  addUnresolved('ENTITY_REFERENCE',v.id,v.entityId,'No exact materialized native identity');
  const f=v.native.family;const n='unresolved-version:'+v.native.nativeId;const eid=key(f,n);
  entities.set(eid,{id:eid,native:native(f,n),kind:'UNRESOLVED_PRESENTATION_ANCHOR',names:{ro:n,en:n},qualification:[qUnknown('identity','Not an asserted historical entity')]});v.entityId=eid;
 }
 return freeze({scopeId:scope,entities:[...entities.values()],versions:[...versions.values()],relationships:[...relations.values()],sources:[...sources.values()],geometryUses:[...geometryUses.values()],unresolved,assertions,nativeEvidence,...extra});
}
function searchRow(scope,r,kind='VERSION'){
 const raw=r.nativeRecord??{}, fields=[['name',r.version.name],['nativeId',r.version.native.nativeId],['entityId',r.entity.native.nativeId],...Object.entries(r.display??{}).map(([k,v])=>['name_'+k,v]),...scalarFields(raw,['name','nameRo','nameEn','act','category','date','parent','county','kind','type','before','after','source','locator']),...r.locators.map(l=>['locator',l.nativeLocator]),...r.entityAssertions.flatMap(x=>[['assertedEntityId',x.native.nativeId],...arr(x.aliases).map(a=>['alias',a])]),...r.versionAssertions.map(x=>['assertedVersionId',x.native.nativeId])];
 return {scopeId:scope,perspectiveId:scope,versionId:r.version.id,entityId:r.entity.id,nativeId:r.version.native.nativeId,name:r.version.name,kind,fields};
}
function metadataRow(p){return {scopeId:p.id,perspectiveId:p.id,versionId:null,entityId:null,nativeId:p.nativeId,name:p.labels.ro,kind:'PERSPECTIVE_METADATA',fields:[['nativeId',p.nativeId],['label_ro',p.labels.ro],['label_en',p.labels.en],['date',p.reference.date],['year',p.reference.year],['kind',p.kind]]}}
function hit(row,term){let a=null;for(const field of row.fields){const value=norm(field[1]);if(value===term){a=field;break}if(!a&&value.includes(term))a=field;}return a?{scopeId:row.scopeId,perspectiveId:row.perspectiveId,versionId:row.versionId,entityId:row.entityId,nativeId:row.nativeId,name:row.name,kind:row.kind,matchedField:a[0],...(row.sourceFamily?{sourceFamily:row.sourceFamily}:{})}:null}
export function createUnifiedHistoricalModel(options={}){
 let inventory=options.institutionalInventory?imm(options.institutionalInventory):null,inventoryPending=null;
 const ensureInventory=()=>inventory?Promise.resolve(inventory):!options.loadInstitutionalInventory?Promise.resolve(null):(inventoryPending??=Promise.resolve().then(options.loadInstitutionalInventory).then(x=>{inventory=x?imm(x):null;return inventory}).finally(()=>{inventoryPending=null}));
 const base=createHistoricalModel({...options,loadInstitutionalInventory:options.loadInstitutionalInventory?ensureInventory:null}),graphs=new Map(),graphPending=new Map(),indices=new Map(),indexPending=new Map(),featureHandles=new WeakMap();
 // Bounded immutable page/card caches. Scope and cursor are included in every key.
 const pages=new Map(),cards=new Map(),cardIndices=new WeakMap();
 function cached(cache,key){if(!cache.has(key))return undefined;const value=cache.get(key);cache.delete(key);cache.set(key,value);return value}
 function retain(cache,key,value,limit){cache.set(key,value);while(cache.size>limit)cache.delete(cache.keys().next().value);return value}
 function group(xs,key){const m=new Map();for(const x of xs){const k=key(x),a=m.get(k)??[];a.push(x);m.set(k,a)}return m}
 function cardIndex(g){let i=cardIndices.get(g);if(!i){i={versions:new Map(g.versions.map(x=>[x.id,x])),entities:new Map(g.entities.map(x=>[x.id,x])),relations:group(g.relationships,x=>x.fromVersionId),geometries:group(g.geometryUses,x=>x.versionId),sources:new Map(g.sources.map(x=>[x.id,x])),sourceOrder:new Map(g.sources.map((x,i)=>[x.id,i])),unresolved:group(g.unresolved,x=>x.origin),unresolvedOrder:new Map(g.unresolved.map((x,i)=>[x,i]))};cardIndices.set(g,i)}return i}

 const ordered=listPerspectives(),sourceScopes=new Map([['OHM_SOURCE_OBSERVATIONS','OHM'],['ROHGIS_SOURCE_OBSERVATIONS','ROHGIS']]),order=[...ordered.map(p=>p.id),...sourceScopes.keys()];
 const legacy=arr(options.legacyAdmissions?.bridges).map(b=>{
  if(b.kind!=='territorial_overlap'||b.evidenceStatus!=='qualified'||b.institutionalContinuityCertified!==false||b.administrativeSuccessionCertified!==false||b.legalBoundaryCertified!==false)throw Error('Unexpected legacy bridge admission');
  return {id:b.id,kind:'DOCUMENTARY_SOURCE_OVERLAP',historicalVersionId:b.historicalVersionId,actualId:b.actualId,activeActualBridge:false,geometryAvailable:false,nativeRecord:clone(b)};
 });
 if(options.legacyAdmissions&&legacy.length!==5)throw Error('Unexpected legacy overlap count');
 const legacyDoc=imm(legacy);
 async function getGraph(k){const p=resolvePerspective(k);if(!p)throw Error('Unknown exact perspective');if(graphs.has(p.id))return graphs.get(p.id);if(!graphPending.has(p.id))graphPending.set(p.id,base.loadPerspective(p.id).then(s=>{const g=makeGraph(p.id,[...s.rows,...s.normative],{context:s.context,observations:s.observations,nativeTrees:s.nativeTrees});graphs.set(p.id,g);return g}).finally(()=>graphPending.delete(p.id)));return graphPending.get(p.id)}
 async function getNormalizedCard(k,versionId){
  const p=resolvePerspective(k);if(!p)throw Error('Unknown exact perspective');const key=JSON.stringify([p.id,versionId]),old=cached(cards,key);if(old!==undefined)return old;
  const g=await getGraph(p.id),i=cardIndex(g),v=i.versions.get(versionId);if(!v)return null;
  const e=i.entities.get(v.entityId),relationships=i.relations.get(v.id)??[],geometryUses=i.geometries.get(v.id)??[];
  const refs=new Set([...v.sourceLocators,...relationships.flatMap(x=>x.sourceLocators)].map(x=>x.sourceId));for(const u of geometryUses)refs.add(u.sourceId);
  const sources=[...refs].filter(id=>i.sources.has(id)).sort((a,b)=>i.sourceOrder.get(a)-i.sourceOrder.get(b)).map(id=>i.sources.get(id));
  const unresolved=[...new Set([v.id,...relationships.map(r=>r.id)].flatMap(id=>i.unresolved.get(id)??[]))].sort((a,b)=>i.unresolvedOrder.get(a)-i.unresolvedOrder.get(b));
  return retain(cards,key,freeze({entity:e,version:v,relationships:[...relationships],geometryUses:[...geometryUses],sources,unresolved,coverage:getPerspective(p.id).coverage}),128);
 }
 function getSourceGraph(f,n){const x=base.loadSourceObservation(f,n);return x?makeGraph(x.scopeId,[x.row]):null}
 function getInstitutionalEvidence(){const i=inventory;return i?imm({reviewGroups:i.reviewGroups,versions:i.versions,documentaryNodes:i.documentaryNodes,normativeSnapshot:i.normativeSnapshot,relations:i.relations,boundaryHolds:i.boundaryHolds}):null}
 async function index(k){if(indices.has(k))return indices.get(k);if(indexPending.has(k))return indexPending.get(k);
  const task=(async()=>{
   if(sourceScopes.has(k)){
    const f=sourceScopes.get(k),rows=base.listSourceVersions(f).map(r=>{
     const n=r.id??r.versionId,x=base.loadSourceObservation(f,n),sr=searchRow(x.scopeId,x.row,'SOURCE_OBSERVATION');
     return {...sr,perspectiveId:null,sourceFamily:f};
    });const out=freeze(rows);indices.set(k,out);return out;
   }
   const s=await base.loadPerspective(k),p=resolvePerspective(k);
   const rows=[metadataRow(p),...s.rows.map(r=>searchRow(k,r)),...s.normative.map(r=>searchRow(k,r,'NORMATIVE_ATTESTATION'))];
   for(const [i,r] of [...s.context,...s.observations].entries())rows.push({scopeId:k,perspectiveId:k,versionId:null,entityId:null,nativeId:String(r.id??i),name:String(r.name??r.act??r.edition??i),kind:'CONTEXT_OR_OBSERVATION',fields:scalarFields(r,['id','name','act','date','category','edition','source','locator'])});
   const out=freeze(rows);indices.set(k,out);return out;
  })().finally(()=>indexPending.delete(k));indexPending.set(k,task);return task;
 }
 async function search({scope,query,cursor=null,limit=40,signal}){
  if(!string(query)||!norm(query))throw Error('Non-empty search term required');
  if(!Number.isInteger(limit)||limit<1||limit>200)throw Error('Invalid page limit');
  const term=norm(query),single=resolvePerspective(scope),ids=scope==='ALL_PUBLIC_PERSPECTIVES'?order:single?[single.id]:sourceScopes.has(scope)?[scope]:null;
  if(!ids)throw Error('Invalid search scope');
  const scopeId=single?.id??scope;let pi=0,ri=0;
  if(cursor){if(cursor.scope!==scopeId||cursor.term!==term||!Number.isInteger(cursor.pi)||!Number.isInteger(cursor.ri)||cursor.pi<0||cursor.pi>=ids.length||cursor.ri<0)throw Error('Invalid search cursor');pi=cursor.pi;ri=cursor.ri;}
  signal?.throwIfAborted();const cacheKey=JSON.stringify([scopeId,query,pi,ri,limit]),old=cached(pages,cacheKey);if(old!==undefined)return old;
  const result=[];let next=null;
  outer:for(;pi<ids.length;pi++,ri=0){signal?.throwIfAborted();const rs=await index(ids[pi]);signal?.throwIfAborted();
   const buckets=[[],[],[]];for(const r of rs){const h=hit(r,term);if(h)buckets[norm(r.nativeId)===term||norm(r.versionId)===term||norm(r.entityId)===term?0:norm(r.name)===term?1:2].push({h});}const matches=buckets.flat();
   if(ri>matches.length)throw Error('Invalid cursor position');
   for(;ri<matches.length;ri++){const h=matches[ri].h;if(result.length===limit){next={scope:scopeId,term,pi,ri};break outer;}result.push(h);}
  }
  signal?.throwIfAborted();return retain(pages,cacheKey,imm({scope:scopeId,query,results:result,nextCursor:next,complete:next===null}),24);
 }
 async function searchRanked({query,family='all',limit=60,signal}){
  if(!norm(query)||!Number.isInteger(limit)||limit<1||limit>200)throw Error('Invalid ranked search');
  const matches=[];let total=0;
  // Scope is part of the key. Never collapse equal names or reuse another perspective's version.
  for(const p of ordered){
   if(family!=='all'&&p.family!==family&&!(family==='L6'&&p.id==='L5:1950-sep08'))continue;
   signal?.throwIfAborted();const rows=await index(p.id);signal?.throwIfAborted();
   for(const r of rows){
    const rowFamily=p.id==='L5:1950-sep08'&&r.versionId?.startsWith('L6:')?'L6':p.family;
    if(family!=='all'&&rowFamily!==family)continue;
    const fields={ids:[r.nativeId,r.versionId,r.entityId,...(r.kind==='PERSPECTIVE_METADATA'?[r.scopeId]:[]),...r.fields.filter(([k])=>/Id$/.test(k)).map(x=>x[1])],names:[r.name,...r.fields.filter(([k])=>/^name|^label_/.test(k)).map(x=>x[1])],aliases:r.fields.filter(([k])=>k==='alias').map(x=>x[1]),terms:r.fields.map(x=>x[1]).concat([p.id,p.family])};
    const rank=rankSearchFields(fields,query);if(rank===null)continue;total++;
    const ro=String(r.fields.find(([k])=>k==='name_ro'||k==='label_ro')?.[1]??r.name??r.nativeId),en=String(r.fields.find(([k])=>k==='name_en'||k==='nameEn'||k==='label_en')?.[1]??ro);
    const h=hit(r,norm(query))??{scopeId:r.scopeId,perspectiveId:r.perspectiveId,versionId:r.versionId,entityId:r.entityId,nativeId:r.nativeId,name:r.name,kind:r.kind,matchedField:'ranked'};
    matches.push({hit:h,family:rowFamily,names:{ro,en},rankFields:fields,rank});
   }
   // Yield between slices, allowing cancellation and rendering rather than monopolizing the UI.
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  signal?.throwIfAborted();
  matches.sort((a,b)=>a.rank-b.rank||a.names.ro.localeCompare(b.names.ro,'ro')||a.hit.scopeId.localeCompare(b.hit.scopeId)||a.hit.nativeId.localeCompare(b.hit.nativeId));
  return {total,rows:matches.slice(0,limit)};
 }
 function searchSourceObservations(f,query){const term=norm(query);if(!term||!['OHM','ROHGIS'].includes(f))return freeze([]);return imm(base.listSourceVersions(f).filter(r=>[r.id,r.versionId,r.entityId,r.nameRo,r.displayName?.ro,r.displayName?.en,r.sourceGroup].some(x=>norm(x).includes(term))).map(r=>({family:f,nativeId:r.id??r.versionId,name:r.nameRo??r.displayName?.ro,kind:'SOURCE_OBSERVATION'})))}
 async function acquireGeometry(k,row,baseUrl='/'){const feature=await base.loadGeometry(k,row,baseUrl);const token=Object.freeze({scopeId:k,versionId:row.version.id});featureHandles.set(token,{k,row,feature});return Object.freeze({token,feature})}
 function mapAction(k,row,action,token=null,context=null){
  if(base.getMapDecision(k,row,'render')!=='DELEGATE_EXISTING_GATE')return 'DENY';
  if(action==='render')return 'DELEGATE_EXISTING_GATE';
  const h=featureHandles.get(token);if(!h||h.k!==k||h.row!==row||context?.activeScope!==k)return 'DENY';
  if(action==='zoom')return context.selectedVersionId===row.version.id?'DELEGATE_EXISTING_GATE':'DENY';
  if(action==='hitTest')return context.visibleRows?.includes(row)?'DELEGATE_EXISTING_GATE':'DENY';
  // Native historical selected metadata is not permission for a new highlight layer.
  return 'DENY'; // ACTUAL export is not historical export; no direct download authorization
 }
 function hitTest(k,geometryId,visible){
  if(!Array.isArray(visible)||!string(geometryId))return freeze([]);
  return Object.freeze(visible.filter(x=>x?.row?.geometryUse?.assetId===geometryId&&mapAction(k,x.row,'hitTest',x.token,{activeScope:k,visibleRows:visible.map(y=>y.row)})==='DELEGATE_EXISTING_GATE').map(x=>x.row));
 }
 return Object.freeze({...base,getGraph,getNormalizedCard,getSourceGraph,getInstitutionalEvidence,listLegacyOverlaps:()=>legacyDoc,search,searchRanked,searchSourceObservations,acquireGeometry,mapAction,hitTest,searchIndexState:()=>Object.freeze({loaded:indices.size,pending:indexPending.size})});
}
