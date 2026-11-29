import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectInstitutionalContexts} from '../src/data/historicalInstitutionalContexts.mjs';
import {temporalQuery} from '../src/data/atlasTemporal.mjs';
import {historicalNames,historicalTypeLabel} from '../src/data/historicalTerminology.mjs';
import {foldHistoricalSearch as fold,createHistoricalSearchIndex,matchesNormativeBranch,matchesRohgisSearch} from '../src/data/historicalSearch.mjs';
const inventory=JSON.parse(readFileSync(new URL('../docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json',import.meta.url),'utf8'));
test('6f.1: bilingual names, source IDs and proposed types indexed for every historical version',()=>{
 const p=projectInstitutionalContexts(inventory,temporalQuery('all',1835)),before=JSON.stringify(p),index=createHistoricalSearchIndex(p,inventory);
 for(const r of inventory.versions){
  const s=r.sourceRecord,n=historicalNames({family:r.family,sourceKey:r.sourceKey,type:s.proposedType,original:s.sourceName});
  for(const word of [s.id,n.ro,n.en,historicalTypeLabel(s.proposedType,'ro'),historicalTypeLabel(s.proposedType,'en'),...(typeof s.sourceName==='string'?[s.sourceName]:[s.sourceName.ro,s.sourceName.en])].filter(Boolean))assert.ok(index.matches(r.reviewKey,fold(word)),r.reviewKey+' '+word);
 }
 for(const n of p.forest.nodes.filter(n=>n.kind==='documentary'))for(const name of Object.values(n.record.names))assert.ok(index.matches(n.id,fold(name)),n.id);
 for(const c of p.contexts)for(const id of Object.values(c.sections).flat())for(const alias of [c.ro,c.en])assert.ok(index.matches(id,fold(alias)),id);
 assert.equal(JSON.stringify(p),before);
 assert.ok(index.matches('doc:czechoslovakia',fold('Cehoslovacia')));
 assert.ok(index.matches('doc:habsburg-monarchy',fold('Monarhia Habsburgică')));
 assert.ok(index.matches('doc:habsburg-monarchy',fold('Habsburg Monarchy')));
 assert.equal(index.matches('doc:habsburg-monarchy',fold('Cehoslovacia')),false);
});
test('6f.1: normative aliases and type names, with snapshot kept separate',()=>{
 const nodes=inventory.normativeSnapshot.nodes,root=nodes.find(n=>n.kind==='kreis'&&n.name==='Hermannstadt'),children=nodes.filter(n=>n.parentId===root.id);
 for(const q of ['Hermannstadt','Sibiu','Circumscripție (Kreis)','Circle (Kreis)','District politic','Political district','Normative structure of 16 May 1851'])assert.ok(matchesNormativeBranch(root,children,fold(q)),q);
 assert.equal(matchesNormativeBranch(root,children,fold('Cehoslovacia')),false);
});
test('6f.1: RoHGIS type search and exact source names without treating all urban units as a single subtype',()=>{
 const county={kind:'judet',nameRo:'Arad',entityId:'a',versionId:'a:1930',start:'1930-01-01',end:'1930-12-31'};
 const town={...county,kind:'urban_unit',nameRo:'Exemplu',urbanClassification:{subtype:'oraș',pointAlias:'Alias'}};
 const municipality={...town,urbanClassification:{subtype:'municipiu'}};
 for(const q of ['Arad','Județ','County (județ)','counties','Romania','România'])assert.ok(matchesRohgisSearch(county,fold(q)),q);
 assert.ok(matchesRohgisSearch(town,fold('towns')));
 assert.ok(matchesRohgisSearch(town,fold('Alias')));
 assert.equal(matchesRohgisSearch(town,fold('municipalities')),false);
 assert.ok(matchesRohgisSearch(municipality,fold('municipalities')));
 assert.equal(matchesRohgisSearch(county,fold('towns')),false);
});
