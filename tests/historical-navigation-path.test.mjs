import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectInstitutionalContexts} from '../src/data/historicalInstitutionalContexts.mjs';
import {temporalQuery} from '../src/data/atlasTemporal.mjs';
import {historicalNavigationPath} from '../src/data/historicalNavigationPath.mjs';
const inventory=JSON.parse(readFileSync(new URL('../docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json',import.meta.url),'utf8'));
const views=[temporalQuery('all',1835),...[1800,1851,1865,1911,1930,1939,1942,1946,1950].map(y=>temporalQuery('year',y)),...['1851-05-16','1860-12-26','1860-12-27','1930-07-01'].map(d=>temporalQuery('date',Number(d.slice(0,4)),d))];
test('6d: every rendered forest node has an exact path through structural ancestors only',()=>{
 for(const q of views){
  const p=projectInstitutionalContexts(inventory,q),before=JSON.stringify(p);
  const nodes=new Map(p.forest.nodes.map(n=>[n.id,n]));
  for(const n of nodes.values()){
   const route=historicalNavigationPath(p,n.id);
   if(n.family==='ROHGIS'){assert.equal(route,null);continue;}
   assert.ok(route,n.id);
   assert.equal(route.nodeIds.at(-1),n.id);
   const root=route.nodeIds[0],placement=p.placement[root];
   assert.equal(route.contextId,placement.contextId);
   assert.equal(route.section,nodes.get(root).kind==='source_group_scope'?'references':placement.section);
   for(let j=1;j<route.nodeIds.length;j++)assert.ok(nodes.get(route.nodeIds[j-1]).children.includes(route.nodeIds[j]));
   assert.equal(new Set(route.nodeIds).size,route.nodeIds.length);
  }
  assert.equal(historicalNavigationPath(p,'missing'),null);
  assert.equal(JSON.stringify(p),before);
 }
});
test('6d: exact multi-ancestor paths and reference targets remain distinct',()=>{
 const p=projectInstitutionalContexts(inventory,temporalQuery('year',1800));
 assert.deepEqual(historicalNavigationPath(p,'scope:OHM:Districtul Bucovina'),{contextId:'habsburg',section:'documentary',nodeIds:['doc:habsburg-monarchy','doc:galicia-lodomeria','scope:OHM:Districtul Bucovina']});
 assert.deepEqual(historicalNavigationPath(p,'review:OHM:Districtul Bucovina').nodeIds,['review:OHM:Districtul Bucovina']);
 assert.ok(p.scopeReferences['review:OHM:Districtul Bucovina'].includes('scope:OHM:Districtul Bucovina'));
 const all=projectInstitutionalContexts(inventory,temporalQuery('all',1800));
 assert.deepEqual(historicalNavigationPath(all,'scope:OHM:Districtul Bucovina').nodeIds,['scope:OHM:Districtul Bucovina']);
});
