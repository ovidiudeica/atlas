import registry from './unifiedHistoricalRegistry.mjs';
import {documentary1897AtTime,isDocumentary1897Time} from './documentary1897.mjs';
import * as temporal from './atlasTemporal.mjs';
import * as ohm from './historicalGeodata.mjs';
import * as ro from './historicalRohgis1930.mjs';
import * as old from './historicalOhmTree.mjs';
import {projectInstitutionalContexts} from './historicalInstitutionalContexts.mjs';
import * as a22 from './historical1922.mjs';
import * as a26 from './historical1926.mjs';
import * as a38 from './historical1938.mjs';
import * as a5 from './historicalL5.mjs';
import * as a6 from './historicalL6.mjs';
import * as a7 from './historicalL7.mjs';
import * as a8 from './historicalL8.mjs';
import {historicalGeometryAvailability} from './historicalGeometryAdmission.mjs';
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const copy=o=>freeze(structuredClone(o));
const mods={L5:a5,L6:a6,L7:a7,L8:a8};
const views=new Map(registry.views.map(v=>[v.id,freeze(v)])),aliases=new Map(registry.aliases.map(v=>[v.alias,v.target]));
const native=(family,nativeId)=>({family,nativeId});
const id=(family,n)=>family+':'+n;
const required=(x,msg)=>{if(!x)throw Error(msg);return x};
const fields=['l5PerspectiveId','l6PerspectiveId','l7PerspectiveId','l8PerspectiveId','doc1897PerspectiveId'];
const temporalRef=v=>({type:v.reference.kind,date:v.reference.date,year:v.reference.year,sourceWindow:v.reference.editorialRange?{editorialRange:v.reference.editorialRange}:null,legalInterval:null});
const names=(v)=>typeof v==='string'?{ro:v,en:v}:v&&typeof v==='object'&&!Array.isArray(v)?{...v}:{};
function grade(v){return /^(PASS)(?:_|$)/.test(v)?'PASS':/^(HOLD)(?:_|$)/.test(v)?'HOLD':/^(CONDITIONAL)(?:_|$)/.test(v)?'CONDITIONAL':'UNKNOWN'}
const axes={identity:'identity',existence:'institutionalExistence',affiliation:'membership',membership:'membership',documentary:'documentary',implementation:'institutionalImplementation',interval:'continuousInterval',geometry:'geometry',geometryVerdict:'geometry',rights:'rights',documentaryRights:'rights',dateGrade:'normativeDate',sourceQualification:'sourceQualification',status:'sourceStatus',grade:'observedMembership',temporalStatus:'sourceTemporalStatus',parentageEvidenceStatus:'membership'};
function qual(r){return Object.entries(axes).filter(([k])=>typeof r[k]==='string').map(([k,axis])=>({axis,grade:grade(r[k]),nativeGrade:r[k],decisionState:'INHERITED',evidence:[],reason:'native field '+k}))}
function loc(f,r){const a=[];for(const k of ['documentaryLocatorId','locatorId','locator','source','printed_page'])if(['string','number'].includes(typeof r[k])&&String(r[k]))a.push({sourceId:id(f,'native-source'),nativeLocator:String(r[k]),visibility:'PUBLIC'});return a}
export const listPerspectives=()=>copy(registry.views);
export const resolvePerspective=k=>views.get(aliases.get(k)??k)??null;
export function nativeQuery(k){const v=required(resolvePerspective(k),'Unknown exact perspective');if(v.family==='DOC1897')return Object.freeze({...temporal.temporalQuery('year',1897),doc1897PerspectiveId:v.nativeId});return mods[v.family]?mods[v.family][v.family.toLowerCase()+'Time'](v.nativeId):temporal.temporalQuery(v.route.mode,v.route.year,v.route.date)}
export function resolveQuery(q){if(!q||typeof q!=='object')return null;const keys=fields.filter(k=>Object.hasOwn(q,k));if(keys.length!==1||(Object.hasOwn(q,'l8Axis')&&!Object.hasOwn(q,'l8PerspectiveId')))return null;if(keys[0]==='doc1897PerspectiveId')return isDocumentary1897Time(q)?resolvePerspective('DOC1897:regatul-romaniei'):null;const f=keys[0].slice(0,2).toUpperCase();const p=mods[f][f.toLowerCase()+'Perspective'](q);return p?resolvePerspective(id(f,p.id)):null}
export function getPerspective(k){const v=resolvePerspective(k);return v?copy({id:v.id,native:native(v.family,v.nativeId),type:v.kind,reference:temporalRef(v),coverage:v.coverage,label:v.labels,route:v.route}):null}
const familyOf=(v)=>v.family;

function envelope(f,v,r,n,entityNative=null){const display=names(r.displayName??r.name??r.nameRo??r.title??n);if(!Object.keys(display).length)Object.assign(display,{ro:String(n),en:String(n)});
 const ref=temporalRef(v),q=qual(r),locators=loc(f,r);const version={id:id(f,n),native:native(f,n),entityId:id(f,entityNative??'unresolved:'+n),perspectiveId:v.id,reference:ref,qualification:q,sourceLocators:locators,name:display.ro??display.en??String(n),geometryUseIds:[]};
 const entity={id:version.entityId,native:native(f,entityNative??'unresolved:'+n),kind:r.kind??r.type??r.sourceType??'UNCLASSIFIED',names:display,qualification:q.filter(x=>['identity','institutionalExistence'].includes(x.axis))};
 return {version,entity,display,qualification:q,locators}}
function nativeId(r){return required(r.id??r.versionId,'Missing native ID')}
function nativeEntity(r){return typeof r.entityId==='string'?r.entityId:null}
function relEnvelope(f,v,r){
 const nativeTarget=r.object??r.toVersionId??null,m=mods[f],target=m&&nativeTarget?m[f.toLowerCase()+'Record']?.(nativeTarget):null;
 const sameTarget=target?.perspectiveId===r.perspectiveId;
 const direct=r.territorialParent===true&&r.activeAdministrativeRelation===true&&r.presentationGrouping!==true&&r.projectOnly!==true&&sameTarget;
 const status=String(r.status??'UNKNOWN'),qualified=direct&&!/HOLD|CONDITIONAL|CANDIDATE|PROJECT/i.test(status);
 const role=qualified?'QUALIFIED_DIRECT_PARENT':r.presentationGrouping?'CONTEXT_ONLY':/TRANSFER/.test(r.kind??'')?'TRANSFER':/CANDIDATE|HOLD/i.test(status)?'UNRESOLVED':'DOCUMENTARY_ASSERTION';
 const q=qual(r);if(qualified)q.push({axis:'membership',grade:'PASS',nativeGrade:status,decisionState:'INHERITED',evidence:[],reason:'Native explicit direct relation, exact target scope; does not certify legal interval'});
 return {id:id(f,nativeId(r)),native:native(f,nativeId(r)),fromVersionId:id(f,r.subject??r.fromVersionId??'unresolved'),toVersionId:sameTarget?id(f,nativeTarget):null,type:r.kind??r.type??'NATIVE_ASSERTION',perspectiveId:v.id,reference:temporalRef(v),qualification:q,treeRole:role,sourceLocators:loc(f,r)}
}
function nativeRows(f,v,q){if(f==='L5')return a5.l5AtTime(q);if(f==='L6')return a6.l6AtTime(q);if(f==='L7')return a7.l7AtTime(q);if(f==='L8')return a8.l8AtTime(q);return []}
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function createHistoricalModel({ohmIndex,rohgisCatalog,ohmParentage=null,documentaryParents=null,institutionalInventory=null,loadInstitutionalInventory=null}={}){
 const oi=ohmIndex?copy(ohmIndex):null,rc=rohgisCatalog?copy(rohgisCatalog):null;
 if(oi)required(ohm.validateGeodataHistoricalIndex(oi).ok,'Invalid OHM index');if(rc)required(ro.validateRohgis1930Catalog(rc).ok,'Invalid RoHGIS catalog');let inventory=institutionalInventory?copy(institutionalInventory):null,inventoryPending=null;
 const ensureInventory=()=>inventory?Promise.resolve(inventory):!loadInstitutionalInventory?Promise.resolve(null):(inventoryPending??=Promise.resolve().then(loadInstitutionalInventory).then(x=>{inventory=x?copy(x):null;return inventory}).finally(()=>{inventoryPending=null}));
 const slices=new Map(),pending=new Map(),handles=new WeakMap(),sourceHandles=new Map(),observationScope=new Map();
 const exactScope=k=>resolvePerspective(k)??observationScope.get(k)??null;
 function record(f,v,r,n=nativeId(r),entity=nativeEntity(r),geometry=null){const e=envelope(f,v,r,n,entity);
  const relations=['L5','L6','L7'].includes(f)?mods[f][f.toLowerCase()+'Relations'](n):[];
  const locatorKey=r.documentaryLocatorId??r.locatorId;const locator=locatorKey&&mods[f]?.[f.toLowerCase()+'Locator']?mods[f][f.toLowerCase()+'Locator'](locatorKey):null;
  const nativeEntityRecord=['L5','L6'].includes(f)&&entity?mods[f][f.toLowerCase()+'Catalog'].entities.find(x=>x.id===entity)??null:null;
  if(nativeEntityRecord){e.entity.qualification=qual(nativeEntityRecord);e.entity.kind=nativeEntityRecord.kind;e.entity.names=names(nativeEntityRecord.displayName??nativeEntityRecord.name)}
  if(f==='OHM'){e.version.reference={type:'SOURCE_WINDOW',date:null,year:null,sourceWindow:r.sourcePeriod,legalInterval:null};}
  if(f==='ROHGIS'){e.version.reference={type:'SOURCE_WINDOW',date:null,year:1930,sourceWindow:{start:r.start,end:r.end,collectionPeriod:r.sourceCollectionPeriod},legalInterval:null};}
  const sourceRefs=[...e.locators,...(locator?[{sourceId:id(f,'locator:'+locatorKey),nativeLocator:String(locator.literal??locator.locator??locator.id),visibility:'PUBLIC'}]:[])];
  e.version.sourceLocators=sourceRefs;e.locators=sourceRefs;
  const sources=[...new Set(sourceRefs.map(l=>l.sourceId))].map(sourceId=>({id:sourceId,native:native(f,sourceId.slice(f.length+1)),type:'DOCUMENTARY_REFERENCE',title:sourceId,sourceEpoch:null,rights:e.qualification.filter(x=>x.axis==='rights'),visibility:'PUBLIC'}));
  const entityAssertions=(r.entities??[]).filter(x=>x&&typeof x==='object'&&typeof x.id==='string').map(x=>({id:id(f,x.id),native:native(f,x.id),kind:x.level??'UNCLASSIFIED',names:{ro:x.names?.[0]??x.id,en:x.names?.[0]??x.id},aliases:x.names??[],qualification:qual(x)}));
  const versionAssertions=(r.versions??[]).filter(x=>x&&typeof x==='object'&&typeof x.id==='string').map(x=>({id:id(f,x.id),native:native(f,x.id),entityId:id(f,(x.entities??[]).length===1?x.entities[0]:'unresolved:'+x.id),perspectiveId:v.id,reference:{type:x.date?'DAY':'UNDATED',date:x.date??null,year:x.date?Number(x.date.slice(0,4)):null,sourceWindow:null,legalInterval:null},qualification:qual(x),sourceLocators:sourceRefs,geometryUseIds:[]}));
  if(f==='L8'&&!entity){e.entity.kind='DOCUMENTARY_RECORD_NOT_INSTITUTIONAL_IDENTITY';}
  if(f==='DOC1897'){e.entity.kind='UNRESOLVED_PRESENTATION_ANCHOR';e.entity.qualification=e.qualification.filter(x=>x.axis==='identity');}

  const g=geometry?{id:id(f,n)+':geometry-use',native:native(f,n),versionId:e.version.id,perspectiveId:v.id,sourceId:id(f,'native-source'),sourceEpoch:geometry.epoch,useKind:geometry.kind,qualification:e.qualification,runtimeDecision:'DELEGATE_EXISTING_GATE',assetId:geometry.assetId,warning:geometry.warning??null}:null;
  if(g)e.version.geometryUseIds.push(g.id);
  const rels=relations.map(x=>relEnvelope(f,v,x));
  if(f==='DOC1897'&&r.kind==='county')rels.push({id:id(f,'membership:'+n),native:native(f,'membership:'+n),fromVersionId:e.version.id,toVersionId:id(f,'RO:1897'),type:'ADMINISTRATIVE_MEMBERSHIP',perspectiveId:v.id,reference:e.version.reference,qualification:e.qualification.filter(x=>x.axis==='membership'),treeRole:'DOCUMENTARY_ASSERTION',sourceLocators:sourceRefs});
  if(f==='L8'&&(r.kind==='relation'||r.kind==='observation'))rels.push({id:id(f,n)+':assertion',native:native(f,r.recordId??n),fromVersionId:e.version.id,toVersionId:null,type:r.category??'MEMBERSHIP_ASSERTION',perspectiveId:v.id,reference:e.version.reference,qualification:e.qualification,treeRole:'DOCUMENTARY_ASSERTION',sourceLocators:sourceRefs});
  if(r.parentId&&['ROHGIS','L1'].includes(f))rels.push({id:id(f,n)+':source-parent',native:native(f,n),fromVersionId:e.version.id,toVersionId:null,type:'SOURCE_PARENT_ASSERTION',perspectiveId:v.id,reference:e.version.reference,qualification:e.qualification,treeRole:'DOCUMENTARY_ASSERTION',sourceLocators:sourceRefs});
  const result=copy({...e,relationships:rels,geometryUse:g,sources,entityAssertions,versionAssertions,nativeEntityRecord,nativeRecord:r,nativeRelationships:relations,nativeLocator:locator});
  handles.set(result,{f,v,r,geometry});return result;
 }
 function sourceSlice(v,rows,f){return rows.map(r=>record(f,v,r,nativeId(r),f==='OHM'?old.entityIdFromGroup(r.sourceGroup):nativeEntity(r),r.geometryId?{kind:'SOURCE_DISPLAY',epoch:f==='ROHGIS'?'1930':null,assetId:r.geometryId}:null))}
 async function materialize(v){
  const q=nativeQuery(v.id),f=v.family;let rows=[],context=[],nativeTrees=[],observations=[],normative=[];
  if(f==='L7')await a7.loadL7Perspective(v.nativeId);
  if(f==='L8'){
   if(v.route.axis!=='source'&&v.nativeId!=='L8-M-ILFOV')await a8.loadL8Data();
   if(v.nativeId==='L8-M-ILFOV')context=a8.l8Context;
   if(v.kind==='OBSERVED_REFERENCE')observations=a8.l8Rpl(q);
  }
  if(mods[f]){
   rows=nativeRows(f,v,q).map(r=>record(f,v,r,nativeId(r),nativeEntity(r),f==='L5'&&r.geometryUse?{kind:'APPROXIMATION',epoch:r.geometryUse.sourceEpoch,assetId:r.geometryUse.assetId,warning:r.geometryUse.warning}:null));
   if(['L5','L6','L7'].includes(f))nativeTrees.push({family:f,tree:mods[f][f.toLowerCase()+'Tree'](v.nativeId)});
   if(v.id==='L5:1950-sep08'){rows.push(...a6.l6AtTime(q).map(r=>record('L6',v,r)));nativeTrees.push({family:'L6',tree:a6.l6Tree('p1950'),suppressedRegionRows:true});}
  }else if(f==='DOC1897')rows=documentary1897AtTime(q).map(r=>record(f,v,r));
  else if(f==='L3')rows=a22.documentary1922AtTime(q).map(r=>record(f,v,r));
  else if(f==='L4')rows=a38.documentary1938AtTime(q).map(r=>record(f,v,r));
  else if(f==='L2'&&rc)rows=a26.approximate1926Entries(rc).map(r=>record(f,v,r.entry,r.entry.id,r.version.entityId,{kind:'APPROXIMATION',epoch:'1930',assetId:r.entry.geometryId,warning:'1930 source geometry; approximate 1926',nativeApprox:r}));
  else if(f==='ROHGIS'&&rc){rows=sourceSlice(v,ro.rohgis1930VersionsAtYear(rc,1930),f);observations=a26.rec30AtTime(q)}
  else if(f==='L1'&&oi){rows=sourceSlice(v,ohm.geodataSourcesAtYear(oi,1851),'OHM');if(ohmParentage&&documentaryParents)nativeTrees.push({family:'OHM',tree:old.buildHistoricalOhmTree(oi,copy(ohmParentage),1851,copy(documentaryParents),q)});
   const loadedInventory=await ensureInventory();if(loadedInventory){const projection=projectInstitutionalContexts(loadedInventory,q);normative=projection.forest.normativeNodes.map(r=>record('L1',v,r,r.id));nativeTrees.push({family:'L1',tree:projection});}
  }
  return Object.freeze({perspective:getPerspective(v.id),rows:Object.freeze(rows),context:copy(context),observations:copy(observations),normative:Object.freeze(normative),nativeTrees:copy(nativeTrees),status:rows.length||context.length||observations.length||normative.length?'READY':'EMPTY_SCOPE'});
 }
 async function loadPerspective(k){const v=required(resolvePerspective(k),'Unknown exact perspective');if(slices.has(v.id))return slices.get(v.id);if(!pending.has(v.id))pending.set(v.id,materialize(v).then(s=>{slices.set(v.id,s);return s}).finally(()=>pending.delete(v.id)));return pending.get(v.id)}
 function getVersion(k,versionId){const s=slices.get(resolvePerspective(k)?.id);return s?.rows.find(x=>x.version.id===versionId)??s?.normative.find(x=>x.version.id===versionId)??null}
 function getEntity(k,entityId){const s=slices.get(resolvePerspective(k)?.id);return s?.rows.find(x=>x.entity.id===entityId)?.entity??s?.normative.find(x=>x.entity.id===entityId)?.entity??null}
 function getRelationships(k,versionId){return getVersion(k,versionId)?.relationships??Object.freeze([])}
 function getCard(k,versionId){const r=getVersion(k,versionId);return r?copy({entity:r.entity,version:r.version,relationships:r.relationships,sourceLocators:r.locators,sources:r.sources,assertedEntities:r.entityAssertions,assertedVersions:r.versionAssertions,geometryUse:r.geometryUse,nativeLocator:r.nativeLocator,coverage:getPerspective(k).coverage}):null}
 function searchLoaded(k,term){const q=normalize(term);const scope=k==='ALL_PUBLIC_PERSPECTIVES'?[...slices.values()]:[slices.get(resolvePerspective(k)?.id)].filter(Boolean);return Object.freeze(scope.flatMap(s=>s.rows.filter(r=>[r.version.name,r.version.native.nativeId,r.entity.native.nativeId,...Object.values(r.display),...r.locators.map(x=>x.nativeLocator)].some(x=>normalize(x).includes(q))).map(r=>({perspectiveId:s.perspective.id,versionId:r.version.id,entityId:r.entity.id,name:r.version.name}))).map(freeze))}
 function listSourceVersions(f){if(f==='OHM')return copy(oi?.entries??[]);if(f==='ROHGIS')return copy(rc?.versions??[]);return Object.freeze([])}
 function loadSourceObservation(f,n){
  const key=id(f,'source-observation:'+n);if(sourceHandles.has(key))return sourceHandles.get(key);
  const r=f==='OHM'?oi?.entries.find(x=>x.id===n):f==='ROHGIS'?rc?.versions.find(x=>x.versionId===n):null;if(!r)return null;
  const v=freeze({id:key,family:f,nativeId:n,reference:{kind:'SOURCE_WINDOW',date:null,year:f==='ROHGIS'?1930:null,editorialRange:null},coverage:'SOURCE_OBSERVATION_ONLY'});
  observationScope.set(key,v);const row=sourceSlice(v,[r],f)[0];const out=Object.freeze({scopeId:key,row});sourceHandles.set(key,out);return out;
 }
 function getTree(k){const s=slices.get(resolvePerspective(k)?.id);return s?.nativeTrees??Object.freeze([])}
 function sourceFilter(q){if(!q||!['all','year','date'].includes(q.mode)||fields.some(k=>Object.hasOwn(q,k))||Object.hasOwn(q,'l8Axis'))return Object.freeze([]);if(q.mode==='date'&&!temporal.dateBounds(q.date))return Object.freeze([]);return copy((oi?.entries??[]).filter(r=>temporal.sourceMatches(r,q)))}
 function listNativeEntities(f){return copy(f==='L5'?a5.l5Catalog.entities:f==='L6'?a6.l6Catalog.entities:[])}
 function getMapDecision(k,row,action){const h=handles.get(row),v=exactScope(k);if(!h||!v||h.v!==v||!h.geometry||action!=='render')return 'DENY';if(h.f==='OHM')return historicalGeometryAvailability('OHM',h.r).status==='available'?'DELEGATE_EXISTING_GATE':'DENY';if(h.f==='ROHGIS')return historicalGeometryAvailability('ROHGIS',ro.toRohgisGeodataEntry(h.r)).status==='available'?'DELEGATE_EXISTING_GATE':'DENY';return rc&&['L2','L5'].includes(h.f)?'DELEGATE_EXISTING_GATE':'DENY'}
 async function loadGeometry(k,row,base='/'){required(getMapDecision(k,row,'render')==='DELEGATE_EXISTING_GATE','Geometry denied');const h=handles.get(row);if(h.f==='L5')return copy(await a5.loadL5Feature(rc,h.r,nativeQuery(k),base));if(h.f==='L2')return copy(await a26.loadApproximate1926Feature(rc,h.geometry.nativeApprox,base));if(h.f==='OHM')return copy(await ohm.loadGeodataSharedAsset(oi,h.r,base));if(h.f==='ROHGIS')return copy(await ro.loadRohgis1930Feature(rc,h.r,base));throw Error('Geometry denied')}
 async function getActualLinks(k,row){const h=handles.get(row);if(!h||h.v!==resolvePerspective(k)||h.f!=='L7')return Object.freeze([]);return copy(a7.l7ActualFor(h.r.id))}
 async function getActualReverse(actualId){await a7.loadL7Reverse();return copy(a7.l7HistoricalFor(actualId))}
 return Object.freeze({loadPerspective,getVersion,getEntity,getRelationships,getCard,searchLoaded,getTree,sourceFilter,listSourceVersions,loadSourceObservation,listNativeEntities,getMapDecision,loadGeometry,getActualLinks,getActualReverse});
}
