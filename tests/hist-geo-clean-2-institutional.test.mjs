import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {consolidatedInstitutions,institutionForVersion,resolveInstitutionalIdentityQuery,countPrimaryCountyInstitutions} from '../src/data/historicalConsolidatedInstitutions.mjs';
import {createHistoricalNavigationProjection} from '../src/data/historicalNavigationProjection.ts';
import {projectInstitutionalContexts} from '../src/data/historicalInstitutionalContexts.mjs';
import {temporalQuery,sourceMatches} from '../src/data/atlasTemporal.mjs';
import {toRohgisGeodataEntry} from '../src/data/historicalRohgis1930.mjs';

const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const base='public/data/historical/v1/';
const inventory=read('docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json');
const ohm=read(base+'geodata/index.json').entries;
const rohgis=read(base+'rohgis/catalog-1930.json').versions;
const ohmCounties=ohm.filter(v=>v.sourceGroup.startsWith('Județe istorice/Județul '));
const roCounties=rohgis.filter(v=>v.kind==='judet');
const entries=new Map([...ohm,...rohgis.map(toRohgisGeodataEntry)].map(v=>[v.id,v]));
const all=temporalQuery('all',1930), snapshot=temporalQuery('year',1930);
const sourceIds=i=>[i.ohmVersionId,i.rohgisVersionId];
function primary(model,i){
 const matches=[...model.branches].filter(([,branch])=>branch.institution===i);
 assert.equal(matches.length,1,i.id);
 return matches[0];
}
function renderedRows(model,i,term){
 const [id,branch]=primary(model,i);
 const {shown,permitsVersion}=model.filter(term);
 return shown(id)?[...branch.versions,...(branch.rohgisVersion?[branch.rohgisVersion]:[])].filter(v=>permitsVersion(v.id)).map(v=>v.id):[];
}
test('only three individually qualified county identities reduce 90 source positions to 87',()=>{
 assert.deepEqual(consolidatedInstitutions.map(i=>i.ohmVersionId),['ohm-r2829529','ohm-r2829519','ohm-r2829528']);
 assert.equal(ohmCounties.length+roCounties.length,90);
 assert.equal(countPrimaryCountyInstitutions(ohmCounties.map(v=>v.id),roCounties.map(v=>v.versionId)),87);
 const model=createHistoricalNavigationProjection(inventory,all,entries);
 for(const i of consolidatedInstitutions)assert.deepEqual(renderedRows(model,i,i.id),sourceIds(i));
 for(const id of ['ohm-r2940721','ohm-r2943485','ohm-r2698191','ohm-r2698193','ohm-r2698192','rohgis:county:1930:suceava:version:1930','rohgis:county:1930:baia:version:1930'])
  assert.equal(institutionForVersion(id),undefined,id);
});
test('source identifiers, geometries, and separate geometry families remain intact',()=>{
 const admitted=inventory.versions.filter(v=>v.family!=='HISTOGIS');
 assert.equal(new Set(inventory.versions.map(v=>v.sourceRecord.id)).size,758);
 assert.equal(admitted.length,704);
 assert.equal(new Set(admitted.map(v=>v.sourceRecord.geometryId)).size,690);
 assert.equal(ohm.length,139);
 assert.equal(new Set(ohm.map(v=>v.geometryId)).size,125);
 assert.equal(ohmCounties.length,19);
 assert.equal(new Set(ohmCounties.map(v=>v.geometryId)).size,19);
 assert.equal(rohgis.length,565);
 assert.equal(roCounties.length,71);
 assert.equal(rohgis.length-roCounties.length,494);
 for(const v of admitted)assert.equal(entries.get(v.sourceRecord.id)?.geometryId,v.sourceRecord.geometryId);
 for(const i of consolidatedInstitutions){
  const [o,r]=sourceIds(i).map(id=>entries.get(id));
  assert.equal(o.sourceFamily,'OHM');assert.equal(r.sourceFamily,'ROHGIS');
  assert.notEqual(o.geometryId,r.geometryId);assert.notEqual(o.sourceFileSha256,r.sourceFileSha256);
  assert.equal(r.featureId,i.rohgisEntityId);
  assert.equal(i.evidence.verdict,'SAME-ENTITY');
 }
 assert.deepEqual(read(base+'admin-bridge.json').bridge,[]);
});
test('exact IDs preserve the version, bilingual names and consolidated IDs can reveal both',()=>{
 const model=createHistoricalNavigationProjection(inventory,snapshot,entries);
 const before=createHistoricalNavigationProjection(inventory,temporalQuery('year',1924),entries);
 const outside=createHistoricalNavigationProjection(inventory,temporalQuery('year',1900),entries);
 for(const i of consolidatedInstitutions){
  for(const id of sourceIds(i))assert.deepEqual(renderedRows(model,i,id),[id]);
  assert.equal(resolveInstitutionalIdentityQuery(i.rohgisEntityId).versionId,i.rohgisVersionId);
  assert.deepEqual(renderedRows(model,i,i.rohgisEntityId),[i.rohgisVersionId]);
  assert.deepEqual(renderedRows(model,i,i.id),sourceIds(i));
  assert.deepEqual(renderedRows(model,i,i.names.en.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')),sourceIds(i));
  assert.deepEqual(renderedRows(before,i,i.ohmVersionId),[i.ohmVersionId]);
  assert.deepEqual(renderedRows(before,i,i.rohgisVersionId),[]);
  assert.deepEqual(renderedRows(outside,i,i.ohmVersionId),[]);
 }
});
test('dates, administrative edges, documentary windows and normative snapshot keep their source qualifications',()=>{
 for(const time of [all,snapshot,temporalQuery('date',1930,'1930-06-15'),temporalQuery('year',1924),temporalQuery('year',1851),temporalQuery('year',1942)]){
  const model=createHistoricalNavigationProjection(inventory,time,entries);
  assert.deepEqual(model.projection,projectInstitutionalContexts(inventory,time));
  for(const i of consolidatedInstitutions){
   const entry=entries.get(i.rohgisVersionId);
   const [,branch]=primary(model,i);
   assert.equal(Boolean(branch.rohgisVersion),time.mode==='all'||time.year===1930);
   assert.equal(sourceMatches(entry,time),time.mode==='all'||time.mode==='year'&&time.year===1930);
   if(time.mode==='date')assert.equal(branch.rohgisVersion.status,'uncertain');
  }
 }
});
