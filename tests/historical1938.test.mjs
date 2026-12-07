import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import p from '../src/data/historical1938Projection.mjs';
import {validate1938,documentary1938Root,documentary1938Groups,documentary1938Records,documentary1940Events,documentary1938AtTime,documentaryViewKey,documentaryEntryViewKey,toDocumentary1938Entry,documentary1938Names} from '../src/data/historical1938.mjs';
import {temporalQuery,sourceTemporalStatus} from '../src/data/atlasTemporal.mjs';
import {documentary1922AtTime} from '../src/data/historical1922.mjs';
const snapshot=temporalQuery('date',1938,'1938-08-14'),events=temporalQuery('date',1940,'1940-09-16');
test('L4.3 source projection and exact tree',()=>{
 assert(validate1938(p));assert.equal(documentary1938Records.length,82);
 assert.deepEqual(documentary1938Groups.map(g=>g.children.length),[6,10,4,10,4,9,7,9,7,5]);
 assert.equal(documentary1938Root.id,'l4-context-1938-regatul-romaniei');
 assert.equal(new Set(documentary1938Records.map(r=>r.id)).size,82);
 assert.equal(documentary1938Records.filter(r=>r.kind==='county').length,71);
 assert.equal(documentary1938Records.filter(r=>r.kind==='territory').length,10);
 assert.equal(documentary1938Groups[2].record.sourceName,'Mărei');
 assert.equal(documentary1938Groups[7].children[1].sourceName,'Turda');
 assert.equal(documentary1938Groups[8].children[6].sourceName,'Năsăud');
});
test('L4.3 all locators and individual legal, geometric, rights axes',()=>{
 for(const r of documentary1938Records){
  assert(r.locators.length>0);assert.equal(new Set(r.locators.map(l=>l.id)).size,r.locators.length);
  if(r.kind==='county'){assert(r.relationship);assert.equal(r.relationship.copil,r.id);assert.equal(r.relationship.validFrom,null);assert.equal(r.seat,'');assert(r.locators.some(l=>l.id.startsWith('A53-')&&l.stare==='VISUAL_PASS'));}
  if(r.kind==='territory'){assert(r.seat);assert.equal(r.entity.personalitate_juridica,'DA');}
  const entry=toDocumentary1938Entry(r);assert.equal(entry.geometryId,'');assert.equal(entry.geometryShard,'');assert.equal(entry.featureId,'');assert.equal(entry.geometryValidSource,false);assert.equal(entry.sourceRightsStatus,'HOLD_PENDING_REUSE_CONFIRMATION');assert.equal(entry.sourcePeriod.start,null);assert.equal(entry.sourcePeriod.end,null);assert.equal(sourceTemporalStatus(entry,snapshot),'match');
  assert.equal(documentaryEntryViewKey(entry),'1938');assert(documentary1938Names(r).en);
 }
 assert.equal(p.locatorRegistry.length,110);assert.equal(p.locatorRegistry.filter(l=>l.id==='L15'&&l.url.startsWith('local Atlas-CI')).length,1);
});
test('L4.3 strict exact-day and event isolation, no year or all extrapolation',()=>{
 assert.equal(documentaryViewKey(snapshot),'1938');assert.equal(documentaryViewKey(events),'1940-events');
 assert.equal(documentary1938AtTime(snapshot).length,82);assert.equal(documentary1938AtTime(events).length,9);
 for(const t of [temporalQuery('all',1938),temporalQuery('year',1938),temporalQuery('date',1938,'1938-08-13'),temporalQuery('date',1938,'1938-08-15'),temporalQuery('year',1940),temporalQuery('date',1940,'1940-09-22'),temporalQuery('year',1922),temporalQuery('year',1926),temporalQuery('year',1930)]){
  assert.equal(documentary1938AtTime(t).length,0);
  for(const r of [...documentary1938Records,...documentary1940Events])assert.equal(sourceTemporalStatus(toDocumentary1938Entry(r),t),'outside');
 }
 for(const r of documentary1938Records)assert.equal(sourceTemporalStatus(toDocumentary1938Entry(r),events),'outside');
 for(const r of documentary1940Events)assert.equal(sourceTemporalStatus(toDocumentary1938Entry(r),snapshot),'outside');
 assert.equal(documentary1922AtTime(temporalQuery('year',1922)).length,76);
 assert.equal(documentaryViewKey(temporalQuery('year',1922)),'1922');
});
test('L4.3 nine 1940 events separated from tree and new identities',()=>{
 assert.equal(documentary1940Events.filter(r=>r.kind==='membership_event').length,4);
 assert.equal(documentary1940Events.filter(r=>r.kind==='delimitation_event').length,5);
 assert.deepEqual(documentary1940Events.filter(r=>r.kind==='membership_event').map(r=>[r.event.judet,r.event.parinte_raportat]),[['Bihor','Timiș'],['Cluj-Turda','Mureș'],['Tulcea','Marea'],['Baia','Suceava']]);
 assert(!documentary1938Records.some(r=>r.name==='Cluj-Turda'));
 for(const r of documentary1940Events){assert.equal(documentaryEntryViewKey(toDocumentary1938Entry(r)),'1940-events');assert.equal(sourceTemporalStatus(toDocumentary1938Entry(r),events),'match');assert.equal(toDocumentary1938Entry(r).geometryId,'');assert(r.locators.length);}
});
test('L4.3 mutation, bad source, missing locator and invalid temporal relationship rejected',()=>{
 const edit=(mut)=>{const c=structuredClone(p);mut(c);assert.throws(()=>validate1938(c));};
 edit(c=>c.source.geometry_admission=true);edit(c=>c.source.actual_bridge=true);edit(c=>c.source.source_republication=true);edit(c=>c.source.entities[0].validFrom='1938-08-13');edit(c=>c.source.entities[0].geometrie='PASS');edit(c=>c.groups[0].childIds.reverse());edit(c=>c.source.relationships[0].parinte='ACTUAL');edit(c=>c.source.entities[0].locatori='missing');edit(c=>c.source.events_1940_separate.pop());edit(c=>c.locatorRegistry[0].url='javascript:alert(1)');edit(c=>c.source.holds.rights=false);assert.throws(()=>toDocumentary1938Entry({...documentary1938Root}));
 assert(Object.isFrozen(p));assert(Object.isFrozen(p.source.entities[0]));
});
