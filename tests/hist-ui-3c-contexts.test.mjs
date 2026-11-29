import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectInstitutionalContexts,INSTITUTIONAL_CONTEXTS} from '../src/data/historicalInstitutionalContexts.mjs';
import {projectInstitutionalForest} from '../src/data/historicalInstitutionalForest.mjs';
import {temporalQuery} from '../src/data/atlasTemporal.mjs';
const inventory=JSON.parse(readFileSync(new URL('../docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json',import.meta.url)));
test('3c: editorial contexts partition roots without moving or cloning qualified children',()=>{
 for(const q of [temporalQuery('all',1930),...Array.from([1718,1751,1800,1849,1851,1859,1860,1861,1918,1926,1930,1938,1943,1950],y=>temporalQuery('year',y)),temporalQuery('date',1930,'1930-01-01')]){
  const p=projectInstitutionalContexts(inventory,q), f=projectInstitutionalForest(inventory,q);
  const ids=p.contexts.flatMap(c=>Object.values(c.sections).flat());
  assert.equal(ids.length,new Set(ids).size);assert.deepEqual([...ids].sort(),f.roots);
  assert.deepEqual(p.forest,f);
  assert.equal(Object.keys(p.placement).length,f.roots.length);
  assert.deepEqual(projectInstitutionalContexts(inventory,q),p);
  assert.ok(p.contexts.every(c=>c.kind==='editorial_context'&&c.geometryId===null));
 }
});
test('3c: all-period review covers every original version exactly once',()=>{
 const p=projectInstitutionalContexts(inventory,temporalQuery('all',1930));
 assert.equal(INSTITUTIONAL_CONTEXTS.length,11);
 const ids=p.forest.nodes.filter(n=>n.kind==='review_group').flatMap(n=>n.versions.map(v=>v.id));
 assert.equal(ids.length,758);assert.equal(new Set(ids).size,758);
 assert.equal(p.forest.nodes.filter(n=>n.kind==='review_group').length,697);
 const locate=k=>p.placement[p.forest.nodes.find(n=>n.kind==='review_group'&&n.sourceKey===k).id].contextId;
 assert.equal(locate('Voivodina Sârbească și Banatul Timișan'),'review');
 assert.equal(locate('Transcarpatia'),'review');
 assert.equal(p.placement['doc:transnistria-governorate'].contextId,'special_jurisdictions');
 assert.equal(p.placement['review:HISTOGIS:histogis-v9:entity:bukowina:kingdom_type_review'].contextId,'review');
 assert.equal(p.contexts.find(c=>c.id==='transylvania').normativeRefs.length,41);
 assert.equal(p.contexts.flatMap(c=>c.normativeRefs).length,41);
});
test('3c: scope references are not qualified type edges; no topology hold promoted',()=>{
 const p=projectInstitutionalContexts(inventory,temporalQuery('year',1930));
 const nodes=new Map(p.forest.nodes.map(n=>[n.id,n]));
 for(const [id,scopes] of Object.entries(p.scopeReferences))for(const s of scopes){
  assert.equal(nodes.get(id).kind,'review_group');assert.equal(nodes.get(s).kind,'source_group_scope');
  assert.ok(nodes.get(s).reviewRefs.includes(id));
  assert.ok(!p.forest.edges.some(e=>e.child===id||e.parent===id));
 }
 assert.ok(p.forest.candidates.every(c=>!c.qualifiedDirectParent));
 assert.equal(p.contexts.flatMap(c=>c.normativeRefs).length,0);
});
