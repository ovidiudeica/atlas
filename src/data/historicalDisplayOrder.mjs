// HIST-UI.6c: editorial ordering only; no identity or temporal inference.
import {dateBounds} from './atlasTemporal.mjs';
import {historicalNames,historicalGroupName} from './historicalTerminology.mjs';
export const HISTORICAL_SECTION_ORDER=Object.freeze(['formations','administrative','configurations','special','documentary','references','review']);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const collator=new Intl.Collator('ro',{usage:'sort',sensitivity:'variant',numeric:false});
const precision={day:0,month:1,year:2};
const formations=new Set(['kingdom','principality','grand_principality','united_principalities','duchy','union_republic','composite_monarchy','empire','union_state','republic']);
const administrative=['county_judet','county_comitat','county_type_review','banate','governorate','voivodeship','oblast','seat','district','district_captaincy','plasa','municipality','town','statutory_city','urban_unit'];
const special=new Set(['military_district','military_frontier','military_system','occupation_administration']);
const adminRank=t=>{const x=administrative.indexOf(t);return x<0?administrative.length:x};
const bound=(value,edge)=>dateBounds(value)?.[edge]??'9999-12-31';
const prec=value=>precision[dateBounds(value)?.precision]??3;
export const compareHistoricalName=(a,b)=>collator.compare(a.normalize('NFC'),b.normalize('NFC'))||cmp(a.normalize('NFC'),b.normalize('NFC'));
const bare=s=>s.replace(/^(?:Județul|Comitatul|Plasa|Municipiul|Orașul|Districtul|Scaunul|Regiunea)\s+/u,'');
export function compareHistoricalPeriods(a,b){
 return cmp(bound(a.start,'lower'),bound(b.start,'lower'))||
  cmp(bound(a.end,'upper'),bound(b.end,'upper'))||
  cmp(prec(a.start),prec(b.start))||cmp(prec(a.end),prec(b.end));
}
export function compareRohgisNames(a,b){
 return compareHistoricalName(a.nameRo,b.nameRo)||cmp(a.entityId,b.entityId)||cmp(a.versionId,b.versionId);
}
export function createHistoricalDisplayOrder(projection,inventory){
 const nodes=new Map(projection.forest.nodes.map(n=>[n.id,n]));
 const versions=new Map(inventory.versions.map(v=>[v.sourceRecord.id,v]));
 const compareVersions=(a,b)=>{
  const av=versions.get(a.id),bv=versions.get(b.id);
  if(!av||!bv)throw Error('Unknown historical version in display order');
  return compareHistoricalPeriods(av.sourceRecord.period,bv.sourceRecord.period)||cmp(a.id,b.id);
 };
 const info=new Map();
 for(const n of nodes.values()){
  const refs=(n.reviewRefs??[]).flatMap(id=>nodes.get(id)?.versions??[]);
  const rows=[...(n.kind==='source_group_scope'?refs:n.versions)].sort(compareVersions);
  const first=versions.get(rows[0]?.id);
  const types=[...new Set((n.reviewRefs??[]).map(id=>nodes.get(id)?.type).filter(Boolean))];
  const type=n.type??n.record?.kind??(types.length===1?types[0]:'');
  const label=n.kind==='documentary'?(n.record?.names.ro??n.id):n.kind==='source_group_scope'?historicalGroupName(n.sourceKey??n.id,'ro'):first?historicalNames({family:first.family,sourceKey:first.sourceKey,type:first.sourceRecord.proposedType,original:first.sourceRecord.sourceName}).ro:n.id;
  const periods=n.kind==='documentary'?[...(n.record?.documentedWindows??[])].sort(compareHistoricalPeriods):first?[first.sourceRecord.period]:[];
  info.set(n.id,{type,label,period:periods[0]??{start:null,end:null},kind:n.kind});
 }
 const category=x=>x.kind==='documentary'?3:formations.has(x.type)?0:administrative.includes(x.type)?1:special.has(x.type)?2:4;
 const compareNodes=(a,b,section)=>{
  const x=info.get(a),y=info.get(b);
  if(!x||!y)throw Error('Unknown historical node in display order');
  const names=()=>compareHistoricalName(bare(x.label),bare(y.label))||compareHistoricalName(x.label,y.label);
  const dates=()=>compareHistoricalPeriods(x.period,y.period);
  let order=0;
  if(section==='formations'||section==='documentary')order=dates()||names();
  else if(section==='administrative')order=cmp(adminRank(x.type),adminRank(y.type))||names()||dates();
  else if(section==='review')order=cmp(x.type,y.type)||names()||dates();
  else {
   const cx=category(x),cy=category(y);
   order=cmp(cx,cy)||(cx===1?cmp(adminRank(x.type),adminRank(y.type))||names()||dates():cx===4?cmp(x.type,y.type)||names()||dates():dates()||names());
  }
  return order||cmp(a,b);
 };
 return Object.freeze({
  versions:rows=>[...rows].sort(compareVersions),
  nodes:(ids,section)=>[...ids].sort((a,b)=>compareNodes(a,b,section))
 });
}
