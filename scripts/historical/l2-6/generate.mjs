// Candidate-only projection: validated offline inputs, not a new historical admission.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildReview} from '../l2-5/review.mjs';
const [stagePath,decisionsPath]=process.argv.slice(2);
if(!stagePath||!decisionsPath)throw Error('Pass original pinned staging and decision JSON paths');
const review=buildReview(stagePath,decisionsPath), decisions=JSON.parse(fs.readFileSync(decisionsPath));
const pass=new Map(decisions.filter(x=>x.verdict==='PASS').map(x=>[x.assetId,x]));
const notesEn={
 covurlui:'Distinct from Covurlui commune; river sectors remain uncertified.',
 odorhei:'J04/J01 interfaces and local perimeters remain HOLD; pilot qualification unchanged.',
 dolj:'Botoșești-Paia: local discrepancy HOLD; no use of present-day UAT or certification of transfer.'
};
const geometries=review.geometryProposals.map(p=>{
 const d=pass.get(p.proposalId);
 if(!d||p.qaVerdict!=='PASS'||p.boundaryCertified!==false||p.validFrom!==null||p.validTo!==null)throw Error('Invalid approximation');
 return {proposalId:p.proposalId,entityId:p.entityId,sourceVersionId:p.sourceVersionId,geometryId:p.existingGeometryId,
 wkbSha256:p.wkbSha256,sourceSha256:p.sourceSha256,sourceFid:p.sourceFid,name:d.subject,reasonRo:d.reason,
 reasonEn:'Original WKB; continuity reported by Nacu; approximation only, no certified validity interval. '+(notesEn[p.entityId.split(':').at(-1)]??''),
 sourceYear:1930,perspectiveYear:1926,validFrom:null,validTo:null,boundaryCertified:false,existence1926:'NOT_CERTIFIED',membership1926:'NOT_CERTIFIED',publication:'NOT_AUTHORIZED'};
});
const facts=review.statisticalObservations.map(x=>{
 if(!pass.has(x.observationId)||x.observedOn!=='1930-12-29'||x.nonAdditive!==true||x.administrativeRelationId!==null)throw Error('Invalid REC30');
 const original=x.sourceOriginal;
 const pdfPage=original.pagina_pdf_1based??original.pagina_pdf;
 const printedPage=original.pagina_tiparita,countyLabel=original.judet,row=original.rand??original.nr;
 const sourceNote=[original.observatie,original.limita].filter(Boolean).join(' · ');
 if(!/^\d+$/.test(pdfPage??'')||!/^\d+$/.test(printedPage??'')||!countyLabel||!row||!sourceNote||!Number.isInteger(x.population))throw Error('Missing REC30 locator: '+x.observationId);
 return {id:x.observationId,subject:x.subjectLabel,countyEntityId:x.countyEntityId,countyLabel,plasa:x.plasaLabel,observedOn:x.observedOn,population:x.population,printedPage,pdfPage,row,sourceNote,nonAdditive:true,publication:'NOT_AUTHORIZED'};
});
if(geometries.length!==13||facts.length!==16)throw Error('Projection scope drift');
const data={schema:'atlas-historical-1926-preview-v1',publication:'NOT_AUTHORIZED',geometries,facts};
const root=fileURLToPath(new URL('../../../',import.meta.url));
fs.writeFileSync(path.join(root,'src/data/historical1926Projection.mjs'),'// Generated from pinned HIST-L2.5 review; do not edit by hand.\nexport default '+JSON.stringify(data,null,2)+';\n');
console.log(JSON.stringify({geometries:13,facts:16,publication:data.publication,restrictedExcluded:review.restrictedExcluded}));
