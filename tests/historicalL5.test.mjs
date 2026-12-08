import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import projection from '../src/data/historicalL5Projection.mjs';
import {validateL5,l5Catalog,l5Perspectives,l5Time,l5Perspective,l5AtTime,l5ViewKey,l5EntryViewKey,l5Tree,l5Record,toL5Entry,loadL5Feature,l5Relations} from '../src/data/historicalL5.mjs';
import {sourceTemporalStatus,temporalQuery,temporalKey} from '../src/data/atlasTemporal.mjs';
import {documentaryViewKey,documentaryEntryViewKey,documentary1940Events} from '../src/data/historical1938.mjs';
const versions=l5Catalog.versions, uses=versions.filter(v=>v.geometryUse);
test('L5: sealed projection, 20 isolated perspective trees, exact counts and original relations',()=>{
 assert(validateL5(projection));assert.equal(l5Perspectives.length,20);
 assert.equal(versions.length,389);assert.equal(l5Catalog.relationships.length,380);
 assert.equal(uses.length,60);assert.equal(new Set(uses.map(v=>v.geometryUse.assetId)).size,38);
 assert.equal(versions.filter(v=>!v.geometryUse).length,329);
 let pairs=0;
 for(const p of l5Perspectives){const t=l5Time(p.id);assert.equal(l5Perspective(t).id,p.id);assert.equal(temporalKey(t),'l5:'+p.id);
  const records=l5AtTime(t);assert.equal(records.length,p.versionCount);assert.equal(records.filter(v=>v.geometryUse).length,p.geometryCount);
  assert.equal(l5Tree(p.id).groups.flatMap(g=>g.items).length,records.length);
  for(const r of versions){const e=toL5Entry(r);assert.equal(sourceTemporalStatus(e,t),r.perspectiveId===p.id?'match':'outside');pairs++;}
 }
 assert.equal(pairs,7780);
 assert.equal(l5AtTime(l5Time('1942-jan22')).filter(r=>r.kind==='county').length,44);
 assert.equal(l5AtTime(l5Time('1945-may01')).filter(r=>r.kind==='county').length,58);
 assert.equal(l5AtTime(l5Time('1948-jan25')).filter(r=>r.kind==='county').length,58);
 assert.equal(l5AtTime(l5Time('1950-sep08')).filter(r=>r.kind==='region').length,28);
});
test('L5: same-day disambiguation, old 1940 event view and year precision',()=>{
 const old=temporalQuery('date',1940,'1940-09-16');
 assert.equal(documentaryViewKey(old),'1940-events');assert.equal(documentary1940Events.length,9);
 assert.equal(l5ViewKey(l5Time('1940-sep16')),'l5:1940-sep16');
 assert.notEqual(l5ViewKey(l5Time('1945-may01')),l5ViewKey(l5Time('event-1945-05-01-nordul-transilvaniei')));
 assert.equal(l5Perspective(temporalQuery('date',1945,'1945-05-01')).id,'1945-may01');
 assert.equal(l5AtTime(temporalQuery('date',1945,'1945-05-02')).length,0);
 assert.equal(l5AtTime(temporalQuery('year',1946)).length,0);
 assert.equal(l5AtTime(temporalQuery('all',1945)).length,0);
 assert.equal(l5AtTime({...l5Time('1945-may01'),date:'1945-05-02'}).length,0);
 assert.equal(l5Time('transfer-vartescoiu').date,null);
 assert.equal(l5AtTime(l5Time('transfer-vartescoiu')).length,1);
 assert(l5Relations(l5AtTime(l5Time('transfer-vartescoiu'))[0].id).every(r=>r.projectOnly));
 for(const v of versions){assert.equal(documentaryEntryViewKey(toL5Entry(v)),l5EntryViewKey(toL5Entry(v)));assert.equal(sourceTemporalStatus(toL5Entry(v),temporalQuery('year',1930)),'outside');}
 assert.equal(sourceTemporalStatus({sourceFamily:'OHM',sourcePeriod:{start:'1900-01-01',end:'1950-01-01'}},l5Time('1945-may01')),'outside');
});
test('L5: excluded and document-only versions cannot load geometry, sources preserved',async()=>{
 const cat=JSON.parse(await fs.readFile(new URL('../public/data/historical/v1/rohgis/catalog-1930.json',import.meta.url)));
 const oldfetch=globalThis.fetch;let requests=0;
 globalThis.fetch=async url=>{requests++;const path=new URL('../public'+url,import.meta.url);return new Response(await fs.readFile(path));};
 try{
  for(const r of versions.filter(r=>!r.geometryUse)){const e=toL5Entry(r);assert.equal(e.geometryId,'');await assert.rejects(loadL5Feature(cat,r,l5Time(r.perspectiveId)));}
  assert.equal(requests,0);
  for(const r of uses){const f=await loadL5Feature(cat,r,l5Time(r.perspectiveId));assert.equal(f.properties.atlasHistoricalGeometryId,r.geometryUse.assetId);await assert.rejects(loadL5Feature(cat,r,l5Time('1948-jan25')));assert(r.geometryUse.warning);assert(r.geometryUse.attribution.includes('RoHGIS'));}
  assert(requests>0);
  for(const a of projection.assets){const data=await fs.readFile(new URL('../public/data/historical/v1/rohgis/'+a.sourceShard,import.meta.url));assert.equal(createHash('sha256').update(data).digest('hex'),a.sourceShardSha256);}
 }finally{globalThis.fetch=oldfetch;}
});
test('L5: validation rejects unsafe admissions, active project transfers and altered scope',()=>{
 for(const mut of [p=>p.catalog.publicRuntime=true,p=>p.catalog.versions.find(r=>r.geometryUse).geometryUse.continuousInterval=true,p=>p.catalog.versions.find(r=>r.geometryUse).perspectiveId='1948-jan25',p=>p.catalog.relationships.find(r=>r.projectOnly).activeAdministrativeRelation=true,p=>p.assets.pop()]){const p=structuredClone(projection);mut(p);assert.throws(()=>validateL5(p));}
 assert.throws(()=>toL5Entry({...uses[0]}));
});
