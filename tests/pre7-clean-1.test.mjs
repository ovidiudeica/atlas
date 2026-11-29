import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {historicalGeometryAvailability,HISTORICAL_GEOMETRY_FAMILIES} from '../src/data/historicalGeometryAdmission.mjs';
import {validateHistoricalAdminBridge} from '../src/data/historicalAdminBridge.mjs';
import {toRohgisGeodataEntry} from '../src/data/historicalRohgis1930.mjs';
const root=new URL('../',import.meta.url);
const bytes=p=>readFileSync(new URL(p,root));
const json=p=>JSON.parse(bytes(p));
const gitBlob=p=>{const b=bytes(p);return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const archive='docs/historical/archive/histogis-v9.0/',pub='public/data/historical/v1/';
const pilot=json(archive+'pilot-catalog.json'),supp=json(archive+'supplemental-index.json');
const ohm=json(pub+'geodata/index.json'),roh=json(pub+'rohgis/catalog-1930.json');
const inv=json('docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json');
test('PRE7-CLEAN.1: immutable source registers relocated byte-for-byte and excluded from public files',()=>{
 assert.equal(gitBlob(archive+'pilot-catalog.json'),'07f31853ae4e3d2e6c3a74551cfc7f379fd4cac0');
 assert.equal(gitBlob(archive+'supplemental-index.json'),'9098784476402638b0a54fcc49f78ef59854cabd');
 assert.equal(pilot.geometries.length,53);assert.equal(supp.entries.length,54);
 for(const p of ['catalog.json','supplemental/index.json','supplemental/histogis-v9-regional.geojson'])assert.equal(existsSync(new URL(pub+p,root)),false,p);
});
test('PRE7-CLEAN.1: all 758 review versions map to active availability without using archival geometry claims',()=>{
 const entries=[...ohm.entries,...roh.versions.map(toRohgisGeodataEntry)],byId=new Map(entries.map(e=>[e.id,e]));
 assert.equal(byId.size,704);
 const available=[],withdrawn=[];
 for(const v of inv.versions){
  const id=v.sourceRecord.id,state=historicalGeometryAvailability(v.family,byId.get(id));
  if(v.family==='HISTOGIS'){
   assert.deepEqual(state,{status:'withdrawn',geometryId:null},id);
   const fake={sourceFamily:'HISTOGIS',geometryId:v.sourceRecord.geometryId};
   assert.deepEqual(historicalGeometryAvailability(v.family,fake),state);
   withdrawn.push(id);
  }else{
   assert.deepEqual(state,{status:'available',geometryId:v.sourceRecord.geometryId},id);
   available.push(state.geometryId);
  }
 }
 assert.equal(withdrawn.length,54);assert.equal(available.length,704);assert.equal(new Set(available).size,690);
 assert.deepEqual(HISTORICAL_GEOMETRY_FAMILIES,['OHM','ROHGIS']);
 assert.deepEqual(historicalGeometryAvailability('OHM',null),{status:'unavailable',geometryId:null});
 assert.deepEqual(historicalGeometryAvailability('OHM',{sourceFamily:'ROHGIS',geometryId:'x'}),{status:'unavailable',geometryId:null});
 assert.deepEqual(historicalGeometryAvailability('OTHER',{sourceFamily:'OTHER',geometryId:'x'}),{status:'not_admitted',geometryId:null});
});
test('PRE7-CLEAN.1: active bridge has no invented identities or inherited geometry declarations',()=>{
 const active=json(pub+'admin-bridge.json');
 assert.deepEqual(active,{schema:'atlas-active-admin-historical-bridge-v1',bridge:[]});
 assert.deepEqual(active.bridge,pilot.bridge);
 assert.ok(validateHistoricalAdminBridge(active.bridge,{actualIds:[],historicalEntityIds:roh.versions.map(v=>v.entityId),historicalVersionIds:[...ohm.entries.map(v=>v.id),...roh.versions.map(v=>v.versionId)],actualSnapshotDate:'2026-10-05'}).ok);
});
test('PRE7-CLEAN.1: live browser and interop do not consume the archived source or inactive supplemental adapter',()=>{
 const browser=bytes('src/components/HistoricalGeodataBrowser.tsx').toString(),nav=bytes('src/components/HistoricalInstitutionalNavigation.tsx').toString(),interop=bytes('src/components/AtlasInteropPanel.tsx').toString();
 assert.doesNotMatch(browser,/historicalSupplemental|selectSupplemental|toggleSupplemental|renderSupplemental|supplementalRelation|sourceAdapter/);
 assert.doesNotMatch(nav,/historicalSupplemental/);
 assert.match(nav,/historicalGeometryAvailability/);
 assert.match(interop,/read\('admin-bridge\.json'\)/);
 assert.doesNotMatch(interop,/read\('catalog\.json'\)|historicalSupplemental/);
});
