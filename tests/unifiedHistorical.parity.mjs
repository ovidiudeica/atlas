import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHistoricalModel,listPerspectives,resolvePerspective,nativeQuery,resolveQuery,getPerspective} from '../src/data/unifiedHistorical.mjs';
import * as a5 from '../src/data/historicalL5.mjs';
import * as a6 from '../src/data/historicalL6.mjs';
import * as a7 from '../src/data/historicalL7.mjs';
import * as a8 from '../src/data/historicalL8.mjs';
import * as a22 from '../src/data/historical1922.mjs';
import * as a26 from '../src/data/historical1926.mjs';
import * as a38 from '../src/data/historical1938.mjs';
import * as ohm from '../src/data/historicalGeodata.mjs';
import * as ro from '../src/data/historicalRohgis1930.mjs';
import reverse from '../src/data/historicalL7Reverse.mjs';
const read=n=>JSON.parse(fs.readFileSync(path.join(process.cwd(),'public/data/historical/v1',n)));
const oi=read('geodata/index.json'),rc=read('rohgis/catalog-1930.json');
const inventory=JSON.parse(fs.readFileSync('docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json'));const model=createHistoricalModel({ohmIndex:oi,rohgisCatalog:rc,institutionalInventory:inventory});
const reports=[],counts={};let fails=0;
async function check(name,fn){try{reports.push({name,status:'PASS',detail:await fn()??null});}catch(e){fails++;reports.push({name,status:'FAIL',error:String(e),stack:e.stack?.slice(0,1200)});console.log('FAIL',name,String(e));}}
await check('registry',()=>{assert.equal(listPerspectives().length,191);assert.equal(resolvePerspective('L6:p1950').id,'L5:1950-sep08');assert.equal(resolvePerspective('garbage'),null);assert.ok(listPerspectives().every(v=>getPerspective(v.id).reference.legalInterval===null));});
await check('source versions exact parity',()=>{assert.deepEqual(model.listSourceVersions('OHM'),oi.entries);assert.deepEqual(model.listSourceVersions('ROHGIS'),rc.versions);assert.equal(oi.entries.length,139);assert.equal(rc.versions.length,565);assert.ok(Object.isFrozen(model.listSourceVersions('OHM')[0]));});
const mods={L5:a5,L6:a6,L7:a7,L8:a8};
const all=[];const schemaSamples=[];let assertedEntities=0,assertedVersions=0,qualifiedParents=0;
for(const v of listPerspectives())await check('slice '+v.id,async()=>{
 const q=nativeQuery(v.id),f=v.family,prefix=f.toLowerCase(),slice=await model.loadPerspective(v.id);
 assert.equal(slice.perspective.id,v.id);assert.ok(Object.isFrozen(slice.rows));
 let expected=[];
 if(mods[f]){
  assert.equal(resolveQuery(q).id,v.id);
  if(f==='L8')assert.equal(a8.l8MapPolicy(q).active,false);
  expected=mods[f][prefix+'AtTime'](q);
  if(v.id==='L5:1950-sep08')expected=[...expected,...a6.l6AtTime(q)];
 }else if(f==='L2')expected=a26.approximate1926Entries(rc).map(x=>x.entry);
 else if(f==='L3')expected=a22.documentary1922AtTime(q);
 else if(f==='L4')expected=a38.documentary1938AtTime(q);
 else if(f==='ROHGIS')expected=ro.rohgis1930VersionsAtYear(rc,1930);
 else if(f==='L1')expected=ohm.geodataSourcesAtYear(oi,1851);
 assert.deepEqual(slice.rows.map(r=>r.nativeRecord),expected);
 const ids=new Set();let relations=0,locators=0,geometries=0;
 for(const r of slice.rows){
  const fam=r.version.native.family;const n=r.version.native.nativeId;assert.equal(n,r.nativeRecord.id??r.nativeRecord.versionId);assert.ok(!ids.has(r.version.id));ids.add(r.version.id);assert.equal(r.version.perspectiveId,v.id);assert.equal(r.version.reference.legalInterval,null);assert.ok(Object.isFrozen(r.nativeRecord));assert.equal(model.getVersion(v.id,r.version.id),r);assert.equal(model.getEntity(v.id,r.entity.id).id,r.entity.id);
  if(['L5','L6','L7'].includes(fam)){
   const m=mods[fam],pf=fam.toLowerCase();assert.deepEqual(r.nativeRelationships,m[pf+'Relations'](n));if(r.nativeRecord.documentaryLocatorId){assert.deepEqual(r.nativeLocator,m[pf+'Locator'](r.nativeRecord.documentaryLocatorId));locators++}relations+=r.nativeRelationships.length;
  }
  for(const [kind,payload] of [['Entity',r.entity],['Version',r.version],...r.relationships.map(x=>['Relationship',x]),...r.sources.map(x=>['Source',x]),...r.entityAssertions.map(x=>['Entity',x]),...r.versionAssertions.map(x=>['Version',x]),...(r.geometryUse?[['GeometryUse',r.geometryUse]]:[])])schemaSamples.push({kind,payload});
  assertedEntities+=r.entityAssertions.length;assertedVersions+=r.versionAssertions.length;qualifiedParents+=r.relationships.filter(x=>x.treeRole==='QUALIFIED_DIRECT_PARENT').length;
  assert.deepEqual(r.entityAssertions.map(x=>x.native.nativeId),(r.nativeRecord.entities??[]).filter(x=>x&&typeof x==='object'&&typeof x.id==='string').map(x=>x.id));assert.deepEqual(r.versionAssertions.map(x=>x.native.nativeId),(r.nativeRecord.versions??[]).filter(x=>x&&typeof x==='object'&&typeof x.id==='string').map(x=>x.id));
  if(r.nativeEntityRecord)assert.deepEqual(r.nativeEntityRecord,mods[fam][fam.toLowerCase()+'Catalog'].entities.find(x=>x.id===r.nativeRecord.entityId));
  if(r.geometryUse){geometries++;assert.equal(model.getMapDecision(v.id,r,'render'),'DELEGATE_EXISTING_GATE')}else assert.equal(model.getMapDecision(v.id,r,'render'),'DENY');
  assert.equal(model.getMapDecision(v.id,structuredClone(r),'render'),'DENY');assert.equal(model.getMapDecision('unknown',r,'render'),'DENY');assert.equal(model.getMapDecision(v.id,r,'export'),'DENY');
 }
 if(f==='L8'){assert.ok(slice.rows.every(r=>r.nativeRecord.axis===v.route.axis));assert.equal(slice.rows.filter(r=>r.geometryUse).length,0);if(v.kind==='OBSERVED_REFERENCE')assert.deepEqual(slice.observations,a8.l8Rpl(q));if(v.nativeId==='L8-M-ILFOV')assert.deepEqual(slice.context,a8.l8Context)}
 all.push({family:f,id:v.id,rows:slice.rows.length,relations,locators,geometries});return {rows:slice.rows.length,relations,locators,geometries};
});
await check('all 9643 native ACTUAL and reverse pairs',async()=>{
 await a7.loadAllL7();assert.equal(a7.l7Bridge.length,9643);assert.equal(reverse.length,9643);
 const key=b=>b.versionId+'|'+b.actualId;
 assert.equal(new Set(a7.l7Bridge.map(key)).size,9643);
 assert.deepEqual([...a7.l7Bridge.map(key)].sort(),reverse.map(key).sort());
 let fw=0,bw=0;
 for(const p of a7.l7Perspectives){
  const s=await model.loadPerspective('L7:'+p.id);
  for(const row of s.rows){const x=await model.getActualLinks(s.perspective.id,row),y=a7.l7ActualFor(row.nativeRecord.id);assert.deepEqual(x,y);fw+=x.length;}
 }
 for(const actual of new Set(reverse.map(b=>b.actualId))){const x=await model.getActualReverse(actual);assert.deepEqual(x,a7.l7HistoricalFor(actual));assert.deepEqual(x.map(key).sort(),reverse.filter(b=>b.actualId===actual).map(key).sort());bw+=x.length;}
 assert.equal(fw,9643);assert.equal(bw,9643);return {forward:fw,reverse:bw};
});
await check('mixed and malformed queries',()=>{const qs=listPerspectives().filter(v=>v.route.queryField);for(const v of qs){const q=nativeQuery(v.id);for(const k of ['l5PerspectiveId','l6PerspectiveId','l7PerspectiveId','l8PerspectiveId'])if(k!==v.route.queryField)assert.equal(resolveQuery({...q,[k]:''}),null);assert.equal(resolveQuery({...q,year:q.year+1}),null);if(v.family==='L8')for(const axis of ['documentary','observed','source'].filter(x=>x!==v.route.axis))assert.equal(resolveQuery({...q,l8Axis:axis}),null);}assert.equal(resolveQuery({mode:'date',year:1941,date:'1941-09-04'}),null);});
await check('geometry deny and L8 isolation',async()=>{for(const v of listPerspectives().filter(v=>['L6','L7','L8'].includes(v.family))){const s=await model.loadPerspective(v.id);for(const r of s.rows)assert.equal(model.getMapDecision(v.id,r,'render'),'DENY')}const r=(await model.loadPerspective('L8:L8-C03')).rows[0];await assert.rejects(model.loadGeometry('L8:L8-C03',r));assert.deepEqual(await model.getActualLinks('L8:L8-C03',r),[]);});
await check('1851 normative and source catalog guards',async()=>{
 const s=await model.loadPerspective('L1:normative1851');assert.equal(s.normative.length,41);assert.deepEqual(s.normative.map(x=>x.nativeRecord.id),inventory.normativeSnapshot.nodes.map(x=>x.id));assert.ok(s.normative.every(x=>x.nativeRecord.activeAdministrationVerified===false&&x.nativeRecord.boundaryCertified===false&&model.getMapDecision('L1:normative1851',x,'render')==='DENY'));
 assert.deepEqual(model.listNativeEntities('L5'),a5.l5Catalog.entities);assert.deepEqual(model.listNativeEntities('L6'),a6.l6Catalog.entities);
 assert.throws(()=>createHistoricalModel({ohmIndex:{...oi,entries:[]}}));assert.throws(()=>createHistoricalModel({rohgisCatalog:{...rc,versions:[]}}));return {normative:41,entitiesL5:a5.l5Catalog.entities.length,entitiesL6:a6.l6Catalog.entities.length};
});
await check('actual source geometry loaders through local public assets',async()=>{
 const original=globalThis.fetch;let loaded=0,requests=0;globalThis.fetch=async u=>{const url=String(u);assert.ok(url.startsWith('/model2/data/historical/v1/'));const p=path.join(process.cwd(),'public',url.slice('/model2/'.length));requests++;return new Response(fs.readFileSync(p),{status:200,headers:{'content-type':'application/json'}})};
 try{for(const [fam,rs] of [['OHM',oi.entries],['ROHGIS',rc.versions]])for(const r of rs){const x=model.loadSourceObservation(fam,r.id??r.versionId);assert.deepEqual(x.row.nativeRecord,r);assert.equal(model.getMapDecision(x.scopeId,x.row,'render'),'DELEGATE_EXISTING_GATE');const feature=await model.loadGeometry(x.scopeId,x.row,'/model2/');assert.equal(feature.type,'Feature');assert.ok(Object.isFrozen(feature.geometry));assert.equal(model.getMapDecision(x.scopeId,x.row,'export'),'DENY');loaded++;}
 for(const p of listPerspectives().filter(v=>['L2','L5'].includes(v.family))){const s=await model.loadPerspective(p.id);for(const row of s.rows.filter(x=>x.geometryUse)){const feature=await model.loadGeometry(p.id,row,'/model2/');assert.equal(feature.type,'Feature');loaded++;}}
 assert.equal(loaded,777);return {loaded,requests};
 }finally{globalThis.fetch=original;}
});
for(const p of listPerspectives())schemaSamples.push({kind:'Perspective',payload:getPerspective(p.id)});
fs.writeFileSync(process.env.MODEL2_SCHEMA_SAMPLES,JSON.stringify(schemaSamples));console.log('SCHEMA OBJECTS',schemaSamples.length,'embedded assertion occurrences',assertedEntities,assertedVersions,'qualified parent edges',qualifiedParents);
for(const x of all){const c=counts[x.family]??={views:0,rows:0,relations:0,locators:0,geometries:0};c.views++;for(const k of ['rows','relations','locators','geometries'])c[k]+=x[k];}
const result={status:fails?'HOLD':'PASS',pass:reports.length-fails,fail:fails,counts,slices:all,checks:reports,assertedEntities,assertedVersions,qualifiedParents,schemaObjects:schemaSamples.length};fs.writeFileSync(process.env.MODEL2_REPORT??'../parity-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify({status:result.status,pass:result.pass,fail:fails,counts,failures:reports.filter(x=>x.status==='FAIL')},null,2));if(fails)process.exitCode=1;
