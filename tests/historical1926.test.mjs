import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {approximate1926Entries,rec30AtTime} from '../src/data/historical1926.mjs';
import {temporalQuery,sourceMatches} from '../src/data/atlasTemporal.mjs';
import {rohgis1930VersionsAtYear} from '../src/data/historicalRohgis1930.mjs';
const catalog=JSON.parse(fs.readFileSync(new URL('../public/data/historical/v1/rohgis/catalog-1930.json',import.meta.url)));
test('1926: exactly thirteen eligible approximations, original source version and shared geometry',()=>{
 const records=approximate1926Entries(catalog);assert.equal(records.length,13);
 assert.equal(new Set(records.map(r=>r.entry.id)).size,13);
 assert.deepEqual(records.map(r=>r.version.nameRo).sort(),['Dâmbovița','Prahova','Muscel','Romanați','Olt','Câmpulung','Covurlui','Maramureș','Odorhei','Ialomița','Dolj','Satu Mare','Timiș-Torontal'].sort());
 for(const {entry,version} of records){
  assert.equal(entry.geometryId,version.geometryId);assert.equal(entry.sourcePeriod.start,version.start);
  assert.equal(entry.approximate1926.validFrom,null);assert.equal(entry.approximate1926.validTo,null);
  assert.equal(entry.approximate1926.boundaryCertified,false);
  assert.equal(entry.approximate1926.existence1926,'NOT_CERTIFIED');
  assert.equal(entry.approximate1926.membership1926,'NOT_CERTIFIED');
  assert.equal(entry.approximate1926.publication,'NOT_AUTHORIZED');
  assert(sourceMatches(entry,temporalQuery('year',1926)));
  for(const q of [temporalQuery('year',1930),temporalQuery('year',1925),temporalQuery('year',1927),temporalQuery('all',1926),temporalQuery('date',1926,'1926-01-01')])assert(!sourceMatches(entry,q));
 }
});
test('1930 catalogue unchanged; REC30 only in own observation context',()=>{
 assert.equal(rohgis1930VersionsAtYear(catalog,1926).length,0);
 assert.equal(rohgis1930VersionsAtYear(catalog,1930).length,565);
 const facts=rec30AtTime(temporalQuery('year',1930));assert.equal(facts.length,16);
 assert.equal(new Set(facts.map(f=>f.id)).size,16);
 assert(facts.every(f=>f.observedOn==='1930-12-29'&&f.nonAdditive&&f.publication==='NOT_AUTHORIZED'&&/^\d+$/.test(f.pdfPage)&&/^\d+$/.test(f.printedPage)&&f.countyLabel&&f.row&&f.sourceNote));
 assert.equal(facts.find(f=>f.id==='J04-REC-01').pdfPage,'596');
 assert.match(facts.find(f=>f.id==='CP-REC-08').sourceNote,/nu aduna la 2919/);
 for(const q of [temporalQuery('all',1930),temporalQuery('year',1926),temporalQuery('date',1930,'1930-01-01')])assert.equal(rec30AtTime(q).length,0);
 assert.equal(rec30AtTime(temporalQuery('date',1930,'1930-12-29')).length,16);
});
test('reject mismatched source geometry without fallback',()=>{
 const c=structuredClone(catalog);c.versions.find(v=>v.versionId===approximate1926Entries(catalog)[0].version.versionId).geometryId='wrong';
 assert.throws(()=>approximate1926Entries(c),/identity mismatch/);
});
