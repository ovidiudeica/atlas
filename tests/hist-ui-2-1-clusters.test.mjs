import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CLUSTERS,ohmClusterHints,supplementalClusterHint,ohmRootCluster,projectHistoricalClusters} from '../src/data/historicalClusters.mjs';
import {buildHistoricalOhmTree} from '../src/data/historicalOhmTree.mjs';
import {buildSupplementalTree} from '../src/data/historicalSupplemental.mjs';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
const data='public/data/historical/v1/';
const review=family=>json('docs/historical/classification/HIST-UI.2.0-'+family+'.json');
const o=review('OHM'),h=review('HISTOGIS');
const index=json(data+'geodata/index.json'),base=json(data+'ohm-parentage.json'),extra=json(data+'ohm-parentage-extensions.json');
const parents=json(data+'documentary-parents.json'),docExtra=json(data+'documentary-parents-extensions.json');
const reg={...base,links:[...base.links,...extra.links]},docs={...parents,nodes:[...parents.nodes,...docExtra.nodes]};
const supplemental=json('docs/historical/archive/histogis-v9.0/supplemental-index.json');
const flatten=(roots,visit)=>roots.flatMap(n=>[visit(n),...flatten(n.children,visit)]);

test('HIST-UI.2.1: editorial mappings reproduce the classified source inventory',()=>{
 assert.equal(CLUSTERS.length,10);
 assert.equal(new Set(CLUSTERS.map(c=>c.id)).size,10);
 assert(CLUSTERS.every(c=>c.ro&&c.en&&!Object.hasOwn(c,'geometryId')));
 for(const e of o.entries)assert.deepEqual(ohmClusterHints(e.group),e.clusterHints);
 for(const n of o.documentary)assert.deepEqual(ohmClusterHints(n.id),[n.clusterHint]);
 for(const e of h.entries)assert.equal(supplementalClusterHint(e.id),e.clusterHint);
 assert.equal(ohmRootCluster({group:'Transilvania'}),'transylvania');
 assert.equal(ohmRootCluster({group:'unknown'}),'review');
 assert.equal(supplementalClusterHint('unknown'),'review');
 assert.equal(ohmRootCluster({group:'Comitate istorice/Comitatul Torontal'}),'review');
});

test('HIST-UI.2.1: partition temporal forests without changing edges, versions or object identity',()=>{
 for(const year of [1417,1718,1800,1835,1851,1865,1869,1911,1928,1930,1939,1942,1946,1991]){
  const tree=buildHistoricalOhmTree(index,reg,year,docs);
  const roots=Object.values(tree.roots).flat();
  const supp=buildSupplementalTree(supplemental,year,false,'');
  const clusters=projectHistoricalClusters(roots,supp);
  const projected=clusters.flatMap(c=>[...c.roots,...c.unattached]);
  const oldNodes=flatten(roots,n=>n),newNodes=flatten(projected,n=>n);
  assert.equal(oldNodes.length,newNodes.length);
  assert.equal(new Set(newNodes.map(n=>n.id)).size,newNodes.length);
  const byId=new Map(newNodes.map(n=>[n.id,n]));
  for(const n of oldNodes)assert.strictEqual(byId.get(n.id),n,'Preserve existing node and parent evidence '+n.id);
  assert.equal(newNodes.flatMap(n=>n.versions).length,139);
  for(const c of clusters){
   assert(c.unattached.every(n=>!n.parentGroup&&['counties','comitates'].includes(n.category)));
   assert(c.roots.every(n=>!n.parentGroup));
  }
  const oldSupp=flatten(supp.flatMap(f=>f.groups.flatMap(g=>g.roots)),n=>n);
  const newSupp=flatten(clusters.flatMap(c=>c.supplemental.flatMap(s=>s.group.roots)),n=>n);
  assert.equal(newSupp.length,54);
  assert.equal(new Set(newSupp.map(n=>n.entry.id)).size,54);
  const sById=new Map(newSupp.map(n=>[n.entry.id,n]));
  for(const n of oldSupp)assert.strictEqual(sById.get(n.entry.id),n,'Preserve candidate edge and source asset '+n.entry.id);
 }
});
test('HIST-UI.2.1: year and search restrictions survive projection',()=>{
 for(const [year,query] of [[1869,''],[1930,''],[1869,'Bucovina'],[1851,'Transilvania'],[1869,'no-match']]){
  const supp=buildSupplementalTree(supplemental,year,true,query);
  const clusters=projectHistoricalClusters([],supp);
  const expected=flatten(supp.flatMap(f=>f.groups.flatMap(g=>g.roots)),n=>n.entry.id).sort();
  const actual=flatten(clusters.flatMap(c=>c.supplemental.flatMap(s=>s.group.roots)),n=>n.entry.id).sort();
  assert.deepEqual(actual,expected);
  if(year===1930)assert.equal(actual.length,0);
 }
 const tree=buildHistoricalOhmTree(index,reg,1930,docs);
 const c=projectHistoricalClusters(Object.values(tree.roots).flat(),[]);
 const kingdom=c.find(x=>x.id==='romania').roots.find(n=>n.group==='Regatul României');
 assert(kingdom,'RoHGIS anchor remains in Romania cluster');
 assert.equal(kingdom.children.filter(n=>n.parentEvidence).length,15);
 assert(!kingdom.children.some(n=>n.group==='Județe istorice/Județul Suceava'));
});
