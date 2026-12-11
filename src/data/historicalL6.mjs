import projection from './historicalL6Projection.mjs';
import {l5Time,l5ViewKey} from './historicalL5.mjs';
export const l6Catalog=projection.catalog,l6Perspectives=l6Catalog.perspectives,l6Events=projection.events,l6Attribution=projection.attribution,l6Bridge=projection.bridge;
const versions=new Map(l6Catalog.versions.map(v=>[v.id,v])),perspectives=new Map(l6Perspectives.map(p=>[p.id,p])),entities=new Map(l6Catalog.entities.map(v=>[v.id,v])),locators=new Map(l6Catalog.locators.map(v=>[v.id,v])),trees=new Map(projection.trees.map(v=>[v.perspectiveId,v]));
export function l6Time(id){
 const p=perspectives.get(id);if(!p)throw Error('Unknown L6 perspective');
 if(id==='p1950')return l5Time('1950-sep08');
 const mode=p.reference.length===4?'year':'date';return Object.freeze({l6PerspectiveId:id,mode,year:Number(p.reference.slice(0,4)),date:mode==='year'?null:p.reference});
}
export function l6Perspective(t){
 if(t&&(Object.hasOwn(t,'l8PerspectiveId')||Object.hasOwn(t,'l8Axis')))return null;
 if(!t)return null;
 if(!t.l6PerspectiveId)return l5ViewKey(t)==='l5:1950-sep08'?perspectives.get('p1950'):null;
 const p=perspectives.get(t.l6PerspectiveId);if(!p||p.id==='p1950'||t.l5PerspectiveId)return null;
 const q=l6Time(p.id);return q.mode===t.mode&&q.year===t.year&&q.date===t.date?p:null;
}
export const l6ViewKey=t=>{const p=l6Perspective(t);return !p||p.id==='p1950'?null:'l6:'+p.id;};
export const l6EntryViewKey=e=>e?.historicalL6?e.historicalL6.perspectiveId==='p1950'?'l5:1950-sep08':'l6:'+e.historicalL6.perspectiveId:null;
export const l6AtTime=t=>{const p=l6Perspective(t);return p?l6Catalog.versions.filter(v=>v.perspectiveId===p.id&&(p.id!=='p1950'||v.kind!=='region')):[];};
export const l6Tree=id=>trees.get(id);
export const l6Record=id=>versions.get(id);
export const l6Locator=id=>locators.get(id);
export const l6Relations=id=>l6Catalog.relationships.filter(r=>r.subject===id);
export const l6ObjectName=id=>versions.get(id)?.name??entities.get(id)?.name??id;
export const l6EventsAt=id=>l6Events.filter(e=>e.perspectiveId===id);
export function toL6Entry(r){
 if(versions.get(r.id)!==r||r.perspectiveId==='p1950'&&r.kind==='region')throw Error('Invalid or duplicate L6 record');
 return {id:r.id,historicalL6:r,sourceFamily:'DOCUMENTARY_L6',sourceGroup:'HIST-L6/'+r.perspectiveId+'/'+r.entityId,displayName:r.displayName,sourcePeriod:{start:null,end:null,kind:'undated',sourceOnly:true},sourceType:null,geometryId:'',featureId:'',geometryShard:'',sourceDriveFileId:null,sourcePath:'HIST-L6.4 documentary catalog',sourceFileSha256:'',geometryValidSource:false,sourceFilename:'Documentary register',sourceRelationId:null,provenance:'HIST-L6.4 isolated documentary candidate',status:'source_candidate_not_certified',sourceTagWarnings:[]};
}
export function loadL6Feature(){throw Error('L6 geometry not authorized');}
