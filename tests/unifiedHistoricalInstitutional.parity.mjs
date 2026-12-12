import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createInstitutionalReviewAdapter} from '../src/data/unifiedHistoricalInstitutional.mjs';
import {projectInstitutionalContexts} from '../src/data/historicalInstitutionalContexts.mjs';
const read=n=>JSON.parse(fs.readFileSync('public/data/historical/v1/'+n));
const inventory=JSON.parse(fs.readFileSync('docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json'));
const p=read('ohm-parentage.json'),pe=read('ohm-parentage-extensions.json'),parentage={...p,links:[...p.links,...pe.links]};
const d=read('documentary-parents.json'),de=read('documentary-parents-extensions.json'),documentaryParents={...d,nodes:[...d.nodes,...de.nodes]},admissions=read('admissions.json');
const adapter=createInstitutionalReviewAdapter({inventory,parentage,documentaryParents,admissions});
const c=adapter.catalog(),checks=[],results=[];
function check(n,fn){try{const detail=fn();checks.push({name:n,status:'PASS',detail:detail??null});}catch(e){checks.push({name:n,status:'FAIL',error:String(e)});console.log('FAIL',n,String(e));}}
check('758 source observations, 697 review groups and 12 documentary parents',()=>{
 assert.deepEqual(c.sourceVersions.map(v=>v.nativeRecord),inventory.versions);assert.deepEqual(c.reviewGroups.map(v=>v.nativeRecord),inventory.reviewGroups);
 assert.deepEqual(c.documentaryNodes.map(v=>v.reviewRecord),inventory.documentaryNodes);
 const ids=new Set(c.sourceVersions.map(v=>v.native.nativeId));assert.equal(ids.size,758);
 for(const g of c.reviewGroups){assert.ok(!g.identityCertified);for(const id of g.sourceVersionIds)assert.ok(ids.has(id));}
 const families={};for(const v of c.sourceVersions){families[v.native.family]=(families[v.native.family]??0)+1;assert.equal(v.legalInterval,null);assert.ok(!v.identityCertified&&!v.boundaryCertified);if(v.native.family==='HISTOGIS')assert.equal(v.geometryPolicy,'WITHDRAWN');}
 return families;
});
check('97 exact membership locators, 1 retracted',()=>{assert.equal(c.groupMembership.length,97);const by=new Map(parentage.links.map(x=>[x.id,x]));for(const r of c.groupMembership){assert.deepEqual(r.nativeRecord,by.get(r.id));assert.equal(r.locators.length,r.nativeRecord.evidence.length);assert.ok(!r.qualifiedVersionParent&&!r.identityCertified&&!r.boundaryCertified);assert.equal(r.legalInterval,null);}assert.deepEqual(c.retracted,parentage.retractedLinks);return {links:97,locators:c.groupMembership.reduce((s,r)=>s+r.locators.length,0),retracted:1}});
check('41 normative nodes, legacy attestations and overlap remain documentary',()=>{assert.deepEqual(c.normativeNodes.map(r=>r.nativeRecord),inventory.normativeSnapshot.nodes);assert.ok(c.normativeNodes.every(r=>!r.geometryAvailable&&!r.qualifiedDirectParent&&!r.activeAdministrationVerified));assert.deepEqual(c.legacyIdentityAttestations,admissions.identityAttestations);assert.deepEqual(c.legacyRelationAttestations,admissions.relationAttestations);assert.deepEqual(c.legacySourceOverlap,admissions.bridges);assert.deepEqual(c.legacySourceRelations,inventory.relations.histogisSource);assert.deepEqual(c.legacyDocumentaryRelations,inventory.relations.histogisDocumentary);return {normative:41,identity:19,relations:4,overlap:5,legacySourceRelations:52}});
const days=new Set(['1851-05-16','1930-01-22','1928-06-01','1968-02-17','1990-01-23']);
for(const r of parentage.links)for(const day of [r.start,r.end])if(/^\d{4}-\d{2}-\d{2}$/.test(day))days.add(day);
const queries=[{mode:'all'},{mode:'year',year:1930},{mode:'year',year:1851},...[...days].sort().map(date=>({mode:'date',year:Number(date.slice(0,4)),date}))];
const nodeSamples=[];
for(const q of queries)check('source filter '+JSON.stringify(q),()=>{
 const got=adapter.project(q),expected=projectInstitutionalContexts(inventory,got.query);
 assert.deepEqual(got.nativeProjection,expected);assert.deepEqual(got.qualifiedGroupEdges.map(x=>x.relationId),expected.forest.edges.map(x=>x.link.id));assert.ok(got.qualifiedGroupEdges.every(x=>!x.qualifiedVersionParent&&!c.retracted.some(r=>r.id===x.relationId)));assert.deepEqual(got.sourceCandidates,expected.forest.candidates);
 const ids=new Set(got.navigationNodes.map(n=>n.id));assert.equal(ids.size,got.navigationNodes.length);
 for(const n of got.navigationNodes)for(const id of n.children)assert.ok(ids.has(id),id);
 for(const e of got.qualifiedGroupEdges){assert.ok(ids.has(e.child)&&ids.has(e.parent));assert.ok(e.source.locators.length>0);}
 if(q.mode==='all'){assert.equal(got.qualifiedGroupEdges.length,0);nodeSamples.push(...got.navigationNodes);}
 if(q.date==='1851-05-16')assert.equal(got.normativeNodes.length,41);
 const out={query:q,nodes:ids.size,qualifiedGroupEdges:got.qualifiedGroupEdges.length,sourceCandidates:got.sourceCandidates.length,ambiguous:got.ambiguous.length,normative:got.normativeNodes.length};results.push(out);return out;
});
check('mixed and invalid filters denied',()=>{for(const q of [{mode:'date',year:1851,date:'1851-02-31'},{mode:'year',year:1930,date:'1930-01-01'},{mode:'date',year:1852,date:'1851-05-16'},{mode:'all',l8Axis:'source'},{mode:'year',year:1930,l7PerspectiveId:'x'}])assert.throws(()=>adapter.project(q));});
const result={pass:checks.filter(x=>x.status==='PASS').length,fail:checks.filter(x=>x.status==='FAIL').length,checks,queries:results,sampledNavigationNodes:nodeSamples.length};
fs.writeFileSync(process.env.MODEL2A_INSTITUTIONAL_REPORT,JSON.stringify(result,null,2));fs.writeFileSync(process.env.MODEL2A_NAV_SAMPLES,JSON.stringify(nodeSamples));console.log(JSON.stringify({pass:result.pass,fail:result.fail,queries:results.length,sampledNavigationNodes:nodeSamples.length,first:checks.slice(0,3),failures:checks.filter(x=>x.status==='FAIL')},null,2));if(result.fail)process.exitCode=1;
