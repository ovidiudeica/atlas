import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dateBounds,temporalQuery,temporalKey,sourceMatches,sourceTemporalStatus,uniqueSourceVersion,evidenceMatches,groupEvidenceForQuery,evidenceTimeline} from '../src/data/atlasTemporal.mjs';
import {buildHistoricalOhmTree} from '../src/data/historicalOhmTree.mjs';
import {buildSupplementalTree} from '../src/data/historicalSupplemental.mjs';
import {toRohgisGeodataEntry} from '../src/data/historicalRohgis1930.mjs';
const json=p=>JSON.parse(readFileSync(new URL('../public/data/historical/v1/'+p,import.meta.url)));
const index=json('geodata/index.json'),reg=json('ohm-parentage.json'),extra=json('ohm-parentage-extensions.json'),docs=json('documentary-parents.json'),docsExtra=json('documentary-parents-extensions.json');
const register={...reg,links:[...reg.links,...extra.links]},parents={...docs,nodes:[...docs.nodes,...docsExtra.nodes]};
const supp=JSON.parse(readFileSync(new URL('../docs/historical/archive/histogis-v9.0/supplemental-index.json',import.meta.url))),rohgis=json('rohgis/catalog-1930.json');
const day=d=>temporalQuery('date',Number(d.slice(0,4)),d);
const year=y=>temporalQuery('year',y);
const all=temporalQuery('all',1835);
const entry=(start,end)=>({sourceFamily:'OHM',sourcePeriod:{start,end}});
test('ATLAS-TIME.1: civil dates preserve precision and reject invalid dates',()=>{
 assert.deepEqual(dateBounds('1860-02'),{lower:'1860-02-01',upper:'1860-02-29',precision:'month'});
 assert.equal(dateBounds('1900-02-29'),null);
 assert.equal(dateBounds('2000-02-29').precision,'day');
 assert.equal(dateBounds('1860-04-31'),null);
 assert.equal(dateBounds('1860-13'),null);
 assert.throws(()=>temporalQuery('date',1860,'1861-01-01'),/Invalid/);
 assert.throws(()=>day('1860-04-31'),/Invalid/);
 assert.equal(temporalKey(temporalQuery('all',1930)),'all');
});
test('ATLAS-TIME.1: source periods are not extrapolated; exact day respects coarse bounds',()=>{
 const e=entry('1849','1860-08');
 assert.equal(sourceTemporalStatus(e,year(1849)),'match');
 assert.equal(sourceTemporalStatus(e,day('1849-01-01')),'uncertain');
 assert.equal(sourceTemporalStatus(e,day('1850-01-01')),'match');
 assert.equal(sourceTemporalStatus(e,day('1860-08-01')),'match');
 assert.equal(sourceTemporalStatus(e,day('1860-08-02')),'uncertain');
 assert.equal(sourceTemporalStatus(e,day('1860-09-01')),'outside');
 assert.equal(sourceTemporalStatus(entry('1849',null),year(1850)),'uncertain');
 assert.equal(sourceMatches(entry('1849',null),all),true);
 assert.equal(uniqueSourceVersion([e,e],year(1850)),null);
 assert.equal(sourceMatches(entry('1850-01-01','1850-02-01'),year(1850)),true,'No arbitrary July 1 geometry cutoff');
 assert.equal(sourceMatches(entry('1850-01-01','1850-02-01'),day('1850-02-01')),true);
 assert.equal(sourceMatches(entry('1850-01-01','1850-02-01'),day('1850-02-02')),false);
});
test('ATLAS-TIME.1: exact documentary windows and all-period independence',()=>{
 for(const [d,attached] of [['1860-12-26',true],['1860-12-27',false],['1861-02-25',false],['1861-02-26',false]]){
  const q=day(d),tree=buildHistoricalOhmTree(index,register,q.year,parents,q);
  assert.equal(tree.nodes.get('Țara Chioarului').parentGroup==='Transilvania',attached);
  assert(tree.activeLinks.every(l=>evidenceMatches(l,q)));
  assert.equal(tree.parentageTimeResolution,'exact_documentary_date');
 }
 const q=day('1861-02-26');
 assert.equal(buildHistoricalOhmTree(index,register,q.year,parents,q).nodes.get('Bucovina').parentGroup,'doc:austrian-empire');
 assert.equal(buildHistoricalOhmTree(index,register,1861,parents,day('1861-02-25')).nodes.get('Bucovina').parentGroup,null);
 const forest=buildHistoricalOhmTree(index,register,1835,parents,all);
 assert.equal(forest.nodes.size,88);
 assert.equal(forest.activeLinks.length,0);
 assert.equal(forest.referenceDate,null);
 assert.equal([...forest.nodes.values()].flatMap(n=>n.versions).length,139);
 assert([...forest.nodes.values()].every(n=>!n.parentGroup&&!n.children.length));
 assert.equal(forest.documentaryNodeCount,12);
 assert.equal([...groupEvidenceForQuery(register.links,all).values()].flat().length,97);
 assert.equal(evidenceTimeline(register.links,all).length,194);
 assert(!groupEvidenceForQuery(register.links,year(1930)).has('Județe istorice/Județul Suceava'));
});
test('ATLAS-TIME.1: same eligibility for map and source trees; annual RoHGIS is not a dated daily snapshot',()=>{
 const flat=nodes=>nodes.flatMap(n=>[n,...flat(n.children)]);
 for(const q of [all,year(1869),day('1869-07-01'),year(1930),day('1930-07-01')]){
  const tree=buildHistoricalOhmTree(index,register,q.year,parents,q);
  assert.deepEqual([...tree.nodes.values()].flatMap(n=>n.activeEntries.map(e=>e.id)).sort(),index.entries.filter(e=>sourceMatches(e,q)).map(e=>e.id).sort());
  const s=buildSupplementalTree(supp,q.year,q.mode!=='all','',q);
  const rows=flat(s.flatMap(f=>f.groups.flatMap(g=>g.roots)));
  assert.deepEqual(rows.map(n=>n.entry.id).sort(),supp.entries.filter(e=>sourceMatches(e,q)).map(e=>e.id).sort());
  assert(rows.every(n=>!n.parent||q.mode!=='all'&&evidenceMatches(n.parent,q)&&!n.parent.qualifiedHistoricalParentage));
 }
 const r=toRohgisGeodataEntry(rohgis.versions[0]);
 assert(sourceMatches(r,all)&&sourceMatches(r,year(1930)));
 assert.equal(sourceTemporalStatus(r,day('1930-07-01')),'uncertain');
 assert(!sourceMatches(r,year(1929))&&!sourceMatches(r,day('1931-01-01')));
});
