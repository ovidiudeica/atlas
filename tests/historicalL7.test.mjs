import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import projection from '../src/data/historicalL7Projection.mjs';
import {l7Perspectives,l7Versions,l7Time,l7Perspective,l7AtTime,l7Record,l7Locator,l7Relations,l7ActualFor,l7HistoricalFor,l7Bridge,l7Sai,l7Transfers,l7Restorations,toL7Entry,loadL7Feature,loadL7Perspective,l7Loaded,loadL7Reverse,l7ReverseLoaded,l7ReverseFor,loadAllL7} from '../src/data/historicalL7.mjs';
import {sourceMatches,temporalQuery,temporalKey} from '../src/data/atlasTemporal.mjs';
import {documentaryViewKey,documentaryEntryViewKey} from '../src/data/historical1938.mjs';
import {l6Time,l6AtTime,toL6Entry} from '../src/data/historicalL6.mjs';
import {l5Time,l5AtTime,toL5Entry} from '../src/data/historicalL5.mjs';
assert.equal(l7Versions.length,0);assert.equal(l7Bridge.length,0);assert.equal(l7ReverseLoaded(),false);
const first=l7Perspectives[0];await Promise.all([loadL7Perspective(first.id),loadL7Perspective(first.id)]);
assert.equal(l7Versions.length,first.documentaryCount);assert(l7Loaded(first.id));assert(l7Perspectives.slice(1).every(p=>!l7Loaded(p.id)));assert.equal(l7ReverseLoaded(),false);
await loadL7Reverse();assert.equal(l7Versions.length,first.documentaryCount);assert.equal(l7ReverseLoaded(),true);
await loadAllL7();
assert.deepEqual(l7Versions.map(v=>v.id).sort(),projection.versions.map(v=>v.id).sort());
assert.deepEqual(l7Bridge.map(b=>b.versionId+'|'+b.actualId).sort(),projection.bridge.map(b=>b.versionId+'|'+b.actualId).sort());
for(const b of projection.bridge)assert(l7ReverseFor(b.actualId).some(x=>x.versionId===b.versionId));
const ix=new Map(l7Versions.map(v=>[v.id,v]));
test('L7 exact sealed documentary inventory and no geometry',()=>{
 assert.equal(projection.sourceSha256,'7669e6afafe52c9a79cef4cef8ff783756b129e0dcdf82d46eb43fc1f7b3399d');
 assert.equal(ix.size,13033);assert.equal(l7Versions.length,13033);assert.equal(l7Perspectives.length,6);assert.equal(projection.geometryActive,0);
 assert.deepEqual(projection.excluded,{versions:402,conditionalArcs:102,holdArcs:937});
 for(const v of l7Versions){assert(l7Locator(v.documentaryLocatorId));assert.equal(v.geometryUse,null);assert.equal(v.geometryVerdict,'HOLD');assert.equal(v.renderMode,'DOCUMENTARY_ONLY');assert(!Object.hasOwn(v,'sourceRecord'));assert(v.displayName.ro&&v.displayName.en&&v.geometryWarning.ro&&v.geometryWarning.en);}
 assert.deepEqual(l7Perspectives.map(p=>p.documentaryCount),[4482,2971,247,2616,2624,93]);
});
test('all 78198 version/date pairs isolated; no year or implicit date fallback',()=>{
 for(const p of l7Perspectives){
  const t=l7Time(p.id),vv=l7AtTime(t),set=new Set(vv.map(v=>v.id));assert.equal(vv.length,p.documentaryCount);assert.equal(documentaryViewKey(t),'l7:'+p.id);assert.equal(temporalKey(t),'l7:'+p.id);
  for(const v of l7Versions){const e=toL7Entry(v);assert.equal(sourceMatches(e,t),v.perspectiveId===p.id);assert.equal(set.has(v.id),v.perspectiveId===p.id);assert.equal(documentaryEntryViewKey(e),'l7:'+v.perspectiveId);}
  for(const q of [temporalQuery('date',t.year,t.date),temporalQuery('year',t.year),temporalQuery('all',t.year),{...t,year:t.year+1},{...t,l6PerspectiveId:'p1966'}]){assert.equal(l7AtTime(q).length,0);assert(!sourceMatches(toL7Entry(vv[0]),q));}
 }
});
test('strict parent closure and no cycles; grouping is not direct subordination',()=>{
 const rr=new Map(projection.relationships.map(r=>[r.subject,r]));assert.equal(rr.size,12789);let n=0;
 for(const t of projection.trees){for(const i of t.groups.flatMap(g=>g.items)){n++;const v=ix.get(i.versionId);assert(v);assert.equal(v.perspectiveId,t.perspectiveId);assert.equal(i.groupedUnderVersionId,rr.get(v.id)?.object??null);
  let j=v.id;const seen=new Set();while(rr.has(j)){assert(!seen.has(j));seen.add(j);const r=rr.get(j);assert.equal(ix.get(r.object)?.perspectiveId,t.perspectiveId);if(r.presentationGrouping)assert(!r.territorialParent&&!r.activeAdministrativeRelation);j=r.object;}
 }}
 assert.equal(n,13033);assert.equal(projection.relationships.filter(r=>r.territorialParent).length,224);
});
test('bidirectional actual links are endpoint references only',()=>{
 assert.equal(l7Bridge.length,9643);
 for(const b of l7Bridge){assert(l7Record(b.versionId));assert(l7ActualFor(b.versionId).includes(b));assert(l7HistoricalFor(b.actualId).includes(b));assert(!b.status.includes('HOLD')&&!b.status.startsWith('REJECTED'));}
 assert.equal(l7ActualFor('bad').length,0);assert.equal(l7HistoricalFor('bad').length,0);
});
test('SAI and separate transfer/restoration ledger',()=>{
 assert.deepEqual(l7Sai.map(x=>x.communes),[26,26,29,35]);assert(l7Sai.every(s=>s.towns===1&&s.members.length===s.communes+s.towns));assert.equal(l7Transfers.length,17);assert.equal(l7Restorations.length,20);
 for(const t of l7Transfers)assert(t.sourceVersions.concat(t.destinationVersions).every(v=>ix.has(v)));
 for(const p of l7Perspectives.filter(p=>p.reference>='1981-01-23')){const sai=l7AtTime(l7Time(p.id)).find(v=>v.kind==='agricultural_sector');assert(sai);assert(l7Relations(sai.id).some(r=>r.territorialParent&&ix.get(r.object)?.kind==='municipality'));}
});
test('previous L5 and L6 views isolated from L7',()=>{
 const t5=l5Time('1950-sep08'),t6=l6Time('p1966'),r5=l5AtTime(t5)[0],r6=l6AtTime(t6)[0];assert(r5&&r6);
 assert.equal(l7AtTime(t5).length,0);assert.equal(l7AtTime(t6).length,0);
 for(const p of l7Perspectives){const t=l7Time(p.id);assert(!sourceMatches(toL5Entry(r5),t));assert(!sourceMatches(toL6Entry(r6),t));assert(!sourceMatches(toL7Entry(l7AtTime(t)[0]),t5));assert(!sourceMatches(toL7Entry(l7AtTime(t)[0]),t6));}
});
test('all 13033 geometry requests refused and no new public asset',()=>{
 for(const v of l7Versions)assert.throws(()=>loadL7Feature(v));
 assert.equal(projection.frontierStatus,'HOLD_ODBL_RUNTIME_DISTRIBUTION_QA');
 const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(p+'/'+x.name):[p+'/'+x.name]);
 assert.equal(walk('public').length,139);
});
