import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';
const root=fileURLToPath(new URL('../',import.meta.url));
const data=fileURLToPath(new URL('../src/data/',import.meta.url));
// Frozen pre-extraction oracle, body copied verbatim from the C01-C03 certified App.tsx.
const originalSource = "function createHierarchy(nodes: Territory[], view: TreeView, lang: Locale): Map<string, Territory[]> {\n  const map = new Map<string, Territory[]>();\n  for (const node of nodes) {\n    if(view === 'administrative' && !node.roles.includes('administrative')) continue;\n    if(view === 'statistical' && !node.statisticalRoles.length && !ROOT_IDS.includes(node.id as typeof ROOT_IDS[number])) continue;\n    const parent = presentationParentId(node,view);\n    if(!parent) continue;\n    const arr=map.get(parent) || [];\n    arr.push(node); map.set(parent, arr);\n  }\n  for(const [parentId,arr] of map)\n    arr.sort((a,b)=>compareTreeSiblings(a,b,view,parentId,lang));\n  return map;\n}\n";
const imports="import { ROOT_IDS, type Territory, type Locale } from './territories';\nimport type { TreeView } from './phase5.mjs';\nimport {presentationParentId} from './treeOverlay.mjs';\nimport {compareTreeSiblings} from './treeOrder.mjs';\n";
const compile=async(contents)=>{
 const {outputFiles}=buildSync({stdin:{contents,resolveDir:data,loader:'ts'},absWorkingDir:root,bundle:true,write:false,platform:'node',format:'esm',define:{'import.meta.env.BASE_URL':JSON.stringify('/atlas/')},logLevel:'silent'});
 return import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
};
const {createHierarchy:original}=await compile(imports+'export '+originalSource);
const {createHierarchy:extracted}=await compile("export {createHierarchy} from './administrativeHierarchy';");
const entities=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/phase4/catalog.json.gz',import.meta.url))).toString('utf8')).entities;
const views=['all','administrative','statistical'],langs=['ro','en'];
const compare=(nodes,view,lang)=>{
 const before=JSON.stringify(nodes);
 const a=original(nodes,view,lang),b=extracted(nodes,view,lang);
 assert.deepEqual([...b.keys()],[...a.keys()]);
 for(const [k,arr] of a){assert.deepEqual(b.get(k).map(x=>x.id),arr.map(x=>x.id),k);for(let j=0;j<arr.length;j++)assert.equal(b.get(k)[j],arr[j]);}
 assert.equal(JSON.stringify(nodes),before);
 assert.notEqual(a,b);return b;
};
for(const view of views)for(const lang of langs)test('C08 full ACTUAL catalogue '+view+' '+lang,()=>{
 assert.equal(entities.length,4283);
 compare(entities,view,lang);
});
test('C08 empty, roots, singleton, reverse order and absent parent',()=>{
 const roots=entities.filter(x=>['osm-r90689','osm-r58974'].includes(x.id));
 const alba=entities.find(x=>x.id==='osm-r194271');assert(alba);
 const orphan={...alba,id:'test-orphan',treeParentId:'missing-parent',administrativeParentId:'missing-parent'};
 const noParent={...alba,id:'test-no-parent',treeParentId:null,administrativeParentId:null};
 for(const view of views)for(const lang of langs)
  for(const nodes of [[],roots,[alba],[orphan,noParent,...roots],[...entities].reverse()])compare(nodes,view,lang);
});
test('C08 dual-role, homonyms and repeatability without mutating canonical parents',()=>{
 const samples=entities.filter(x=>x.roles.includes('administrative')&&x.statisticalRoles.length>0);
 assert(samples.length>0);
 for(const view of views)for(const lang of langs){
  const a=compare(samples,view,lang),b=compare(samples,view,lang);
  assert.deepEqual([...a].map(([k,v])=>[k,v.map(x=>x.id)]),[...b].map(([k,v])=>[k,v.map(x=>x.id)]));
 }
});
