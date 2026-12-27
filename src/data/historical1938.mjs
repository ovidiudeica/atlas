import {l5ViewKey,l5EntryViewKey} from './historicalL5.mjs';
import {l6ViewKey,l6EntryViewKey} from './historicalL6.mjs';
import {l7ViewKey,l7EntryViewKey} from './historicalL7.mjs';
import {hasL8Query,l8ViewKey,l8EntryViewKey} from './historicalL8.mjs';
import projection from './historical1938Projection.mjs';
import {isDocumentary1922Time} from './historical1922.mjs';
const invariant=(ok,msg)=>{if(!ok)throw Error('HIST-L4.3: '+msg);};
const refs=s=>String(s??'').split(';').map(x=>x.trim()).filter(Boolean);
export function validate1938(p){
 const d=p.source, entities=new Map(d.entities.map(e=>[e.id,e])), relations=new Map(d.relationships.map(r=>[r.id,r])), loc=new Map(p.locatorRegistry.map(l=>[l.id,l]));
 invariant(p.schema==='atlas-historical-documentary-1938-runtime-candidate-v1'&&p.inputSha256==='12bff7bed753da316081270ff4dec6935c37dcab5a7623448cb73e3551423fa3','input identity');
 invariant(d.snapshot==='1938-08-14'&&d.normative_establishment==='1938-08-13'&&d.scope==='DOCUMENTARY_NORMATIVE_BASELINE_ONLY','scope');
 invariant(!d.runtime_authorization&&!d.geometry_admission&&!d.actual_bridge&&!d.source_republication&&Object.values(d.holds).every(x=>x===true),'preserve HOLD');
 invariant(p.policy.snapshotOnly&&p.policy.eventEvidenceOnly&&!p.policy.geometryAdmitted&&!p.policy.actualBridge&&!p.policy.sourceRepublication&&!p.policy.legacyMutation&&!p.policy.runtimeAuthorized,'policy');
 invariant(p.root.id==='l4-context-1938-regatul-romaniei'&&p.root.status==='CONTEXT_NORMATIVE_HIERARCHY_ONLY'&&p.root.geometry===null&&p.root.validFrom===null&&p.root.validTo===null,'root context');
 invariant(d.entities.length===81&&entities.size===81&&d.relationships.length===71&&relations.size===71&&p.groups.length===10&&loc.size===110&&p.locatorRegistry.length===110,'cardinality');
 const seen=new Set(), seenRel=new Set(), expected=[6,10,4,10,4,9,7,9,7,5];
 const names=['Olt','Bucegi','Marea','Dunărea de Jos','Nistru','Prut','Suceava','Mureș','Someș','Timiș'];
 const checkRefs=ids=>invariant(ids.length>0&&ids.every(id=>loc.has(id)),'locator resolution');
 checkRefs(p.root.locatorIds);
 for(const [i,g] of p.groups.entries()){
  const t=entities.get(g.id);
  invariant(t?.tip==='tinut'&&t.nume===names[i]&&t.personalitate_juridica==='DA'&&t.resedinta&&g.order===i+1&&g.childIds.length===expected[i]&&g.relationshipIds.length===expected[i]&&!seen.has(g.id),'group order and count');
  seen.add(g.id);
  for(const [j,id] of g.childIds.entries()){
   const e=entities.get(id),r=relations.get(g.relationshipIds[j]);
   invariant(e?.tip==='judet'&&!e.resedinta&&e.personalitate_juridica==='NU_CONFORM_REFORMEI'&&!seen.has(id)&&r?.copil===id&&r.parinte===g.id&&Number(r.ordine_art53)===i+1&&Number(r.ordine_judet)===j+1&&r.stare==='NORMATIVE_BASELINE_VISUAL_PASS'&&r.data_atestarii===d.snapshot&&r.validFrom===null&&r.validTo===null&&!seenRel.has(r.id),'child relationship');
   checkRefs(refs(r.locatori));seen.add(id);seenRel.add(r.id);
  }
 }
 invariant(seen.size===81&&seenRel.size===71,'coverage');
 for(const e of d.entities){invariant(e.validFrom===null&&e.validTo===null&&e.geometrie==='HOLD_NO_ADMISSION'&&e.precizie_hotar==='NECERTIFICATA'&&e.drepturi.includes('HOLD')&&e.identitate==='DOCUMENTARA_DISTINCTA','independent qualification');checkRefs(refs(e.locatori));}
 invariant(d.events_1940_separate.length===4&&d.territorial_events_1940_separate.length===5,'event cardinality');
 const eventIds=new Set();
 for(const [i,e] of d.events_1940_separate.entries()){
  invariant(e.id==='V0'+(i+1)&&e.validFrom===null&&e.validTo===null&&e.geometrie==='HOLD_NO_ADMISSION'&&e.publicare_act==='1940-09-16'&&!eventIds.has(e.id)&&!entities.has(e.id),'1940 membership');
  checkRefs(refs(e.locatori));eventIds.add(e.id);
 }
 for(const [i,e] of d.territorial_events_1940_separate.entries()){
  invariant(e.id==='T40-'+(i+1)&&e.geometrie==='HOLD_NO_ADMISSION'&&e.identitate_comune==='HOLD_MATCHING'&&e.publicare==='1940-09-16'&&!eventIds.has(e.id)&&!entities.has(e.id),'1940 delimitation');
  checkRefs([e.locator.split(';')[0]]);eventIds.add(e.id);
 }
 invariant(p.locatorRegistry.every(l=>(l.url.startsWith('https://')||l.id==='L15'&&l.url==='local Atlas-CI /home/atlas/work/HIST-L3.CLOSE/L2.CLOSE')&&l.locator&&l.stare),'locator metadata');
 return true;
}
validate1938(projection);
function freeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o);}return o;}
freeze(projection);
const d=projection.source, byId=new Map(d.entities.map(e=>[e.id,e])), byChild=new Map(d.relationships.map(r=>[r.copil,r])), loc=new Map(projection.locatorRegistry.map(l=>[l.id,l]));
const resolve=ids=>[...new Set(ids)].map(id=>loc.get(id));
const records=new Map();
function put(rec){records.set(rec.id,freeze(rec));}
put({id:projection.root.id,kind:'root',name:projection.root.name,sourceName:projection.root.name,scope:'1938',locators:resolve(projection.root.locatorIds),seat:'',parentName:'',entity:projection.root});
for(const e of d.entities){
 const r=byChild.get(e.id);
 put({id:e.id,kind:e.tip==='tinut'?'territory':'county',name:e.nume,sourceName:e.nume_sursa,scope:'1938',seat:e.resedinta??'',parentName:r?byId.get(r.parinte).nume_sursa:projection.root.name,locators:resolve([...refs(e.locatori),...refs(r?.locatori)]),entity:e,relationship:r??null});
}
for(const e of d.events_1940_separate)put({id:'l4-event-1940-'+e.id,sourceId:e.id,kind:'membership_event',scope:'1940-events',name:e.judet,sourceName:e.judet,seat:'',parentName:'',locators:resolve(refs(e.locatori)),event:e});
for(const e of d.territorial_events_1940_separate)put({id:'l4-event-1940-'+e.id,sourceId:e.id,kind:'delimitation_event',scope:'1940-events',name:e.judet,sourceName:e.judet,seat:e.resedinta,parentName:'',locators:resolve([e.locator.split(';')[0]]),event:e});
export const documentary1938Root=records.get(projection.root.id);
export const documentary1938Groups=freeze(projection.groups.map(g=>({record:records.get(g.id),children:g.childIds.map(id=>records.get(id))})));
export const documentary1940Events=freeze([...records.values()].filter(r=>r.scope==='1940-events'));
export const documentary1938Records=freeze([...records.values()].filter(r=>r.scope==='1938'));
export function isDocumentary1938Time(t){return t?.mode==='date'&&t.date==='1938-08-14'&&t.year===1938;}
export function isDocumentary1940EventsTime(t){return t?.mode==='date'&&t.date==='1940-09-16'&&t.year===1940;}
import {hasDocumentary1897Query,isDocumentary1897Time} from "./documentary1897.mjs";
export function documentaryViewKey(t){if(hasDocumentary1897Query(t))return isDocumentary1897Time(t)?"1897":"1897:invalid";return hasL8Query(t)?(l8ViewKey(t)??"l8:invalid"):l7ViewKey(t)??l6ViewKey(t)??l5ViewKey(t)??(isDocumentary1922Time(t)?'1922':isDocumentary1938Time(t)?'1938':isDocumentary1940EventsTime(t)?'1940-events':null);}
export function documentaryEntryViewKey(entry){if(entry?.documentary1897)return "1897";return l8EntryViewKey(entry)??l7EntryViewKey(entry)??l6EntryViewKey(entry)??l5EntryViewKey(entry)??(entry?.documentary1922?'1922':entry?.documentary1938?.scope??null);}
export function documentary1938AtTime(t){return isDocumentary1938Time(t)?documentary1938Records:isDocumentary1940EventsTime(t)?documentary1940Events:[];}
export function documentary1938Names(r){
 if(r.kind==='root')return {ro:r.name,en:'Kingdom of Romania'};
 if(r.kind==='territory')return {ro:'Ținutul '+r.sourceName,en:r.sourceName+' Territory (ținut)'};
 if(r.kind==='county')return {ro:'Județul '+r.sourceName,en:r.sourceName+' County'};
 const membership=r.kind==='membership_event';
 return {ro:r.name+' · '+(membership?'apartenență':'delimitare'),en:r.name+' · '+(membership?'membership':'delimitation')};
}
export function toDocumentary1938Entry(r){
 invariant(records.get(r.id)===r,'unqualified record');
 return {id:r.id,documentary1938:r,sourceFamily:'DOCUMENTARY_1938',sourceGroup:r.parentName||'Regatul României',displayName:documentary1938Names(r),sourceType:r.kind==='root'?'kingdom':r.kind==='territory'?'tinut':r.kind==='county'?'county_judet':null,sourcePeriod:{start:null,end:null,kind:'undated',sourceOnly:true},geometryId:'',featureId:'',geometryShard:'',sourceDriveFileId:null,sourcePath:'Consiliul Legislativ, Colecțiune de Legi și Regulamente',sourceFileSha256:'',geometryValidSource:false,sourceFilename:'Consiliul Legislativ',sourceRelationId:null,provenance:'Documentary normative snapshot or separate event only',status:'source_candidate_not_certified',sourceRightsStatus:'HOLD_PENDING_REUSE_CONFIRMATION',sourceTagWarnings:[]};
}
