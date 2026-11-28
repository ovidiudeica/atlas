import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {annualGroupEvidence,groupEvidenceStatus,hasInstitutionalSlices,institutionalSlices} from '../src/data/historicalInstitutionalView.mjs';
import {buildHistoricalOhmTree} from '../src/data/historicalOhmTree.mjs';
const json=p=>JSON.parse(readFileSync(new URL('../public/data/historical/v1/'+p,import.meta.url)));
const index=json('geodata/index.json'),base=json('ohm-parentage.json'),ext=json('ohm-parentage-extensions.json');
const docs=json('documentary-parents.json'),docExt=json('documentary-parents-extensions.json');
const register={...base,links:[...base.links,...ext.links]},parents={...docs,nodes:[...docs.nodes,...docExt.nodes]};
test('HIST-UI.2.2: type slices conserve all original versions and geometry references',()=>{
 for(const [group,expected] of [['Bucovina',{duchy:3,military_district:1}],['Transilvania',{principality:2,grand_principality:2}]]){
  const rows=index.entries.filter(e=>e.sourceGroup===group);
  const slices=institutionalSlices(group,rows);
  assert.deepEqual(Object.fromEntries(slices.map(s=>[s.type,s.versions.length])),expected);
  assert.deepEqual(slices.flatMap(s=>s.versions.map(e=>e.id)).sort(),rows.map(e=>e.id).sort());
  assert.equal(new Set(slices.map(s=>s.key)).size,2);
  for(const s of slices){
   assert(s.label.ro&&s.label.en);
   assert(!Object.hasOwn(s,'geometryId')&&!Object.hasOwn(s,'parentEvidence')&&!Object.hasOwn(s,'parentId'));
   for(const e of s.versions)assert.strictEqual(e,rows.find(r=>r.id===e.id));
  }
  for(const row of rows)assert.equal(institutionalSlices(group,[row])[0].versions.length,1);
 }
 assert.equal(hasInstitutionalSlices('Principatele Unite'),false,'Numeric source levels are not distinct institutional types');
 assert.equal(hasInstitutionalSlices('Gubernia Basarabia'),false);
 assert.deepEqual(institutionalSlices('unknown',[]),[]);
 const first=index.entries.find(e=>e.sourceGroup==='Bucovina');
 assert.equal(institutionalSlices('Bucovina',[{...first,sourceType:'unknown'}])[0].type,'review');
 assert.throws(()=>institutionalSlices('Transilvania',[first]),/mismatch/);
});
test('HIST-UI.2.2: evidence remains on original source groups and exact windows',()=>{
 for(const year of [1733,1774,1786,1800,1849,1851,1860,1861,1867,1911,1918,1925,1930,1939,1942,1946]){
  const tree=buildHistoricalOhmTree(index,register,year,parents);
  const byGroup=annualGroupEvidence(register.links,year);
  for(const [group,rows] of byGroup){
   assert(rows.every(l=>l.childSourceGroup===group&&l.start<=year+'-12-31'&&l.end>=year+'-01-01'));
   assert(rows.every(l=>register.links.includes(l)&&l.sourceIdentityCertified===false&&l.boundaryCertified===false));
   if(rows.length>1)assert(tree.ambiguousAnnualParents.includes(group));
  }
  for(const l of tree.activeLinks)assert.deepEqual(byGroup.get(l.childSourceGroup),[l]);
  for(const group of ['Bucovina','Transilvania']){
   const n=tree.nodes.get(group);
   const slices=institutionalSlices(group,n.versions);
   assert(slices.every(s=>!Object.hasOwn(s,'parentEvidence')));
   if(n.parentEvidence)assert(register.links.includes(n.parentEvidence));
  }
 }
 const b=annualGroupEvidence(register.links,1861).get('Bucovina');
 assert.equal(groupEvidenceStatus(b),'documented_window');
 assert.equal(b[0].start,'1861-02-26');
 assert.equal(b[0].end,'1866-12-31');
 const x=annualGroupEvidence(register.links,1860).get('Țara Chioarului');
 assert.equal(x[0].end,'1860-12-26');
 assert.equal(annualGroupEvidence(register.links,1861).has('Țara Chioarului'),false);
 assert.equal(annualGroupEvidence(register.links,1930).has('Județe istorice/Județul Suceava'),false);
});
test('HIST-UI.2.2: multiple annual windows do not authorize a chosen parent',()=>{
 const make=(id,parent,start,end)=>({id,childSourceGroup:'test',parentSourceGroup:parent,start,end,kind:'direct_administrative_membership',evidenceStatus:'qualified_membership_only'});
 const a=make('a','p1','1860-01-01','1860-06-30'),b=make('b','p2','1860-07-01','1860-12-31');
 const rows=annualGroupEvidence([b,a,{...a,id:'retracted',evidenceStatus:'retracted'}],1860).get('test');
 assert.deepEqual(rows,[a,b]);
 assert.equal(groupEvidenceStatus(rows),'ambiguous_annual');
 assert.equal(groupEvidenceStatus([]),'unresolved');
 assert.equal(annualGroupEvidence([a,b],1861).size,0);
 assert.throws(()=>annualGroupEvidence([],999),/Invalid/);
});
