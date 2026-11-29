import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historicalNames,historicalEntryNames,historicalEntryType,historicalTypeLabel,historicalGroupName,historicalContextLabel,historicalNormativeName,HISTORICAL_TYPES,HISTORICAL_NAME_HOLDS} from '../src/data/historicalTerminology.mjs';
import {INSTITUTIONAL_CONTEXTS} from '../src/data/historicalInstitutionalContexts.mjs';
const load=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const inv=load('docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json');
const raw=inv.versions.map(v=>({family:v.family,sourceKey:v.sourceKey,type:v.sourceRecord.proposedType,original:v.sourceRecord.sourceName}));
const byId=new Map(inv.versions.map(v=>[v.sourceRecord.id,v]));
test('HIST-UI.5: all 758 reviewed source versions have bilingual presentation and localized types, original inventory untouched',()=>{
 const before=JSON.stringify(inv);
 assert.equal(raw.length,758);
 for(const row of raw){const names=historicalNames(row);assert.ok(names.ro.trim()&&names.en.trim());assert.ok(Object.hasOwn(HISTORICAL_TYPES,row.type));assert.ok(historicalTypeLabel(row.type,'ro')&&historicalTypeLabel(row.type,'en'));}
 assert.equal(JSON.stringify(inv),before);
});
test('HIST-UI.5: exact source-version identity joins and tree/card terminology agree',()=>{
 const entries=[...load('public/data/historical/v1/geodata/index.json').entries,...load('docs/historical/archive/histogis-v9.0/supplemental-index.json').entries];
 assert.equal(entries.length,193);
 for(const e of entries){
  const r=byId.get(e.id);assert.ok(r,e.id);
  assert.equal(e.geometryId,r.sourceRecord.geometryId,e.id);
  assert.equal(historicalEntryType(e),r.sourceRecord.proposedType,e.id);
  assert.deepEqual(historicalEntryNames(e),historicalNames({family:r.family,sourceKey:r.sourceKey,type:r.sourceRecord.proposedType,original:r.sourceRecord.sourceName}),e.id);
 }
 const roh=load('public/data/historical/v1/rohgis/catalog-1930.json');
 assert.equal(roh.versions.length,565);
 for(const v of roh.versions){
  const r=byId.get(v.versionId);assert.ok(r,v.versionId);assert.equal(r.sourceRecord.geometryId,v.geometryId);
  assert.deepEqual(historicalNames({family:'ROHGIS',sourceKey:r.sourceKey,type:r.sourceRecord.proposedType,original:r.sourceRecord.sourceName}),{ro:v.nameRo,en:v.nameRo});
 }
});
test('HIST-UI.5: repair English, Cyrillic and Hungarian descriptor leakage without rewriting originals',()=>{
 const get=id=>{const v=byId.get(id);return historicalNames({family:v.family,sourceKey:v.sourceKey,type:v.sourceRecord.proposedType,original:v.sourceRecord.sourceName});};
 for(const id of ['ohm-r2692354','ohm-r2746400']){assert.deepEqual(get(id),{ro:'Principatele Unite',en:'United Romanian Principalities'});assert.equal(byId.get(id).sourceRecord.sourceName.ro,'United Romanian Principalities');}
 assert.equal(get('ohm-r2960608').ro,'Regiunea Akkerman');
 assert.equal(get('ohm-r2829223').ro,'Comitatul Arad');
 assert.equal(get('ohm-r2698191').en,'Jugastru County');
 assert.equal(get('histogis-v9:version:11361').ro,'Rădăuți');
 assert.equal(get('histogis-v9:version:9970').ro,'Ducatul Bucovinei');
 assert.equal(get('histogis-v9:version:9936').ro,'Bucovina (tip în revizuire)');
 assert.notEqual(get('ohm-r2684081').ro,get('ohm-r2746380').ro);
 assert.notEqual(get('ohm-r2690518').ro,get('ohm-r2829384').ro);
});
test('HIST-UI.5: all 11 contexts and documentary labels remain keyed; unresolved toponyms retain original form',()=>{
 assert.equal(INSTITUTIONAL_CONTEXTS.length,11);
 for(const c of INSTITUTIONAL_CONTEXTS){assert.ok(historicalContextLabel(c.id,'ro'));assert.ok(historicalContextLabel(c.id,'en'));}
 for(const d of inv.documentaryNodes){assert.equal(historicalGroupName(d.id,'ro'),d.names.ro);assert.equal(historicalGroupName(d.id,'en'),d.names.en);assert.ok(Object.hasOwn(HISTORICAL_TYPES,d.kind));}
 assert.equal(inv.normativeSnapshot.nodes.length,41);
 for(const n of inv.normativeSnapshot.nodes){assert.ok(historicalNormativeName(n.name,'ro'));assert.equal(historicalNormativeName(n.name,'en'),n.name);assert.ok(Object.hasOwn(HISTORICAL_TYPES,n.kind));}
 for(const n of HISTORICAL_NAME_HOLDS)assert.equal(historicalNormativeName(n,'ro'),n);
});
