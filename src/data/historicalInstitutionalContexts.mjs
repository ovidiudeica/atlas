// HIST-UI.3c — editorial navigation over the 3b forest, not legal hierarchy.
import {projectInstitutionalForest} from './historicalInstitutionalForest.mjs';
import {CLUSTERS} from './historicalClusters.mjs';
import {dateBounds} from './atlasTemporal.mjs';

export const INSTITUTIONAL_CONTEXTS=Object.freeze([
 ...CLUSTERS.filter(c=>c.id!=='review').map(c=>({...c})),
 {id:'special_jurisdictions',ro:'Jurisdicții militare și de ocupație',en:'Military and occupation jurisdictions'},
 {id:'review',ro:'Apartenență sau tip în curs de calificare',en:'Affiliation or type under review'}
].map(c=>Object.freeze({...c,kind:'editorial_context',geometryId:null})));
const special=new Set(['military_district','military_frontier']);
const formations=new Set(['kingdom','principality','grand_principality','united_principalities','duchy','union_republic','composite_monarchy','empire']);
const administrative=new Set(['county_judet','county_comitat','county_type_review','seat','district','district_captaincy','plasa','municipality','town','statutory_city','oblast','banate','governorate','voivodeship']);
const unresolved=new Set(['territorial_jurisdiction_type_review','kingdom_type_review']);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function projectInstitutionalContexts(inventory,q){
 const forest=projectInstitutionalForest(inventory,q);
 const versions=new Map(inventory.versions.map(v=>[v.sourceRecord.id,v]));
 const nodes=new Map(forest.nodes.map(n=>[n.id,n]));
 const contexts=new Map(INSTITUTIONAL_CONTEXTS.map(c=>[c.id,{...c,sections:{formations:[],administrative:[],special:[],documentary:[],review:[]},normativeRefs:[]}]));
 const placement=new Map(),refIndex=new Map();
 const refs=(n)=>n.kind==='source_group_scope'?(n.reviewRefs??[]):[];
 // A node is physically placed once; a scope's references are navigation only.
 const hintsFor=n=>{
  if(n.kind==='documentary')return [n.record.clusterHint].filter(Boolean);
  const rs=n.kind==='review_group'?n.versions.map(v=>versions.get(v.id)?.sourceRecord).filter(Boolean):refs(n).flatMap(id=>nodes.get(id)?.versions.map(v=>versions.get(v.id)?.sourceRecord).filter(Boolean)??[]);
  return [...new Set(rs.flatMap(r=>r.clusterHints??(r.clusterHint?[r.clusterHint]:[])))].sort(cmp);
 };
 const isSpecial=n=>special.has(n.type)||['doc:transnistria-governorate','doc:habsburg-military-frontier'].includes(n.id);
 function context(n){
  if(isSpecial(n))return 'special_jurisdictions';
  // An inherited Habsburg hint for postwar Voivodina is not a qualified affiliation.
  if(n.sourceKey==='Voivodina Sârbească și Banatul Timișan'||n.sourceKey==='Transcarpatia'||unresolved.has(n.type))return 'review';
  const h=hintsFor(n);
  if(n.sourceKey==='Transilvania'&&h.includes('transylvania'))return 'transylvania';
  return h.length===1&&contexts.has(h[0])?h[0]:'review';
 }
 function section(n,c){
  if(c==='review')return 'review';
  if(n.kind==='documentary')return 'documentary';
  if(isSpecial(n))return 'special';
  if(formations.has(n.type))return 'formations';
  if(administrative.has(n.type))return 'administrative';
  return 'review';
 }
 const periodStart=n=>{
  const ids=n.kind==='review_group'?n.versions.map(v=>v.id):refs(n).flatMap(id=>nodes.get(id)?.versions.map(v=>v.id)??[]);
  const starts=ids.map(id=>dateBounds(versions.get(id)?.sourceRecord.period?.start)?.lower).filter(Boolean);
  if(n.kind==='documentary')for(const w of n.record.documentedWindows??[]){const b=dateBounds(w.start);if(b)starts.push(b.lower);}
  return starts.sort(cmp)[0]??'9999-12-31';
 };
 const label=n=>{
  if(n.kind==='documentary')return n.record.names?.ro??n.id;
  const r=n.versions[0]&&versions.get(n.versions[0].id)?.sourceRecord;
  return typeof r?.sourceName==='string'?r.sourceName:r?.sourceName?.ro??n.sourceKey??n.id;
 };
 const order=(a,b)=>cmp(periodStart(nodes.get(a)),periodStart(nodes.get(b)))||cmp(label(nodes.get(a)),label(nodes.get(b)))||cmp(a,b);
 for(const id of forest.roots){
  const n=nodes.get(id);if(!n)throw Error('Missing root '+id);
  const c=context(n),s=section(n,c);
  contexts.get(c).sections[s].push(id);placement.set(id,{contextId:c,section:s});
 }
 for(const c of contexts.values())for(const ids of Object.values(c.sections))ids.sort(order);
 for(const n of forest.nodes)if(n.kind==='source_group_scope')for(const id of refs(n)){
  if(!nodes.has(id))throw Error('Missing scope reference '+id);
  if(!refIndex.has(id))refIndex.set(id,[]);
  refIndex.get(id).push(n.id);
 }
 // Normative structure is a separate dated view; references do not duplicate nodes.
 contexts.get('transylvania').normativeRefs=forest.normativeNodes.map(n=>n.id);
 return {contexts:[...contexts.values()],forest,placement:Object.fromEntries(placement),scopeReferences:Object.fromEntries(refIndex)};
}
