// Presentation only. Source group keys, evidence edges and geometry identities
// remain in the existing catalogues. Type slices are not new legal entities.
const TYPES=Object.freeze({
 Bucovina:Object.freeze({
  duchy:Object.freeze({ro:'Ducatul Bucovinei',en:'Duchy of Bukovina'}),
  military_district:Object.freeze({ro:'Districtul militar al Bucovinei',en:'Military District of Bukovina'})
 }),
 Transilvania:Object.freeze({
  principality:Object.freeze({ro:'Principatul Transilvaniei',en:'Principality of Transylvania'}),
  grand_principality:Object.freeze({ro:'Marele Principat al Transilvaniei',en:'Grand Principality of Transylvania'})
 })
});
const REVIEW=Object.freeze({ro:'Tip instituțional în revizuire',en:'Institutional type under review'});
export function hasInstitutionalSlices(group){return Object.hasOwn(TYPES,group);}
export function institutionalSlices(group,versions){
 if(!hasInstitutionalSlices(group))return [];
 const types=TYPES[group],slices=new Map();
 for(const entry of versions){
  if(entry.sourceGroup!==group)throw Error('Institutional slice source-group mismatch: '+entry.id);
  const type=Object.hasOwn(types,entry.sourceType)?entry.sourceType:'review';
  if(!slices.has(type))slices.set(type,{key:group+':type:'+type,type,label:types[type]??REVIEW,versions:[]});
  slices.get(type).versions.push(entry);
 }
 return [...slices.values()].sort((a,b)=>Object.keys(types).indexOf(a.type)-Object.keys(types).indexOf(b.type));
}
// All evidence stays at source-group scope. Even a single annual link
// cannot certify a type slice, a particular version or a full calendar year.
export function annualGroupEvidence(links,year){
 if(!Number.isInteger(year)||year<1000||year>2100)throw Error('Invalid reference year');
 const y=String(year),byGroup=new Map();
 for(const link of links){
  if(link.kind!=='direct_administrative_membership'||link.evidenceStatus!=='qualified_membership_only')continue;
  if(link.start>y+'-12-31'||link.end<y+'-01-01')continue;
  const rows=byGroup.get(link.childSourceGroup)||[];
  rows.push(link);byGroup.set(link.childSourceGroup,rows);
 }
 for(const rows of byGroup.values())rows.sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
 return byGroup;
}
export function groupEvidenceStatus(links){
 return links.length===0?'unresolved':links.length===1?'documented_window':'ambiguous_annual';
}
