import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import projection from '../src/data/historical1922Projection.mjs';
import {documentary1922AtTime,documentary1922Groups,toDocumentary1922Entry,validate1922,isDocumentary1922Time} from '../src/data/historical1922.mjs';
import {sourceMatches,temporalQuery} from '../src/data/atlasTemporal.mjs';
import {approximate1926Entries,rec30AtTime} from '../src/data/historical1926.mjs';
import {validateRohgis1930Catalog,rohgis1930VersionsAtYear} from '../src/data/historicalRohgis1930.mjs';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const raw=fs.readFileSync(new URL('../src/data/historical1922Projection.mjs',import.meta.url),'utf8');
const input=raw.slice(raw.indexOf('export default ')+15,-2);
const all=temporalQuery('all',1922),year=temporalQuery('year',1922);
const catalog=JSON.parse(fs.readFileSync(new URL('../public/data/historical/v1/rohgis/catalog-1930.json',import.meta.url)));
const bridge=JSON.parse(fs.readFileSync(new URL('../public/data/historical/v1/admin-bridge.json',import.meta.url)));
test('L3.3 exact offline projection SHA256, 76 IDs and 152 locators',()=>{
 assert.equal(sha(input),'c395b8e241a2ce7487953d2d638a96b242ab8f5500dde71db5a1b7077111db7c');
 assert(validate1922(projection));assert.equal(sha(projection.entities.map(e=>e.id).join('\n')+'\n'),'3f052ac5923fea30021d42fbda5d513d3963a8cccd6dc0aa9d59af14c78dcd31');
 assert.deepEqual(documentary1922Groups.map(g=>[g.id,g.count,g.legalParent]),[['VR',34,false],['BU',11,false],['BA',9,false],['TR',22,false]]);
 assert.equal(projection.entities.flatMap(e=>e.sources).length,152);
 assert.deepEqual(projection.entities.filter(e=>e.reportedSeat.officialUrbanSeatCount===0).map(e=>e.name),['Văscăuți','Zastavna']);
});
test('L3.3 annual-only eligibility; zero geometry, legal interval, parent and ACTUAL',()=>{
 assert(isDocumentary1922Time(year));assert.equal(documentary1922AtTime(year).length,76);
 for(const time of [all,temporalQuery('date',1922,'1922-06-01'),...([1919,1920,1921,1923,1924,1925,1926,1930].map(y=>temporalQuery('year',y)))])assert.equal(documentary1922AtTime(time).length,0);
 for(const record of documentary1922AtTime(year)){
  const entry=toDocumentary1922Entry(record);
  assert.equal(entry.id,record.id);assert.equal(entry.geometryId,'');assert.equal(entry.geometryValidSource,false);
  assert.deepEqual(entry.sourcePeriod,{start:null,end:null,kind:'undated',sourceOnly:true});assert.equal(record.legalParentId,null);
  assert(sourceMatches(entry,year));assert(!sourceMatches(entry,all));assert(!sourceMatches(entry,temporalQuery('date',1922,'1922-01-01')));assert(!sourceMatches(entry,temporalQuery('year',1925)));
 }
 assert.deepEqual(bridge,{schema:'atlas-active-admin-historical-bridge-v1',bridge:[]});
 assert.equal(projection.actualBridge.length,0);assert.equal(projection.legalEvents.length,0);
});
test('L3.3 fail closed for unqualified geometry/identity/parent/locator/temporal assertions',()=>{
 for(const mutation of [d=>d.entities[0].geometryId='fake',d=>d.entities[0].legalParentId='fake',d=>d.entities[0].validFrom='1922-01-01',d=>d.entities[0].sources[0].pdfPage=29,d=>d.entities[0].sources[1].edition=1923,d=>d.entities[1].id=d.entities[0].id,d=>d.proposal1920Excluded=false,d=>d.actualBridge.push({}),d=>d.legalEvents.push({}),d=>d.editorial_groups.VR.legalParent=true]){
  const copy=structuredClone(projection);mutation(copy);assert.throws(()=>validate1922(copy));
 }
 assert.throws(()=>toDocumentary1922Entry({...projection.entities[0]}));
});
test('L3.3 preserves legacy counts and distinct source identities',()=>{
 assert(validateRohgis1930Catalog(catalog).ok);
 assert.equal(rohgis1930VersionsAtYear(catalog,1930).length,565);
 assert.equal(rohgis1930VersionsAtYear(catalog,1922).length,0);
 const a=approximate1926Entries(catalog);assert.equal(a.length,13);assert.equal(rec30AtTime(temporalQuery('year',1930)).length,16);
 const ids=new Set([...catalog.versions.flatMap(v=>[v.entityId,v.versionId]),...a.map(x=>x.entry.id)]);
 assert(projection.entities.every(e=>!ids.has(e.id)));
 assert(a.every(x=>!sourceMatches(x.entry,year)));
 assert.equal(rec30AtTime(year).length,0);
});
