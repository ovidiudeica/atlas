import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectInstitutionalContexts} from '../src/data/historicalInstitutionalContexts.mjs';
import {temporalQuery,dateBounds} from '../src/data/atlasTemporal.mjs';
import {compareHistoricalPeriods,compareHistoricalName,compareRohgisNames,createHistoricalDisplayOrder,HISTORICAL_SECTION_ORDER} from '../src/data/historicalDisplayOrder.mjs';
const inventory=JSON.parse(readFileSync(new URL('../docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json',import.meta.url),'utf8'));
const byVersion=new Map(inventory.versions.map(v=>[v.sourceRecord.id,v]));
const views=[temporalQuery('all',1835),...[1800,1851,1865,1911,1930,1939,1942,1946,1950].map(y=>temporalQuery('year',y)),...['1851-05-16','1860-12-26','1860-12-27','1930-07-01'].map(d=>temporalQuery('date',Number(d.slice(0,4)),d))];
const sameMembers=(a,b)=>assert.deepEqual([...a].sort(),[...b].sort());
test('6c: chronology, unknown ends, precision, Romanian collation and exact tie breaks',()=>{
 assert.deepEqual(HISTORICAL_SECTION_ORDER,['formations','administrative','configurations','special','documentary','references','review']);
 assert.ok(compareHistoricalPeriods({start:'1859',end:'1861'},{start:'1862',end:'1866'})<0);
 assert.ok(compareHistoricalPeriods({start:'1859',end:'1861'},{start:'1859',end:null})<0);
 assert.ok(compareHistoricalPeriods({start:'1859-01-01',end:'1861'},{start:'1859',end:'1861'})<0);
 assert.ok(compareHistoricalName('Arad','Bacău')<0);
 assert.ok(compareHistoricalName('Satu Mare','Șimleu')<0);
 assert.ok(compareRohgisNames({nameRo:'A',entityId:'a',versionId:'2'},{nameRo:'A',entityId:'b',versionId:'1'})<0);
});
test('6c: all 697 groups and 758 versions preserved across fourteen views; ordering is pure and independent of input ordering',()=>{
 for(const q of views){
  const p=projectInstitutionalContexts(inventory,q),before=JSON.stringify(p);
  const order=createHistoricalDisplayOrder(p,inventory);
  const groups=p.forest.nodes.filter(n=>n.kind==='review_group');
  assert.equal(groups.length,697);
  assert.equal(groups.flatMap(n=>n.versions).length,758);
  assert.equal(groups.filter(n=>n.versions.length>1).length,27);
  for(const n of p.forest.nodes){
   const rows=order.versions(n.versions);
   sameMembers(rows.map(v=>v.id),n.versions.map(v=>v.id));
   assert.deepEqual(rows,order.versions([...n.versions].reverse()));
   for(let j=1;j<rows.length;j++){
    const a=byVersion.get(rows[j-1].id).sourceRecord.period,b=byVersion.get(rows[j].id).sourceRecord.period;
    assert.ok((dateBounds(a.start)?.lower??'9999-12-31')<=(dateBounds(b.start)?.lower??'9999-12-31'));
    assert.ok(compareHistoricalPeriods(a,b)<=0);
   }
   for(const ids of [n.children,n.reviewRefs??[]]){
    const sorted=order.nodes(ids);
    sameMembers(sorted,ids);
    assert.deepEqual(sorted,order.nodes([...ids].reverse()));
   }
  }
  for(const c of p.contexts)for(const [section,ids] of Object.entries(c.sections)){
   const sorted=order.nodes(ids,section);
   sameMembers(sorted,ids);
   assert.deepEqual(sorted,order.nodes([...ids].reverse(),section));
  }
  assert.equal(JSON.stringify(p),before,'projection must not be mutated');
 }
});
test('6c: political chronology and administrative sibling sorting at real inventory scale',()=>{
 const p=projectInstitutionalContexts(inventory,views[0]),order=createHistoricalDisplayOrder(p,inventory);
 const nodes=new Map(p.forest.nodes.map(n=>[n.id,n]));
 const romania=p.contexts.find(c=>c.id==='romania');
 const formations=order.nodes(romania.sections.formations,'formations');
 assert.match(formations[0],/Principatele Unite/);
 assert.match(formations[1],/Regatul României/);
 const principality=nodes.get(formations[0]);
 const dates=order.versions(principality.versions).map(v=>byVersion.get(v.id).sourceRecord.period.start);
 assert.deepEqual(dates,[...dates].sort());
 const counties=romania.sections.administrative.filter(id=>nodes.get(id).family==='OHM'&&nodes.get(id).type==='county_judet');
 const names=order.nodes(counties,'administrative').map(id=>nodes.get(id).sourceKey.split('/').at(-1).replace(/^Județul /,''));
 assert.deepEqual(names,[...names].sort(compareHistoricalName));
});
