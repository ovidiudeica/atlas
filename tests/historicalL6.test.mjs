import test from 'node:test';
import assert from 'node:assert/strict';
import {l6Catalog,l6Perspectives,l6Time,l6Perspective,l6AtTime,l6Tree,l6Record,l6EventsAt,l6Bridge,l6Attribution,l6EntryViewKey,toL6Entry,loadL6Feature} from '../src/data/historicalL6.mjs';
import {l5Catalog,l5Time,l5AtTime,toL5Entry} from '../src/data/historicalL5.mjs';
import {sourceTemporalStatus,temporalKey,temporalQuery} from '../src/data/atlasTemporal.mjs';
import {documentaryViewKey,documentaryEntryViewKey} from '../src/data/historical1938.mjs';
test('L6 exact perspectives, every selectable entry and no legacy fallback',()=>{
 assert.equal(l6Catalog.versions.length,1336);assert.equal(l6Perspectives.length,9);
 const selectable=l6Catalog.versions.filter(v=>v.perspectiveId!=='p1950'||v.kind!=='region');
 assert.equal(selectable.length,1308);
 for(const p of l6Perspectives){
  const t=l6Time(p.id);assert.equal(l6Perspective(t).id,p.id);
  const key=p.id==='p1950'?'l5:1950-sep08':'l6:'+p.id;
  assert.equal(temporalKey(t),key);assert.equal(documentaryViewKey(t),key);
  assert.equal(l6AtTime(t).length,p.versionCount-(p.id==='p1950'?28:0));
  for(const v of selectable){const e=toL6Entry(v);assert.equal(documentaryEntryViewKey(e),l6EntryViewKey(e));assert.equal(sourceTemporalStatus(e,t),v.perspectiveId===p.id?'match':'outside');}
  for(const v of l5Catalog.versions)assert.equal(sourceTemporalStatus(toL5Entry(v),t),p.id==='p1950'&&v.perspectiveId==='1950-sep08'?'match':'outside');
  if(p.id!=='p1950'){assert.equal(l6AtTime(temporalQuery(t.mode,t.year,t.date)).length,0);assert.equal(l6AtTime({...t,year:t.year+1}).length,0);}
  assert.equal(sourceTemporalStatus({sourceFamily:'OHM',sourcePeriod:{start:'1950-01-01',end:'1967-12-31'}},t),'outside');
 }
});
test('shared 1950 view uses existing L5 regions and only 182 raion candidates',()=>{
 const t=l6Time('p1950');assert.deepEqual(t,l5Time('1950-sep08'));assert.equal(l5AtTime(t).length,28);assert.equal(l6AtTime(t).length,182);
 assert.equal(l6Bridge.length,28);assert.equal(new Set(l6Bridge.map(x=>x.l5_version)).size,28);
 const norm=s=>s.normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'').replaceAll('targu','tirgu').replaceAll('camp','cimp').replaceAll('ramnicu','rimnicu').replaceAll('barlad','birlad').replaceAll('ploiesti','ploesti').replaceAll('sangeorgiu','singeorgiu').replaceAll('sfantu','sfintu').replaceAll('sannicolau','sinnicolau');
 const regions=l5AtTime(t);for(const x of l6Bridge)assert(regions.some(v=>v.id===x.l5_version&&norm(v.name)===norm(x.name)));
 assert(l6AtTime(t).every(v=>v.kind==='territorial_raion'&&v.presentationGroup==='CANDIDATES_OR_LIMITED'));
 for(const v of l6Catalog.versions.filter(v=>v.perspectiveId==='p1950'&&v.kind==='region'))assert.throws(()=>toL6Entry(v));
});
test('1956 hierarchy and 1952 nine attested links; 1966 rejected hypotheses separate',()=>{
 for(const [p,n] of [['p1956',235],['p1952',9]]){
  const rows=l6Tree(p).groups.flatMap(g=>g.items);assert.equal(rows.filter(x=>x.groupedUnderVersionId).length,n);
  for(const x of rows.filter(x=>x.groupedUnderVersionId)){assert.equal(l6Record(x.groupedUnderVersionId).perspectiveId,p);assert.equal(l6Record(x.versionId).presentationGroup,'ATTESTED_DOCUMENTARY');}
 }
 const reject=l6AtTime(l6Time('p1966')).filter(v=>v.presentationGroup==='REJECTED_HISTORICAL_HYPOTHESIS');assert.equal(reject.length,4);assert(reject.every(v=>!v.activeSnapshot));
 assert.equal(l6Perspective(l6Time('ref1954')).kind,'INTERMEDIATE_DOCUMENTARY_REFERENCE');
});
test('event-only references are not active inventory, 114 events separated',()=>{
 assert.equal(l6EventsAt('p1964').length+l6EventsAt('p1965rename').length,114);
 assert.equal(l6EventsAt('p1965rename').length,8);
 for(const p of ['p1964','p1965rename'])assert(l6AtTime(l6Time(p)).every(v=>!v.activeSnapshot));
});
test('all L6 geometries refused, REGIS conditional only 1960, bilingual source',()=>{
 const vs=l6Catalog.versions;const cc=vs.filter(v=>v.geometryVerdict==='CONDITIONAL');assert.equal(cc.length,16);assert(cc.every(v=>v.perspectiveId==='p1960'));
 for(const v of vs.filter(v=>v.perspectiveId!=='p1950'||v.kind!=='region')){const e=toL6Entry(v);assert.equal(e.geometryId,'');assert.equal(e.geometryValidSource,false);assert.throws(()=>loadL6Feature(v));}
 assert(l6Attribution.ro.exception.includes('Străchinești'));assert(l6Attribution.en.exception.includes('Străchinești'));assert(l6Attribution.license_url.includes('/by-nc/'));
});
