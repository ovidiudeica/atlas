import test from 'node:test';
import assert from 'node:assert/strict';
import {l8Perspectives,l8Counts,l8Time,l8Perspective,l8ViewKey,l8AtTime,loadL8Data,toL8Entry,l8Rpl,l8Context,l8MapPolicy,l8ActualFor,l8HistoricalFor,loadL8Feature} from '../src/data/historicalL8.mjs';
import {temporalKey,temporalQuery,sourceTemporalStatus,evidenceMatches,temporalWindow} from '../src/data/atlasTemporal.mjs';
import {documentaryViewKey,documentaryEntryViewKey} from '../src/data/historical1938.mjs';
import {l7Time,l7ViewKey} from '../src/data/historicalL7.mjs';
import raw from '../src/data/historicalL8Data.mjs';
await loadL8Data();
test('sealed admission counts and individual coverage',()=>{
 assert.deepEqual(l8Counts,{events:968,relations:890,entities:817,versions:968,holdEvents:383,holdRelations:376});
 const rows=Object.values(raw.rows);assert.equal(rows.length,1858);
 assert.equal(new Set(rows.flatMap(r=>r.entities.map(e=>e.id))).size,817);
 assert.equal(new Set(rows.flatMap(r=>r.versions.map(v=>v.id))).size,968);
 assert.ok(rows.every(r=>r.documentary==='PASS'&&r.geometry==='HOLD'&&r.interval==='HOLD'));
 assert.equal(new Set(Object.values(raw.chapters).flat()).size,rows.length);
 assert.equal(new Set(Object.values(raw.points).flat()).size,rows.length);
 assert.ok(l8Context.every(x=>x.documentary==='CONDITIONAL'&&x.implementation==='HOLD'));
});
test('distinct time axis, reference and no legal interval inference',()=>{
 for(const p of l8Perspectives){const t=l8Time(p.id);assert.equal(l8Perspective(t).id,p.id);assert.equal(l8ViewKey(t),temporalKey(t));assert.equal(l8ViewKey(t),documentaryViewKey(t));assert.equal(temporalWindow(t),null);
 assert.equal(evidenceMatches({start:'1990-01-01',end:'2026-12-31'},t),false);
 assert.equal(l8Perspective({...t,l8Axis:'bad'}),null);assert.equal(documentaryViewKey({...t,l8Axis:'bad'}),'l8:invalid');
 assert.equal(l7ViewKey({...l7Time('l7-1990-01-23'),...t,l7PerspectiveId:'l7-1990-01-23'}),null);
 assert.equal(l8Perspective({...t,l7PerspectiveId:'l7-1990-01-23'}),null);
 if(p.axis!=='documentary')assert.equal(t.date,null);}
 assert.equal(l8Perspectives.filter(p=>p.axis==='source').length,19);
 assert.equal(l8Perspectives.filter(p=>p.axis==='observed').length,6);
});
test('exact view and record isolation',()=>{
 const t=l8Time('L8-C03'),rows=l8AtTime(t);assert.ok(rows.length>1000);
 const entry=toL8Entry(rows[0]);assert.equal(documentaryEntryViewKey(entry),l8ViewKey(t));
 assert.equal(sourceTemporalStatus(entry,t),'match');assert.equal(sourceTemporalStatus(entry,l8Time('L8-C01')),'outside');
 assert.equal(sourceTemporalStatus(entry,temporalQuery('year',2004)),'outside');
 assert.equal(sourceTemporalStatus(entry,l7Time('l7-1990-01-23')),'outside');
 assert.equal(sourceTemporalStatus({sourcePeriod:{start:'1990-01-01',end:'2025-01-01'}},t),'outside');
 assert.equal(entry.geometryId,'');assert.equal(entry.geometryValidSource,false);
 assert.equal(entry.sourcePeriod.start,null);assert.equal(entry.sourcePeriod.end,null);
 assert.throws(()=>loadL8Feature());
 assert.throws(()=>toL8Entry({...rows[0],id:'forged'}));
});
test('source and observed axes never acquire maps or ACTUAL bridges',()=>{
 for(const p of l8Perspectives.filter(p=>p.axis==='source')){const t=l8Time(p.id);assert.equal(l8AtTime(t).length,0);assert.equal(l8MapPolicy(t).raster,false);assert.equal(l8MapPolicy(t).vector,false);assert.equal(l8MapPolicy(t).rights,'HOLD');}
 for(const p of l8Perspectives.filter(p=>p.kind==='rpl'))assert.equal(l8Rpl(l8Time(p.id)).length,5);
 for(const p of l8Perspectives.filter(p=>p.kind==='siruta'))assert.ok(l8AtTime(l8Time(p.id)).every(r=>r.kind==='observation'&&r.grade==='PASS_OBSERVED_MEMBERSHIP_ONLY'&&r.geometry==='HOLD'));
 assert.equal(l8ActualFor('L8e-E00003').length,0);assert.equal(l8HistoricalFor('1348').length,0);
 assert.ok(l8Context.some(x=>x.act==='L.24/1996'&&x.date===null));
});
