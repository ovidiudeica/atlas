import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {projectInstitutionalForest} from '../src/data/historicalInstitutionalForest.mjs';
import {temporalQuery} from '../src/data/atlasTemporal.mjs';
const j=JSON.parse(readFileSync(new URL('../docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json',import.meta.url)));
const q=(mode,year=1930,date=null)=>temporalQuery(mode,year,date);
const project=(mode,year,date)=>projectInstitutionalForest(j,q(mode,year,date));
test('3a.1b: complete reproducible audit including SHA256',()=>{
 const out=execFileSync(process.execPath,['scripts/audit/validate-hist-ui-3a-1.mjs'],{encoding:'utf8'});
 assert.equal(JSON.parse(out).status,'PASS');
 assert.equal(JSON.parse(out).checks.length,25);
});
test('3b: lossless all-period inventory, no simultaneous qualified hierarchy',()=>{
 const p=project('all',1930);
 const groups=p.nodes.filter(n=>n.kind==='review_group');
 assert.equal(groups.length,697);
 const ids=groups.flatMap(n=>n.versions.map(v=>v.id));
 assert.equal(ids.length,758);assert.equal(new Set(ids).size,758);
 assert.equal(p.edges.length,0);
 assert.equal(p.documentaryWindows.length,97);
 assert.equal(p.nodes.filter(n=>n.kind==='documentary').length,12);
 assert.equal(p.normativeNodes.length,41);
 assert.equal(p.candidates.filter(c=>c.kind==='rohgis_snapshot_reference').length,565);
 assert.equal(p.candidates.filter(c=>c.kind==='histogis_source_reference').length,52);
 assert.equal(p.candidates.filter(c=>c.topologyHold).length,8);
 assert.ok(p.candidates.every(c=>c.qualifiedDirectParent===false));
});
test('3b: source references and geometry eligibility remain independent',()=>{
 const annual=project('year',1930),exact=project('date',1930,'1930-01-01'),outside=project('year',1931);
 for(const p of [annual,exact])assert.equal(p.candidates.filter(c=>c.kind==='rohgis_snapshot_reference').length,565);
 assert.ok(annual.nodes.filter(n=>n.family==='ROHGIS'&&n.kind==='review_group').every(n=>n.versions.every(v=>v.status==='match')));
 assert.ok(exact.nodes.filter(n=>n.family==='ROHGIS'&&n.kind==='review_group').every(n=>n.versions.every(v=>v.status==='uncertain')));
 assert.equal(outside.candidates.filter(c=>c.kind==='rohgis_snapshot_reference').length,0);
});
test('3b: normative snapshot is not effective administration',()=>{
 const at=project('date',1851,'1851-05-16');
 assert.equal(at.normativeNodes.length,41);
 assert.ok(at.normativeNodes.every(n=>n.geometryId===null&&!n.qualifiedDirectParent&&!n.activeAdministrationVerified));
 assert.equal(project('date',1851,'1851-05-17').normativeNodes.length,0);
});
test('3b: qualified graph is acyclic and retractions never reappear',()=>{
 const retracted=new Set(j.relations.ohmRetracted.map(l=>l.id));
 for(const year of [1718,1751,1800,1849,1851,1859,1860,1861,1866,1918,1926,1930,1938,1940,1943,1950]){
  const p=project('year',year),parents=new Map();
  for(const e of p.edges){assert.ok(!retracted.has(e.link.id));assert.equal(e.kind,'qualified_group_membership');assert.ok(!parents.has(e.child));parents.set(e.child,e.parent);}
  for(const n of parents.keys()){const seen=new Set();let x=n;while(parents.has(x)){assert.ok(!seen.has(x));seen.add(x);x=parents.get(x);}}
  assert.equal(new Set(p.nodes.map(n=>n.id)).size,p.nodes.length);
  assert.equal(p.roots.length+p.edges.length,p.nodes.length);
 }
});
test('3b: ambiguous parent windows and cycles fail closed',()=>{
 const a=structuredClone(j);
 const base={start:'1930-01-01',end:'1930-12-31',kind:'direct_administrative_membership',evidenceStatus:'qualified_membership_only'};
 a.relations.ohmGroupMembership=[{...base,id:'a',child:'doc:ussr',parent:'doc:russian-empire'},{...base,id:'b',child:'doc:ussr',parent:'doc:czechoslovakia'}];
 let p=projectInstitutionalForest(a,q('year'));
 assert.equal(p.edges.length,0);assert.equal(p.ambiguous.length,1);
 a.relations.ohmGroupMembership=[{...base,id:'a',child:'doc:ussr',parent:'doc:russian-empire'},{...base,id:'b',child:'doc:russian-empire',parent:'doc:ussr'}];
 p=projectInstitutionalForest(a,q('year'));
 assert.equal(p.edges.length,0);assert.equal(p.ambiguous.filter(x=>x.reason==='cycle').length,2);
});
