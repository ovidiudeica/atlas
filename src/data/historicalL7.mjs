import metadata from './historicalL7Metadata.mjs';
export const l7Perspectives=metadata.perspectives,l7Versions=[],l7Transfers=metadata.transfers,l7Restorations=metadata.restorations,l7Sai=metadata.sai,l7Bridge=[];
const versions=new Map(),perspectives=new Map(l7Perspectives.map(p=>[p.id,p])),locators=new Map(),trees=new Map(),relations=new Map(),actual=new Map(),historical=new Map(),byTime=new Map(),pending=new Map();
const loaders={"l7-1968-02-17":()=>import("./historicalL7Part1.mjs"),"l7-1968-12-20":()=>import("./historicalL7Part2.mjs"),"l7-1981-01-23":()=>import("./historicalL7Part3.mjs"),"l7-1981-07-27":()=>import("./historicalL7Part4.mjs"),"l7-1989-04-25":()=>import("./historicalL7Part5.mjs"),"l7-1990-01-23":()=>import("./historicalL7Part6.mjs")};
let reversePromise,reverseReady=false;const reverseMap=new Map(),bridgeByPair=new Map();
const pair=b=>b.versionId+'|'+b.actualId;
function add(map,k,v){const a=map.get(k)??[];a.push(v);map.set(k,a);}
export function l7Loaded(id){return byTime.has(id);}
export async function loadL7Perspective(id){
 if(!perspectives.has(id))throw Error('Unknown L7 perspective');
 if(byTime.has(id))return;
 if(pending.has(id))return pending.get(id);
 const promise=loaders[id]().then(({default:p})=>{
  if(p.id!==id||p.versions.length!==perspectives.get(id).documentaryCount||p.versions.some(v=>v.perspectiveId!==id||v.geometryUse!==null||versions.has(v.id)))throw Error('Invalid L7 shard');
  for(const v of p.versions){versions.set(v.id,v);l7Versions.push(v);}
  for(const l of p.locators)locators.set(l.id,l);
  for(const r of p.relationships)add(relations,r.subject,r);
  for(const b of p.bridge){l7Bridge.push(b);bridgeByPair.set(pair(b),b);add(actual,b.actualId,b);add(historical,b.versionId,b);}
  trees.set(id,p.tree);byTime.set(id,p.versions);
 }).finally(()=>pending.delete(id));
 pending.set(id,promise);return promise;
}
export function l7ReverseLoaded(){return reverseReady;}
export async function loadL7Reverse(){
 if(reverseReady)return;if(reversePromise)return reversePromise;
 reversePromise=import('./historicalL7Reverse.mjs').then(({default:rows})=>{
  if(rows.length!==9643)throw Error('Invalid L7 reverse index');
  for(const b of rows)add(reverseMap,b.actualId,b);
  reverseReady=true;
 }).finally(()=>{reversePromise=undefined;});
 return reversePromise;
}
export const l7ReverseFor=id=>reverseMap.get(id)??[];
export async function loadAllL7(){for(const p of l7Perspectives)await loadL7Perspective(p.id);await loadL7Reverse();}
export function l7Time(id){const p=perspectives.get(id);if(!p)throw Error('Unknown L7 perspective');return Object.freeze({l7PerspectiveId:id,mode:'date',year:Number(p.reference.slice(0,4)),date:p.reference});}
export function l7Perspective(t){
 if(t&&(Object.hasOwn(t,'l8PerspectiveId')||Object.hasOwn(t,'l8Axis')))return null;if(!t?.l7PerspectiveId||t.l5PerspectiveId||t.l6PerspectiveId)return null;const p=perspectives.get(t.l7PerspectiveId);return p&&t.mode==='date'&&t.date===p.reference&&t.year===Number(p.reference.slice(0,4))?p:null;}
export const l7ViewKey=t=>{const p=l7Perspective(t);return p?'l7:'+p.id:null;};
export const l7EntryViewKey=e=>e?.historicalL7?'l7:'+e.historicalL7.perspectiveId:null;
export const l7AtTime=t=>byTime.get(l7Perspective(t)?.id)??[];
export const l7Tree=id=>trees.get(id);
export const l7Record=id=>versions.get(id);
export const l7Locator=id=>locators.get(id);
export const l7Relations=id=>relations.get(id)??[];
export const l7ActualFor=id=>historical.get(id)??[];
export const l7HistoricalFor=id=>reverseReady?(reverseMap.get(id)??[]).map(b=>bridgeByPair.get(pair(b))??b):(actual.get(id)??[]);
export function toL7Entry(r){if(versions.get(r.id)!==r)throw Error('Invalid L7 record');return {id:r.id,historicalL7:r,sourceFamily:'DOCUMENTARY_L7',sourceGroup:'HIST-L7/'+r.perspectiveId+'/'+r.entityId,displayName:r.displayName,sourcePeriod:{start:null,end:null,kind:'undated',sourceOnly:true},sourceType:null,geometryId:'',featureId:'',geometryShard:'',sourceDriveFileId:null,sourcePath:'HIST-L7.4 documentary catalog',sourceFileSha256:'',geometryValidSource:false,sourceFilename:'Documentary register',sourceRelationId:null,provenance:'HIST-L7.4 isolated documentary candidate',status:'source_candidate_not_certified',sourceTagWarnings:[]};}
export function loadL7Feature(){throw Error('L7 geometry not authorized');}
