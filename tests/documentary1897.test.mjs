import test from 'node:test';
import assert from 'node:assert/strict';
import {listPerspectives,nativeQuery,resolveQuery,createHistoricalModel} from '../src/data/unifiedHistorical.mjs';
import {createUnifiedHistoricalModel} from '../src/data/unifiedHistoricalContracts.mjs';
import {temporalQuery,sourceMatches} from '../src/data/atlasTemporal.mjs';
import {toDocumentary1897Entry} from '../src/data/documentary1897.mjs';
const id='DOC1897:regatul-romaniei';
test('1897 observation graph retains documentary scope and denies geometry',async()=>{
 const model=createUnifiedHistoricalModel();
 assert.equal(listPerspectives().length,192);
 assert.equal(listPerspectives().filter(x=>x.era==='ERA-2').length,1);
 const q=nativeQuery(id);assert.equal(resolveQuery(q).id,id);
 assert.equal(resolveQuery(temporalQuery('year',1897)),null);
 const slice=await model.loadPerspective(id);assert.equal(slice.rows.length,33);
 const graph=await model.getGraph(id);
 assert.equal(graph.entities.length,33);assert.equal(graph.versions.length,33);assert.equal(graph.relationships.length,32);assert.equal(graph.geometryUses.length,0);
 assert(graph.entities.every(e=>e.kind==='UNRESOLVED_PRESENTATION_ANCHOR'&&e.qualification.every(x=>x.axis==='identity'&&x.grade==='HOLD')));
 assert(graph.versions.every(v=>v.reference.type==='YEAR'&&v.reference.year===1897&&v.reference.date===null&&v.reference.legalInterval===null&&v.geometryUseIds.length===0));
 assert(graph.relationships.every(r=>r.treeRole==='DOCUMENTARY_ASSERTION'&&r.toVersionId==='DOC1897:RO:1897'));
 const byGroup=new Map();for(const r of slice.rows){assert.equal(r.geometryUse,null);const g=r.nativeRecord.editorialGroup;if(g)byGroup.set(g,(byGroup.get(g)??0)+1);}
 assert.deepEqual(Object.fromEntries(byGroup),{Muntenia:12,Moldova:13,Oltenia:5,Dobrogea:2});
 const su=slice.rows.find(r=>r.display.ro==='Județul Suceava');assert.equal(su.nativeRecord.seatRo,'Fălticeni');
 assert.deepEqual(slice.rows.filter(r=>r.nativeRecord.administrativeRegime==='SPECIAL_DOBROGEA').map(r=>r.display.ro).sort(),['Județul Constanța','Județul Tulcea']);
 const entry=toDocumentary1897Entry(su.version.native.nativeId);assert(sourceMatches(entry,q));assert(!sourceMatches(entry,temporalQuery('year',1897)));
 const base=createHistoricalModel();const s=await base.loadPerspective(id);for(const row of s.rows){assert.equal(base.getMapDecision(id,row,'render'),'DENY');assert.deepEqual(await base.getActualLinks(id,row),[]);}
});
