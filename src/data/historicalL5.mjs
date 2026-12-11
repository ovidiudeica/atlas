import projection from './historicalL5Projection.mjs';
import {loadRohgis1930Feature} from './historicalRohgis1930.mjs';
const assert=(b,m)=>{if(!b)throw Error('HIST-L5: '+m);};
const index=(rs,k='id')=>{const m=new Map(rs.map(r=>[r[k],r]));assert(m.size===rs.length,'duplicate '+k);return m;};
export function validateL5(p){
 const c=p.catalog,e=index(c.entities),v=index(c.versions),r=index(c.relationships),t=index(c.perspectives),l=index(c.locators),a=index(p.assets),trees=index(p.trees,'perspectiveId');
 assert(c.schema==='atlas-hist-l5-isolated-candidate-v1'&&!c.publicRuntime&&!c.canonical&&c.sourceCustodySha256==='69da05ae1e60b9aad41e04b32c87ad6cb5509780110b8f7cf6a938eae7914511','custody and scope');
 assert(e.size===125&&v.size===389&&r.size===380&&t.size===20&&l.size===32&&a.size===38&&trees.size===20,'counts');
 const used=new Set();let uses=0,cond=0,hold=0;
 for(const x of v.values()){
  assert(e.has(x.entityId)&&t.get(x.perspectiveId)?.reference===x.reference&&l.has(x.documentaryLocatorId)&&!x.publicRuntime&&!x.temporal.geometryContinuousInterval,'version');
  if(x.geometryUse){const g=x.geometryUse;uses++;used.add(g.assetId);
   assert(a.has(g.assetId)&&x.kind==='county'&&x.territorialScope==='NATIONAL'&&['1942-jan22','1945-may01'].includes(x.perspectiveId)&&x.geometryVerdict==='PASS'&&g.reference===x.reference&&g.sourceEpoch==='1930'&&g.exactBoundary==='HOLD'&&!g.continuousInterval&&!g.publicRuntime&&g.warning&&g.attribution&&g.license==='CC-BY-4.0','geometry gate');
   assert(!['Cahul','Fălciu','Cluj-Turda','Vârteșcoiu'].includes(x.name),'quarantine');
  }else{assert(x.renderMode==='DOCUMENTARY_ONLY','documentary gate');if(x.geometryVerdict==='CONDITIONAL')cond++;else if(x.geometryVerdict==='HOLD')hold++;else throw Error('invalid documentary verdict');}
 }
 assert(uses===60&&cond===42&&hold===287&&used.size===38,'geometry counts');
 for(const g of a.values())assert(g.license.spdx==='CC-BY-4.0'&&g.sourceEpoch==='1930'&&!g.publicRuntime&&g.exactBoundary==='HOLD','asset rights');
 for(const x of r.values()){
  assert(v.get(x.subject)?.perspectiveId===x.perspectiveId&&(e.has(x.object)||v.get(x.object)?.perspectiveId===x.perspectiveId)&&l.has(x.locatorId),'relation');
  if(x.projectOnly||['OVERSIGHT_MEMBERSHIP','CONTROL_ORGAN','STATISTICAL_COVERAGE','TRANSFER_FROM','TRANSFER_TO'].includes(x.kind))assert(!x.activeAdministrativeRelation&&!x.territorialParent,'false hierarchy');
 }
 for(const [id,tree] of trees){const rows=tree.groups.flatMap(g=>{assert(g.virtual,'virtual group');return g.items;});assert(rows.length===t.get(id).versionCount&&new Set(rows.map(x=>x.versionId)).size===rows.length&&rows.every(x=>v.get(x.versionId)?.perspectiveId===id),'tree membership');}
 return true;
}
validateL5(projection);
function freeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o);}return o;}
freeze(projection);
export const l5Catalog=projection.catalog,l5Perspectives=freeze([...l5Catalog.perspectives].sort((a,b)=>a.reference.localeCompare(b.reference)||a.id.localeCompare(b.id)));
const versions=index(l5Catalog.versions),perspectives=index(l5Perspectives),entities=index(l5Catalog.entities),locators=index(l5Catalog.locators),assets=index(projection.assets),trees=index(projection.trees,'perspectiveId');
export function l5Time(id){const p=perspectives.get(id);assert(p,'unknown perspective');const year=Number(p.reference.slice(0,4));return Object.freeze({mode:p.reference.length===4?'year':'date',year,date:p.reference.length===4?null:p.reference,l5PerspectiveId:id});}
export function l5Perspective(t){
 if(t&&(Object.hasOwn(t,'l8PerspectiveId')||Object.hasOwn(t,'l8Axis')))return null;
 if(!t)return null;
 if(t.l5PerspectiveId){const p=perspectives.get(t.l5PerspectiveId);if(!p)return null;const expected=l5Time(p.id);return expected.mode===t.mode&&expected.year===t.year&&expected.date===t.date?p:null;}
 // Exact day only. Preserve the legacy 1940 event view on its existing shortcut.
 if(t.mode!=='date'||t.date==='1940-09-16'||Number(t.date?.slice(0,4))!==t.year)return null;
 const rows=l5Perspectives.filter(p=>p.reference===t.date);
 return rows.find(p=>!p.id.startsWith('event-'))??rows[0]??null;
}
export const l5ViewKey=t=>{const p=l5Perspective(t);return p?'l5:'+p.id:null;};
export const l5EntryViewKey=e=>e?.historicalL5?'l5:'+e.historicalL5.perspectiveId:null;
export const l5AtTime=t=>{const p=l5Perspective(t);return p?l5Catalog.versions.filter(v=>v.perspectiveId===p.id):[];};
export const l5Tree=id=>trees.get(id);
export const l5Record=id=>versions.get(id);
export const l5Locator=id=>locators.get(id);
export const l5Relations=id=>l5Catalog.relationships.filter(r=>r.subject===id);
export const l5ObjectName=id=>versions.get(id)?.name??entities.get(id)?.name??id;
export function l5Names(r){
 const suffix={county:['Județul ',' County'],province:['Provincia ',' Province'],region:['Regiunea ',' Region'],control_circumscription:['Circumscripția de control ',' Control circumscription'],commune:['Comuna ',' Commune']}[r.kind];
 return suffix?{ro:suffix[0]+r.name,en:r.name+suffix[1]}:{ro:r.name,en:({'Basarabia și nordul Bucovinei':'Bessarabia and Northern Bukovina','Nordul Transilvaniei':'Northern Transylvania','Cadrilater':'Southern Dobruja','Transnistria':'Transnistria','Frontiera postbelică':'Postwar frontier'})[r.name]??r.name};
}
export function toL5Entry(r){
 assert(versions.get(r.id)===r,'unqualified record');const u=r.geometryUse,g=u?assets.get(u.assetId):null;
 return {id:r.id,historicalL5:r,sourceFamily:u?'ROHGIS_APPROX_L5':'DOCUMENTARY_L5',sourceGroup:'HIST-L5/'+r.perspectiveId+'/'+r.entityId,displayName:l5Names(r),sourceType:r.kind==='county'?'county_judet':null,sourcePeriod:{start:null,end:null,kind:'undated',sourceOnly:true},geometryId:g?.id??'',featureId:g?.sourceFeatureId??'',geometryShard:g?.sourceShard??'',sourceDriveFileId:null,sourcePath:'RoHGIS 1930 / HIST-L5.4',sourceFileSha256:g?.sourceNativeSha256??'',geometryValidSource:Boolean(g),sourceFilename:g?'rohgis_judete_1930.gpkg':'Documentary register',sourceRelationId:null,provenance:'HIST-L5.4 isolated candidate; no public authorization',status:'source_candidate_not_certified',sourceTagWarnings:[]};
}
export async function loadL5Feature(catalog,r,time,base='/'){
 assert(versions.get(r.id)===r&&l5Perspective(time)?.id===r.perspectiveId&&r.geometryUse,'not an admitted exact perspective');
 const a=assets.get(r.geometryUse.assetId);const candidates=catalog?.versions.filter(v=>v.geometryId===a.id&&v.kind==='judet'&&v.entityId===a.sourceFeatureId&&v.geometryShard===a.sourceShard&&v.sourceHashSha256===a.sourceNativeSha256)??[];
 assert(candidates.length===1&&catalog.geometryShards.some(s=>s.path===a.sourceShard&&s.sha256===a.sourceShardSha256),'source identity');
 const ft=await loadRohgis1930Feature(catalog,candidates[0],base);
 assert(ft.id===a.sourceFeatureId&&ft.properties?.atlasHistoricalGeometryId===a.id,'feature identity');return ft;
}
