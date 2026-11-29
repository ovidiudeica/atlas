import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeSearchRecord,searchAtlas,auditedPair,comparisonOverlay} from '../src/data/atlasInterop.mjs';
import {navigationTargetForBridge,validateHistoricalAdminBridge} from '../src/data/historicalAdminBridge.mjs';
const json=p=>JSON.parse(readFileSync(new URL('../public/data/historical/v1/'+p,import.meta.url)));
const register=json('reconciliation/ohm-rohgis-1930.json');
const ohm=json('geodata/index.json'),roh=json('rohgis/catalog-1930.json'),supp=JSON.parse(readFileSync(new URL('../docs/historical/archive/histogis-v9.0/supplemental-index.json',import.meta.url)));
const make=(id,module,family,names,terms=[],period=null,geometryId=null)=>makeSearchRecord({id,module,family,names,terms,period,geometryId});
test('ATLAS-INTEROP.1: search folds diacritics, supports tokens, IDs, dates and separate source identities',()=>{
 const a=make('actual-1','administrative','ACTUAL',{ro:'Iași',en:'Iasi'},['SIRUTA 95060']);
 const b=make('ohm-1','historical','OHM',{ro:'Iași',en:'Jassy'},['Județ'],{start:'1930',end:'1938'},'geom-1');
 const c=make('ohm-2','historical','OHM',{ro:'Iași',en:'Jassy'},['Județ'],{start:'1919',end:'1929'},'geom-1');
 assert.equal(searchAtlas([a,b,c],'iasi').total,3);
 assert.deepEqual(searchAtlas([a,b,c],'IASI 1930').rows,[b]);
 assert.deepEqual(searchAtlas([a,b,c],'95060').rows,[a]);
 assert.deepEqual(searchAtlas([a,b,c],'ohm-2').rows,[c]);
 assert.equal(searchAtlas([a,b,c],'iasi',1).total,3);
 assert.notEqual(b.key,c.key);
 assert.equal(searchAtlas([a,b,c],'   ').total,0);
});
test('ATLAS-INTEROP.1: all 16 original comparison records are resolved by source and asset IDs only',()=>{
 const feature={type:'Feature',geometry:{type:'Polygon',coordinates:[]},properties:{}};
 for(const c of register.cases){
  const o=ohm.entries.find(e=>e.id===c.ohmId),r=roh.versions.find(v=>v.entityId===c.rohgisEntityId);
  assert(o&&r);
  const a={id:o.id,family:'OHM',geometryId:o.geometryId,feature},b={id:r.versionId,family:'ROHGIS',sourceEntityId:r.entityId,geometryId:r.geometryId,feature};
  const x=auditedPair(a,b,register),y=auditedPair(b,a,register);
  assert(x&&y);assert.equal(x.caseId,c.caseId);assert.equal(x.areaA,y.areaB);assert.equal(x.onlyA,y.onlyB);
  assert.equal(x.intersectionOverUnion,c.geometricComparison.intersectionOverUnion);
  assert.equal(auditedPair({...a,geometryId:'wrong'},b,register),null);
  assert.equal(auditedPair(a,{...b,sourceEntityId:'wrong'},register),null);
 }
 assert.equal(register.cases.length,16);
 assert.equal(auditedPair(null,null,register),null);
});
test('ATLAS-INTEROP.1: comparison layers retain independent records, shared assets render once',()=>{
 const f={type:'Feature',geometry:{type:'Polygon',coordinates:[]},properties:{}},a={geometryId:'a',id:'v1',feature:f},b={geometryId:'b',id:'v2',feature:f};
 assert.deepEqual(comparisonOverlay(a,b),[a,b]);
 assert.deepEqual(comparisonOverlay(a,{...b,geometryId:'a'}),[a,null]);
 assert.deepEqual(comparisonOverlay(null,b),[null,b]);
 assert.deepEqual(comparisonOverlay(null,null),[null,null]);
});
test('ATLAS-INTEROP.1: bridge remains empty and candidates are not navigable',()=>{
 const pilot=JSON.parse(readFileSync(new URL('../docs/historical/archive/histogis-v9.0/pilot-catalog.json',import.meta.url)));
 assert.deepEqual(pilot.bridge,[]);
 assert(validateHistoricalAdminBridge(pilot.bridge,{actualIds:[],historicalEntityIds:pilot.entities.map(x=>x.id),historicalVersionIds:pilot.versions.map(x=>x.id),actualSnapshotDate:'2026-10-05'}).ok);
 assert.equal(navigationTargetForBridge({evidenceStatus:'candidate'},'administrative'),null);
 assert.equal(ohm.entries.length+roh.versions.length+supp.entries.length,758);
});
