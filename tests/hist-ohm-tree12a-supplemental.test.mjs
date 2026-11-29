import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {validateSupplementalCatalog,buildSupplementalTree,supplementalEntryAtYear,loadSupplementalCatalog,loadSupplementalFeature,HISTORICAL_GEOMETRY_FAMILIES} from '../src/data/historicalSupplemental.mjs';
const root=new URL('../public/data/historical/v1/',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
const cat=JSON.parse(readFileSync(new URL('../docs/historical/archive/histogis-v9.0/supplemental-index.json',import.meta.url),'utf8')),ohm=read('geodata/index.json'),rohgis=read('rohgis/catalog-1930.json');
const walk=nodes=>nodes.flatMap(n=>[n,...walk(n.children)]);
const flat=t=>t.flatMap(f=>f.groups.flatMap(g=>walk(g.roots)));
const entry=id=>cat.entries.find(e=>e.id==='histogis-v9:version:'+id);
test('Supplemental schema is independent and preserves 54 versions, 53 source assets and attribution',()=>{
 assert.deepEqual(validateSupplementalCatalog(cat),{ok:true,errors:[]});
 assert.equal(cat.entries.length,54);assert.equal(cat.assets.length,53);
 assert.equal(cat.entries.filter(e=>e.region==='transylvania').length,34);
 assert.equal(cat.entries.filter(e=>e.region==='bukovina').length,20);
 assert.equal(cat.relations.length,52);
 assert.equal(cat.relations.filter(r=>r.topologicalReviewRequired).length,8);
 assert.equal(entry(9936).geometryId,entry(9970).geometryId);
 assert.equal(entry(9936).entityId,entry(9970).entityId);
 assert.ok(cat.entries.every(e=>e.sourceCitation.license==='CC BY 4.0'&&e.sourcePeriod.sourceOnly&&e.status==='source_candidate_not_certified'));
 assert.equal(rohgis.versions.length,565);
 const protectedIds=new Set([...ohm.entries,...rohgis.versions].map(e=>e.geometryId));
 assert.ok(cat.assets.every(a=>!protectedIds.has(a.id)));
});
test('HIST-GEO-CLEAN.1: withdrawn HistoGIS polygon file is absent, archived identifiers remain intact',()=>{
 assert.equal(cat.geometryShards.length,1);
 assert.equal(cat.geometryShards[0].sourceGitBlob,'3331fc364075edbef32742adf01f54e4ee6c6171');
 assert.equal(cat.geometryShards[0].count,53);
 assert.ok(!existsSync(new URL('supplemental/'+cat.geometryShards[0].file,root)));
 assert.deepEqual(HISTORICAL_GEOMETRY_FAMILIES,['OHM','ROHGIS']);
 assert.equal(ohm.entries.length,139);
 assert.equal(new Set(ohm.entries.map(e=>e.geometryId)).size,125);
 assert.equal(rohgis.versions.length,565);
 assert.equal(new Set(rohgis.versions.map(e=>e.geometryId)).size,565);
 for(const s of ohm.shards)assert.ok(existsSync(new URL('geodata/'+s.file,root)));
 for(const s of rohgis.geometryShards)assert.ok(existsSync(new URL('rohgis/'+s.path,root)));
});
test('Calendar-year eligibility, candidate relation, search and exceptions are conservative',()=>{
 assert.equal(flat(buildSupplementalTree(cat,1835,false)).length,54);
 assert.equal(flat(buildSupplementalTree(cat,1869,true)).length,10);
 const n=flat(buildSupplementalTree(cat,1869,true)).find(x=>x.entry.id===entry(11361).id);
 assert.equal(n.parent.parentId,entry(9970).id);
 assert.equal(n.parent.qualifiedHistoricalParentage,false);
 const search=flat(buildSupplementalTree(cat,1869,true,'Radautz'));
 assert.ok(search.some(x=>x.entry.id===entry(11361).id));
 assert.ok(search.some(x=>x.entry.id===entry(9970).id));
 assert.ok(!supplementalEntryAtYear(entry(11361),1867));
 assert.ok(supplementalEntryAtYear(entry(11361),1868));
 assert.ok(!supplementalEntryAtYear(entry(11361),1894));
 assert.deepEqual(buildSupplementalTree(cat,1930,true),[]);
 assert.deepEqual(buildSupplementalTree(cat,1814,true),[]);
 for(const year of [1835,1849,1867,1869,1893,1918])for(const n of flat(buildSupplementalTree(cat,year,true)))
  if(n.parent)assert.ok(!n.parent.topologicalReviewRequired&&!n.parent.qualifiedHistoricalParentage);
 const ambiguous=structuredClone(cat),r=ambiguous.relations.find(r=>r.childId===entry(11361).id&&r.parentId===entry(9970).id);
 ambiguous.relations.push({...r,id:r.id+':ambiguous'});
 assert.equal(flat(buildSupplementalTree(ambiguous,1869,true)).find(n=>n.entry.id===entry(11361).id).parent,null);
 assert.ok(!supplementalEntryAtYear({sourcePeriod:{start:'1868-08-31',end:null,sourceOnly:true}},1869));
});
test('Source catalogue rejects certification, invalid periods, rights, geometry and relationship references',()=>{
 for(const mutation of [
   c=>c.legalBoundariesCertified=true,
   c=>c.entries[0].sourceCitation.license='unknown',
   c=>c.entries[0].sourcePeriod.start='1868-02-30',
   c=>c.entries[0].geometryShard='../bad.geojson',
   c=>c.relations[0].qualifiedHistoricalParentage=true,
   c=>c.relations[0].end='1930-12-31',
   c=>c.assets[1].canonicalHash=c.assets[0].canonicalHash
 ]){
  const copy=structuredClone(cat);mutation(copy);
  assert.equal(validateSupplementalCatalog(copy).ok,false);
 }
});
test('HIST-GEO-CLEAN.1: active supplemental index empty and every archived geometry load denied before fetch',async()=>{
 const originalFetch=globalThis.fetch;let calls=[];
 globalThis.fetch=async url=>{calls.push(String(url));throw Error('Unexpected network request');};
 try{
  const active=await loadSupplementalCatalog('/');
  assert.deepEqual(validateSupplementalCatalog(active),{ok:true,errors:[]});
  for(const key of ['collections','geometryShards','assets','entries','relations'])assert.deepEqual(active[key],[]);
  assert.deepEqual(buildSupplementalTree(active,1869,false),[]);
  for(const e of cat.entries)await assert.rejects(loadSupplementalFeature(cat,e,'/'),/not admitted in phase one/);
  const forged={...entry(9936),sourceFamily:'OHM'};
  await assert.rejects(loadSupplementalFeature(cat,forged,'/'),/not indexed/);
  assert.equal(calls.length,0);
 }finally{globalThis.fetch=originalFetch;}
});
