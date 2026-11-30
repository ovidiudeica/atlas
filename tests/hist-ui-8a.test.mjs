import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHistoricalNavigationProjection} from '../src/data/historicalNavigationProjection.ts';
import {historicalMapGroups,historicalPeriodLabel,historicalTypeInTitle,historicalVersionPerspective} from '../src/data/historicalPresentation.ts';
import {sourceMatches,temporalQuery} from '../src/data/atlasTemporal.mjs';
import {toRohgisGeodataEntry} from '../src/data/historicalRohgis1930.mjs';

const read=(p)=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const base='public/data/historical/v1/';
const inventory=read('docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json');
const ohm=read(base+'geodata/index.json').entries;
const rohgis=read(base+'rohgis/catalog-1930.json').versions;
const entries=new Map([...ohm,...rohgis.map(toRohgisGeodataEntry)].map(record=>[record.id,record]));
const all=temporalQuery('all',1930);
const yearly=year=>temporalQuery('year',year);
const exact='ohm-r2692354', adjacent='ohm-r2746400';
const direct=(id,time)=>{
 const m=createHistoricalNavigationProjection(inventory,time,entries),f=m.filter(id);
 return [...m.branches].flatMap(([key,b])=>f.shown(key)?
  b.versions.filter(v=>f.permitsVersion(v.id)).map(v=>v.id):[]);
};

test('P1-01 exact historical search never substitutes an adjacent version, while names retain overlap',()=>{
 assert.deepEqual(direct(exact,yearly(1865)),[]);
 assert.deepEqual(direct(exact,yearly(1879)),[exact]);
 const common=temporalQuery('date',1878,'1878-07-13');
 assert.deepEqual(new Set(direct('united romanian principalities',common)),new Set([exact,adjacent]));
 assert.deepEqual(historicalVersionPerspective('OHM',entries.get(exact).sourcePeriod),yearly(1878));
 assert.equal(historicalVersionPerspective('OHM',{start:'1859',end:null}).mode,'all');
 assert.deepEqual(historicalVersionPerspective('ROHGIS',{start:'1930',end:'1930'}),yearly(1930));
});

test('P1-02 map groups use the exact time, admitted loaded shapes and the card-only selection',()=>{
 const entry=entries.get(adjacent), feature={id:entry.id};
 assert.equal(historicalMapGroups([{entry,feature}],null,yearly(1865)).size,1);
 assert.equal(historicalMapGroups([{entry,feature}],null,yearly(1930)).size,0);
 assert.equal(historicalMapGroups([], {entry},yearly(1865)).size,0);
 assert.equal(historicalMapGroups([], {entry,feature},yearly(1865)).size,1);
});

test('P1-06 a shared Torontal geometry sorts options stably while three consolidated pairs retain separate shapes',()=>{
 const pair=['ohm-r2747307','ohm-r2747308'].map(id=>({entry:entries.get(id),feature:{id}}));
 assert.equal(pair[0].entry.geometryId,pair[1].entry.geometryId);
 for(const order of [pair,[...pair].reverse()]){
  const groups=historicalMapGroups(order,null,all);
  assert.equal(groups.size,1);
  assert.deepEqual([...groups.values()][0].map(r=>r.entry.id),pair.map(r=>r.entry.id));
 }
 for(const [ohmId,county] of [['ohm-r2829529','arad'],['ohm-r2829519','maramures'],['ohm-r2829528','timis-torontal']]){
  const ids=[ohmId,'rohgis:county:1930:'+county+':version:1930'];
  const records=ids.map(id=>({entry:entries.get(id),feature:{id}}));
  for(const order of [records,[...records].reverse()])assert.equal(historicalMapGroups(order,null,yearly(1930)).size,2);
 }
});

test('P2-02 precision and P2-06 redundant types preserve data and source qualification',()=>{
 assert.equal(historicalPeriodLabel({start:'1878-07-13',end:'1881'},'ro'),'1878-07-13 — 1881');
 assert.equal(historicalPeriodLabel({start:'1920-06',end:null},'en'),'1920-06 — unknown');
 assert.equal(historicalPeriodLabel({start:null,end:'1950'},'ro'),'necunoscut — 1950');
 assert.equal(historicalTypeInTitle('Județul Arad','county_judet','ro'),true);
 assert.equal(historicalTypeInTitle('United Romanian Principalities','united_principalities','en'),true);
 assert.equal(historicalTypeInTitle('Regatul României','county_judet','ro'),false);
 assert.equal(sourceMatches(entries.get('rohgis:county:1930:alba:version:1930'),temporalQuery('date',1930,'1930-06-15')),false);
});
