import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {rankSearchFields,actualSearchFields,makeSearchRecord,searchAtlas} from '../src/data/atlasInterop.mjs';
import {createUnifiedHistoricalModel,listPerspectives} from '../src/data/unifiedHistoricalContracts.mjs';
const json=async p=>JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'));
test('ATLAS-SEARCH-INTEROP: common relevance and scope are independent of identity',()=>{
 const names=['Alba'];const fields={ids:['osm-r1'],names,aliases:['Alba veche'],terms:['Comuna Balta Alba']};
 assert.equal(rankSearchFields(fields,'osm-r1'),0);
 assert.equal(rankSearchFields(fields,'ALBĂ'),1);
 assert.equal(rankSearchFields(fields,'Alba veche'),2);
 assert.equal(rankSearchFields(fields,'Alb'),3);
 assert.equal(rankSearchFields(fields,'Balta Alba'),4);
 assert.equal(rankSearchFields(fields,'no-match'),null);
 const a=makeSearchRecord({module:'historical',id:'same',scope:'L5:A',kind:'VERSION',names:{ro:'Alba',en:'Alba'},family:'L5'});
 const b=makeSearchRecord({module:'historical',id:'same',scope:'L5:B',kind:'VERSION',names:{ro:'Alba',en:'Alba'},family:'L5'});
 assert.notEqual(a.key,b.key);assert.equal(searchAtlas([a,b],'Alba').total,2);
});
test('ATLAS-SEARCH-INTEROP: exact Alba precedes partial and historical alias matches',async()=>{
 const catalog=JSON.parse(gunzipSync(await readFile(new URL('../public/data/phase4/catalog.json.gz',import.meta.url)))).entities;
 const records=catalog.map(n=>makeSearchRecord({module:'administrative',id:n.id,names:{ro:n.shortName.ro,en:n.shortName.en},family:'ACTUAL',rankFields:actualSearchFields(n,[n.name,n.officialName,...Object.values(n.sourceTags??{})].join(' '))}));
 const result=searchAtlas(records,'Alba');
 assert.equal(result.rows[0].names.ro,'Alba');assert.equal(result.rows[0].module,'administrative');
});
test('ATLAS-SEARCH-INTEROP: ranked global exact ID and every perspective family; no geometry admission',async()=>{
 const oi=await json('public/data/historical/v1/geodata/index.json'),rc=await json('public/data/historical/v1/rohgis/catalog-1930.json'),inv=await json('docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json');
 const model=createUnifiedHistoricalModel({ohmIndex:oi,rohgisCatalog:rc,institutionalInventory:inv});
 const all=listPerspectives();assert.equal(all.length,192);
 const id='l5-county-hunedoara@1942-jan22';
 const hit=await model.searchRanked({query:id});
 assert(hit.rows.some(r=>r.rank===0&&r.hit.nativeId===id&&r.hit.perspectiveId==='L5:1942-jan22'));
 assert.equal(model.searchIndexState().loaded,192);
 const samples=[];
 for(const family of ['L1','L2','L3','L4','L5','L6','L7','L8','DOC1897','ROHGIS']){
  let selected;
  for(const view of all.filter(v=>v.family===family)){
   const slice=await model.loadPerspective(view.id);
   const row=family==='L1'?slice.normative[0]:slice.rows[0];
   if(row){selected={view,row};break}
  }
  assert(selected,family);const {view,row}=selected;
  const q=row.version.native.nativeId, result=await model.searchRanked({query:q,family});
  assert(result.rows.some(r=>r.rank===0&&r.hit.versionId===row.version.id&&r.hit.scopeId===view.id),family+' '+q);
  assert(result.rows.every(r=>r.family===family));
  assert.equal(model.mapAction(view.id,row,'export'),'DENY');
  samples.push({family,scope:view.id,id:q});
 }
 for(const [family,id] of [['OHM',oi.entries[0].id],['ROHGIS',rc.versions[0].versionId]])assert(model.searchSourceObservations(family,id).some(x=>x.nativeId===id));
 const shared=await model.loadPerspective('L5:1950-sep08'),sharedRow=shared.rows.find(r=>r.version.native.family==='L6');assert(sharedRow);
 const common=await model.searchRanked({query:sharedRow.version.native.nativeId,family:'L6'});
 assert(common.rows.some(r=>r.family==='L6'&&r.hit.scopeId==='L5:1950-sep08'&&r.hit.versionId===sharedRow.version.id));
 const g=await model.searchRanked({query:'L8:RO-HIST-COMM-2004',family:'L8'});
 assert(g.rows.some(r=>r.rank===0&&r.hit.kind==='PERSPECTIVE_METADATA'&&r.hit.scopeId==='L8:RO-HIST-COMM-2004'&&!r.hit.versionId));
 const ctrl=new AbortController();ctrl.abort();await assert.rejects(()=>model.searchRanked({query:'Alba',signal:ctrl.signal}),{name:'AbortError'});
 console.log('ATLAS SEARCH FAMILY MATRIX',JSON.stringify(samples));
});
