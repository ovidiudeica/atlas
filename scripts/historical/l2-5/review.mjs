// HIST-L2.5.INTEGRATION. Offline CLI; never imported by frontend or deployment.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {buildOfflineProposal, PIN} from './historicalStagingAdapter.mjs';
import {validateRohgis1930Catalog, rohgis1930VersionsAtYear} from '../../../src/data/historicalRohgis1930.mjs';
const root=fs.realpathSync(fileURLToPath(new URL('../../../',import.meta.url)));
const hash=(alg,b)=>createHash(alg).update(b).digest('hex');
const expect=(ok,msg)=>{if(!ok)throw Error(msg)};
const readPinned=(p,h)=>{const b=fs.readFileSync(p);expect(hash('sha256',b)===h,'Input digest mismatch: '+p);return JSON.parse(b)};
export function buildReview(stagePath,decisionPath){
 const b=fs.readFileSync(path.join(root,'public/data/historical/v1/rohgis/catalog-1930.json'));
 expect(hash('sha1',Buffer.concat([Buffer.from('blob '+b.length+'\0'),b]))===PIN.blob,'Production blob drift');
 const c=JSON.parse(b),v=validateRohgis1930Catalog(c);expect(v.ok,'Production validation: '+v.errors.join('; '));
 const s=readPinned(stagePath,'8d998f6fb13cbe00828bea6c7428bdf8332340de724af3ce873235697c0e4806');
 const d=readPinned(decisionPath,'6aa816a8deda6c422b49bbc8fd2f8930d9078d06255505e55ef3ed3ad12aa943');
 const out=buildOfflineProposal(c,s,d);
 expect(rohgis1930VersionsAtYear(c,1926).length===0&&rohgis1930VersionsAtYear(c,1930).length===565,'Production filter drift');
 expect(out.geometryProposals.length===13&&out.statisticalObservations.length===16&&out.evidence.length===518&&out.evidenceLinks.length===22&&out.events.length===0&&out.runtimeEnabled===false&&out.publishEnabled===false,'Review scope drift');
 return out;
}
function outsideRepo(output){
 const parent=fs.realpathSync(path.dirname(path.resolve(output))),dst=path.join(parent,path.basename(output));
 const relative=path.relative(root,dst);expect(relative.startsWith('..'+path.sep)||path.isAbsolute(relative),'Output must be outside repository');
 return dst;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 expect(process.argv.length===5,'Usage: node review.mjs <catalog_staging.json> <decizii_active.json> <new external output.json>');
 const dst=outsideRepo(process.argv[4]);const out=buildReview(process.argv[2],process.argv[3]);
 fs.writeFileSync(dst,JSON.stringify(out,null,2),{flag:'wx'});console.log(JSON.stringify({status:'OFFLINE_REVIEW_ONLY',sha256:hash('sha256',Buffer.from(JSON.stringify(out))),geometries:13,statistics:16,events:0,runtimeEnabled:false,publishEnabled:false}));
}
