
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historicalCardPeriodLabel} from '../src/data/historicalPresentation.ts';
import {projectInstitutionalContexts} from '../src/data/historicalInstitutionalContexts.mjs';
import {sourceMatches,temporalQuery} from '../src/data/atlasTemporal.mjs';
import {toRohgisGeodataEntry} from '../src/data/historicalRohgis1930.mjs';

const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const root='public/data/historical/v1/';
const history=json('docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json');

test('Historical card dates distinguish evidence windows, exact precision, unknown endpoints and map snapshots',()=>{
 const record=(sourceFamily,sourcePeriod)=>({sourceFamily,sourcePeriod});
 for(const lang of ['ro','en']){
  assert.equal(historicalCardPeriodLabel(record('DOCUMENTARY',{start:null,end:null}),lang),undefined);
  assert.doesNotMatch(historicalCardPeriodLabel(record('OHM',{start:null,end:null}),lang),/\?/);
 }
 const uncertain=history.versions.filter(v=>v.family==='OHM'&&v.sourceRecord.period.end===null);
 assert.equal(uncertain.length,13);
 for(const v of uncertain){
  const period=v.sourceRecord.period;
  const entry=record(v.family,period);
  assert.match(historicalCardPeriodLabel(entry,'ro'),/necunoscut/);
  assert.match(historicalCardPeriodLabel(entry,'en'),/unknown/);
  assert.ok(historicalCardPeriodLabel(entry,'ro').includes(period.start));
 }
 assert.match(historicalCardPeriodLabel(record('OHM',{start:'1851-05-16',end:'1852-11'}),'en'),/1851-05-16 — 1852-11/);
 assert.match(historicalCardPeriodLabel(record('ROHGIS',{kind:'snapshot',start:'1930-01-01',end:'1930-12-31'}),'en'),/Cartographic snapshot · 1930/);
});

test('The 1851 and 1930 shortcuts address existing projections with independent evidence scope',()=>{
 const forest=q=>projectInstitutionalContexts(history,q).forest;
 assert.equal(forest(temporalQuery('all',1835)).nodes.length,774);
 assert.equal(forest(temporalQuery('year',1851)).normativeNodes.length,41);
 for(const [day,expected] of [['1851-05-15',0],['1851-05-16',41],['1851-05-17',0]]){
  assert.equal(forest(temporalQuery('date',1851,day)).normativeNodes.length,expected);
 }
 const rohgis=json(root+'rohgis/catalog-1930.json').versions;
 assert.equal(rohgis.filter(v=>v.kind==='judet').length,71);
 assert.equal(rohgis.filter(v=>v.kind==='plasa').length,322);
 assert.equal(rohgis.filter(v=>v.kind==='urban_unit').length,172);
 const pecica=rohgis.find(v=>v.versionId==='rohgis:plasa:1930:427:version:1930');
 assert.equal(rohgis.find(v=>v.entityId===pecica.parentId).nameRo,'Arad');
 assert.ok(sourceMatches(toRohgisGeodataEntry(pecica),temporalQuery('year',1930)));
 assert.ok(!sourceMatches(toRohgisGeodataEntry(pecica),temporalQuery('date',1930,'1930-06-15')));
});

test('Documentary parent citations and HistoGIS candidate relations retain their source statuses',()=>{
 const nodes=['documentary-parents.json','documentary-parents-extensions.json'].flatMap(file=>json(root+file).nodes);
 assert.equal(new Set(nodes.map(n=>n.id)).size,12);
 assert.ok(nodes.every(n=>n.noLegalBoundaryCertification&&n.geometryId===null&&n.evidence.every(e=>e.url&&e.detail)&&
  n.documentedWindows.every(w=>w.dateStatus==='EVIDENCE_SCOPE_NOT_INSTITUTIONAL_BIRTH_OR_DEATH')));
 assert.equal(history.relations.histogisSource.length,52);
 assert.ok(history.relations.histogisSource.every(x=>x.sourceOnly&&!x.qualifiedHistoricalParentage));
});
