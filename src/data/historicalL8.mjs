import meta from './historicalL8Metadata.mjs';
export const l8Perspectives=Object.freeze(meta.perspectives);
export const l8Counts=Object.freeze(meta.counts);
export const l8Attribution=Object.freeze(meta.attribution);
export const l8Context=Object.freeze(meta.context);
const perspectives=new Map(l8Perspectives.map(p=>[p.id,p]));
let data,loading;
const empty=Object.freeze([]);
export const hasL8Query=q=>Boolean(q&&(Object.hasOwn(q,'l8PerspectiveId')||Object.hasOwn(q,'l8Axis')));
export function l8Time(id){
 const p=perspectives.get(id);if(!p)throw Error('Unknown L8 perspective');
 // year is a compatibility navigation token; only documentary points set date.
 return Object.freeze({l8PerspectiveId:p.id,l8Axis:p.axis,mode:p.date?'date':'year',year:p.year,date:p.date});
}
export function l8Perspective(q){
 if(!hasL8Query(q)||q.l5PerspectiveId||q.l6PerspectiveId||q.l7PerspectiveId)return null;
 const p=perspectives.get(q.l8PerspectiveId);
 return p&&q.l8Axis===p.axis&&q.year===p.year&&q.date===p.date&&q.mode===(p.date?'date':'year')?p:null;
}
export const l8ViewKey=q=>{const p=l8Perspective(q);return p?'l8:'+p.axis+':'+p.id:null;};
export const l8EntryViewKey=e=>{const r=e?.historicalL8,p=perspectives.get(r?.perspectiveId);return p&&r.axis===p.axis?'l8:'+p.axis+':'+p.id:null;};
export const l8Loaded=()=>Boolean(data);
export async function loadL8Data(){
 if(data)return;if(loading)return loading;
 loading=import('./historicalL8Data.mjs').then(({default:x})=>{
  const rows=Object.values(x.rows);
  if(rows.length!==l8Counts.events+l8Counts.relations||rows.some(r=>r.documentary!=='PASS'||r.interval!=='HOLD'||r.geometry!=='HOLD'))throw Error('Invalid L8 documentary projection');
  if(Object.values(x.observed).flat().some(r=>r.documentary!=='PASS'||r.interval!=='HOLD'||r.geometry!=='HOLD'))throw Error('Invalid L8 observations');
  data=x;
 }).finally(()=>{loading=undefined;});return loading;
}
function wrap(p,r){
 return Object.freeze({...r,recordId:r.id,id:p.id+':'+r.id,perspectiveId:p.id,axis:p.axis});
}
export function l8AtTime(q){
 const p=l8Perspective(q);if(!p||!data)return empty;
 if(p.axis==='source'||p.kind==='context'||p.kind==='rpl')return empty;
 if(p.axis==='observed')return (data.observed[p.id]??empty).map(r=>wrap(p,{...r,kind:'observation',category:'OBSERVED_MEMBERSHIP'}));
 const ids=p.kind==='chapter'?data.chapters[p.id]:data.points[p.id];
 return (ids??empty).map(id=>wrap(p,data.rows[id]));
}
export const l8Rpl=q=>{const p=l8Perspective(q);return p?.kind==='rpl'&&data?data.rpl[p.id]??empty:empty;};
export const l8ActualFor=id=>meta.bridge.filter(b=>b.recordId===id&&b.admission==='PASS_INDIVIDUAL');
export const l8HistoricalFor=id=>meta.bridge.filter(b=>b.actualId===id&&b.admission==='PASS_INDIVIDUAL');
export function toL8Entry(r){
 const p=perspectives.get(r.perspectiveId);
 if(!p||p.axis!==r.axis||!l8AtTime(l8Time(p.id)).some(x=>x.id===r.id&&x.recordId===r.recordId))throw Error('Invalid L8 record');
 return {id:r.id,historicalL8:r,sourceFamily:'DOCUMENTARY_L8',sourceGroup:'HIST-L8/'+r.recordId,displayName:{ro:r.name,en:r.name},sourcePeriod:{start:null,end:null,kind:'undated',sourceOnly:true},sourceType:null,geometryId:'',featureId:'',geometryShard:'',sourceDriveFileId:null,sourcePath:'HIST-L8.3 documentary projection',sourceFileSha256:'',geometryValidSource:false,sourceFilename:'HIST-L8.3',sourceRelationId:null,provenance:'Qualified documentary assertion or observed membership only',status:'source_candidate_not_certified',sourceTagWarnings:[]};
}
export function loadL8Feature(){throw Error('L8 geometry not authorized');}
export function l8MapPolicy(q){return {active:false,raster:false,vector:false,rights:l8Perspective(q)?.axis==='source'?'HOLD':'NOT_ADMITTED',attribution:l8Attribution};}
