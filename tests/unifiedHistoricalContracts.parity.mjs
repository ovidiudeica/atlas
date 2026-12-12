import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createUnifiedHistoricalModel,listPerspectives,resolvePerspective,nativeQuery,resolveQuery,getPerspective} from '../src/data/unifiedHistoricalContracts.mjs';
import * as l7 from '../src/data/historicalL7.mjs';
import * as l8 from '../src/data/historicalL8.mjs';
import reverse from '../src/data/historicalL7Reverse.mjs';
const read=n=>JSON.parse(fs.readFileSync('public/data/historical/v1/'+n));
const oi=read('geodata/index.json'),rc=read('rohgis/catalog-1930.json'),inventory=JSON.parse(fs.readFileSync('docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json')),legacy=read('admissions.json');
const model=createUnifiedHistoricalModel({ohmIndex:oi,rohgisCatalog:rc,institutionalInventory:inventory,legacyAdmissions:legacy});
const checks=[],groups={},counts={},fd=fs.openSync(process.env.MODEL2A_SCHEMA,'w');
function sample(kind,payload){fs.writeSync(fd,JSON.stringify({kind,payload})+'\n');counts[kind]=(counts[kind]??0)+1}
async function check(name,fn){try{const detail=await fn();checks.push({name,status:'PASS',detail:detail??null});}catch(e){checks.push({name,status:'FAIL',error:String(e),stack:e.stack?.slice(0,1600)});console.log('FAIL',name,String(e))}}
function verifyGraph(g,rows){
 const uniq=(xs)=>{const ids=new Set(xs.map(x=>x.id));assert.equal(ids.size,xs.length);return ids};
 const e=uniq(g.entities),v=uniq(g.versions),r=uniq(g.relationships),s=uniq(g.sources),gu=uniq(g.geometryUses);
 for(const x of g.versions){assert.ok(e.has(x.entityId),x.id+' missing entity');assert.equal(x.perspectiveId,g.scopeId);assert.equal(x.reference.legalInterval,null);for(const l of x.sourceLocators)assert.ok(s.has(l.sourceId));for(const k of x.geometryUseIds)assert.ok(gu.has(k));}
 for(const x of g.relationships){assert.ok(v.has(x.fromVersionId));if(x.toVersionId)assert.ok(v.has(x.toVersionId));assert.equal(x.perspectiveId,g.scopeId);for(const l of x.sourceLocators)assert.ok(s.has(l.sourceId));if(x.treeRole==='QUALIFIED_DIRECT_PARENT'){assert.ok(x.toVersionId);assert.ok(x.qualification.some(q=>q.axis==='membership'&&q.grade==='PASS'));}}
 for(const x of g.geometryUses){assert.ok(v.has(x.versionId));assert.ok(s.has(x.sourceId));assert.equal(x.perspectiveId,g.scopeId);}
 const direct=g.relationships.filter(x=>x.treeRole==='QUALIFIED_DIRECT_PARENT'),edges=new Map(direct.map(x=>[x.fromVersionId,x.toVersionId]));assert.equal(edges.size,direct.length);
 for(const id of edges.keys()){const seen=new Set();let k=id;while(edges.has(k)){assert.ok(!seen.has(k),'cycle');seen.add(k);k=edges.get(k)}}
 const records=g.nativeEvidence.filter(x=>x.kind==='ROW');assert.deepEqual(records.map(x=>x.payload),rows.map(x=>x.nativeRecord));
 for(const row of rows){
  const v0=g.versions.find(x=>x.id===row.version.id);assert.ok(v0);
  for(const q of row.version.qualification)assert.ok(v0.qualification.some(x=>x.axis===q.axis&&x.nativeGrade===q.nativeGrade&&x.grade===q.grade),row.version.id+' lost grade');
  for(const x of row.entityAssertions)assert.ok(e.has(x.id));for(const x of row.versionAssertions)assert.ok(v.has(x.id));
  for(const x of row.nativeRelationships)assert.ok(g.nativeEvidence.some(y=>y.kind==='RELATION'&&y.payload.id===x.id));
  assert.equal(model.mapAction(g.scopeId,row,'export'),'DENY');assert.equal(model.mapAction(g.scopeId,row,'download'),'DENY');assert.equal(model.mapAction(g.scopeId,row,'zoom'),'DENY');
 }
 for(const [kind,xs] of [['Entity',g.entities],['Version',g.versions],['Relationship',g.relationships],['Source',g.sources],['GeometryUse',g.geometryUses]])for(const x of xs)sample(kind,x);
 return {entities:e.size,versions:v.size,relationships:r.size,sources:s.size,geometryUses:gu.size,unresolved:g.unresolved.length,assertionVariants:g.assertions.length,directParents:direct.length};
}
await check('initial lazy search',()=>assert.deepEqual(model.searchIndexState(),{loaded:0,pending:0}));
await check('legacy overlaps 5 documentary only',()=>{const x=model.listLegacyOverlaps();assert.equal(x.length,5);assert.deepEqual(x.map(r=>r.nativeRecord),legacy.bridges);assert.ok(x.every(r=>!r.activeActualBridge&&!r.geometryAvailable));return {documentary:x.length,active:0}});
await check('institutional evidence exact parity',()=>{const i=model.getInstitutionalEvidence();for(const k of ['reviewGroups','versions','documentaryNodes','normativeSnapshot','relations','boundaryHolds'])assert.deepEqual(i[k],inventory[k]);assert.equal(i.versions.length,758);assert.equal(i.reviewGroups.length,697);assert.equal(i.relations.ohmRetracted.length,1);return {versions:758,reviewGroups:697,normative:41,ohmMembership:97,retracted:1}});
await check('search scope cursor and cancellation',async()=>{
 const k='L8:L8-C03',q='2002';const a=await model.search({scope:k,query:q,limit:3});assert.equal(a.results.length,3);assert.ok(a.nextCursor);assert.equal(model.searchIndexState().loaded,1);const b=await model.search({scope:k,query:q,limit:3,cursor:a.nextCursor});assert.equal(b.results.length,3);assert.notDeepEqual(a.results,b.results);const c=await model.search({scope:k,query:q,limit:6});assert.deepEqual([...a.results,...b.results],c.results);
 await assert.rejects(model.search({scope:'L8:L8-C01',query:q,cursor:a.nextCursor}));await assert.rejects(model.search({scope:k,query:'2003',cursor:a.nextCursor}));
 const ctrl=new AbortController();ctrl.abort();await assert.rejects(model.search({scope:k,query:q,signal:ctrl.signal}));
 const x=await model.search({scope:'L8:RO-HIST-COMM-2004',query:'RO-HIST-COMM-2004'});assert.equal(x.results.length,1);assert.equal(x.results[0].kind,'PERSPECTIVE_METADATA');assert.equal(x.results[0].versionId,null);
 const exact=await model.search({scope:'L8:L8-C03',query:'L8f-V00729'});assert.ok(exact.results.every(r=>r.scopeId===k));
 const g=await model.search({scope:'ALL_PUBLIC_PERSPECTIVES',query:'Alba',limit:5});assert.equal(g.results.length,5);assert.ok(g.nextCursor);const h=await model.search({scope:'ALL_PUBLIC_PERSPECTIVES',query:'Alba',limit:5,cursor:g.nextCursor});const z=await model.search({scope:'ALL_PUBLIC_PERSPECTIVES',query:'Alba',limit:10});assert.deepEqual([...g.results,...h.results],z.results);
 assert.ok(model.searchSourceObservations('ROHGIS','Alba').length>0);return {indexed:model.searchIndexState().loaded,pagination:'PASS',sourceEdition:'METADATA_ONLY'};
});
await check('paginated independent source observations and normalized card',async()=>{
 const q=await model.search({scope:'OHM_SOURCE_OBSERVATIONS',query:'ohm-r',limit:20});assert.equal(q.results.length,20);assert.ok(q.results.every(x=>x.kind==='SOURCE_OBSERVATION'&&x.perspectiveId===null&&x.sourceFamily==='OHM'));
 const b=await model.search({scope:'OHM_SOURCE_OBSERVATIONS',query:'ohm-r',limit:20,cursor:q.nextCursor});assert.equal(new Set([...q.results,...b.results].map(x=>x.nativeId)).size,40);
 const x=await model.search({scope:'ROHGIS_SOURCE_OBSERVATIONS',query:rc.versions[0].versionId,limit:1});assert.equal(x.results[0].nativeId,rc.versions[0].versionId);
 const s=await model.loadPerspective('L8:L8-C03'),r=s.rows[0],c=await model.getNormalizedCard(s.perspective.id,r.version.id);assert.equal(c.version.id,r.version.id);assert.ok(c.sources.length);assert.ok(Object.isFrozen(c));assert.equal(await model.getNormalizedCard(s.perspective.id,'absent'),null);
 return {sourceScopes:2,pagination:'PASS',normalizedCard:'PASS'};
});
for(const p of listPerspectives())await check('graph '+p.id,async()=>{
 const slice=await model.loadPerspective(p.id),g=await model.getGraph(p.id);
 const c=verifyGraph(g,[...slice.rows,...slice.normative]);sample('Perspective',getPerspective(p.id));assert.deepEqual(g.context,slice.context);assert.deepEqual(g.observations,slice.observations);assert.deepEqual(g.nativeTrees,slice.nativeTrees);
 const group=groups[p.family]??={scopes:0};group.scopes++;for(const [k,v] of Object.entries(c))group[k]=(group[k]??0)+v;
 if(p.family==='L8'){assert.equal(g.geometryUses.length,0);assert.ok(g.relationships.every(r=>r.treeRole!=='QUALIFIED_DIRECT_PARENT'))}
 return c;
});
await check('source observation graphs 704',()=>{let n=0;for(const [f,rs] of [['OHM',oi.entries],['ROHGIS',rc.versions]])for(const r of rs){const id=r.id??r.versionId,x=model.loadSourceObservation(f,id),g=model.getSourceGraph(f,id);verifyGraph(g,[x.row]);assert.deepEqual(g.nativeEvidence.find(x=>x.kind==='ROW').payload,r);n++}assert.equal(n,704);return {sources:n}});
await check('native L7 actual and reverse parity',async()=>{await l7.loadAllL7();assert.equal(l7.l7Bridge.length,9643);let f=0,r=0;for(const p of l7.l7Perspectives){const s=await model.loadPerspective('L7:'+p.id);for(const row of s.rows){const a=await model.getActualLinks(s.perspective.id,row);assert.deepEqual(a,l7.l7ActualFor(row.nativeRecord.id));f+=a.length}}
 const index=new Map();for(const b of reverse){const a=index.get(b.actualId)??[];a.push(b.versionId);index.set(b.actualId,a)}for(const [id,ids] of index){const rows=await model.getActualReverse(id);assert.deepEqual(rows.map(b=>b.versionId).sort(),ids.sort());r+=rows.length}assert.equal(f,9643);assert.equal(r,9643);return {forward:f,reverse:r}});
await check('map actions and immutable capability',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async u=>{const x=String(u);assert.ok(x.startsWith('/m2a/data/historical/v1/'));return new Response(fs.readFileSync(path.join('public',x.slice('/m2a/'.length))),{status:200})};
 let loaded=0;
 try{
  const a=model.loadSourceObservation('OHM',oi.entries[0].id),b=model.loadSourceObservation('ROHGIS',rc.versions[0].versionId);
  const c=await model.loadPerspective('L2:approx1926'),d=await model.loadPerspective('L5:1942-jan22');
  for(const [k,row] of [[a.scopeId,a.row],[b.scopeId,b.row],[c.perspective.id,c.rows[0]],[d.perspective.id,d.rows.find(x=>x.geometryUse)]]){
   const {token,feature}=await model.acquireGeometry(k,row,'/m2a/');assert.equal(feature.type,'Feature');assert.ok(Object.isFrozen(feature));loaded++;
   assert.equal(model.mapAction(k,row,'zoom',token,{activeScope:k,selectedVersionId:row.version.id}),'DELEGATE_EXISTING_GATE');
   assert.equal(model.mapAction(k,row,'zoom',token,{activeScope:'stale',selectedVersionId:row.version.id}),'DENY');
   assert.equal(model.mapAction(k,row,'zoom',token,{activeScope:k,selectedVersionId:'other'}),'DENY');
   assert.equal(model.mapAction(k,row,'zoom',{...token},{activeScope:k,selectedVersionId:row.version.id}),'DENY');
   assert.equal(model.mapAction(k,row,'hitTest',token,{activeScope:k,visibleRows:[]}),'DENY');
   assert.equal(model.mapAction(k,row,'hitTest',token,{activeScope:k,visibleRows:[row]}),'DELEGATE_EXISTING_GATE');
   assert.deepEqual(model.hitTest(k,row.geometryUse.assetId,[{row,token}]),[row]);assert.deepEqual(model.hitTest('other',row.geometryUse.assetId,[{row,token}]),[]);
   for(const action of ['highlight','export','download','rasterDelivery','vectorDelivery'])assert.equal(model.mapAction(k,row,action,token,{activeScope:k,selectedVersionId:row.version.id,visibleRows:[row]}),'DENY');
  }
  const x=(await model.loadPerspective('L8:L8-C03')).rows[0];for(const action of ['render','zoom','highlight','hitTest','export','download'])assert.equal(model.mapAction('L8:L8-C03',x,action),'DENY');await assert.rejects(model.acquireGeometry('L8:L8-C03',x,'/m2a/'));
 }finally{globalThis.fetch=old;}
 return {loaded,zoom:'native delegated',hitTest:'visible exact token only',highlight:'DENY no separate admitted style',export:'DENY',download:'DENY'};
});
fs.closeSync(fd);const report={pass:checks.filter(x=>x.status==='PASS').length,fail:checks.filter(x=>x.status==='FAIL').length,groups,schemaCounts:counts,checks};fs.writeFileSync(process.env.MODEL2A_REPORT,JSON.stringify(report,null,2));console.log(JSON.stringify({pass:report.pass,fail:report.fail,groups,schemaCounts:counts,failures:checks.filter(x=>x.status==='FAIL')},null,2));if(report.fail)process.exitCode=1;
