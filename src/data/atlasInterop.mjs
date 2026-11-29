// Shared search and comparison keys. Never infer historical identity.
export const foldSearch=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('ro-RO').trim();
export function searchAtlas(records,query,limit=60){
 const tokens=foldSearch(query).split(/\s+/).filter(Boolean);
 if(!tokens.length)return {total:0,rows:[]};
 const phrase=tokens.join(' ');
 const matches=records.filter(r=>tokens.every(t=>r.searchText.includes(t))).map(r=>{
  const names=[foldSearch(r.names.ro),foldSearch(r.names.en)];
  return {r,rank:foldSearch(r.id)===phrase?0:names.includes(phrase)?1:names.some(n=>n.startsWith(phrase))?2:3};
 });
 matches.sort((a,b)=>a.rank-b.rank||a.r.names.ro.localeCompare(b.r.names.ro,'ro')||a.r.key.localeCompare(b.r.key));
 return {total:matches.length,rows:matches.slice(0,limit).map(x=>x.r)};
}
export function makeSearchRecord({module,id,names,terms=[],family,period=null,geometryId=null}){
 if(!module||!id||!names?.ro||!names?.en)throw Error('Invalid search record');
 return {key:module+':'+id,module,id,names,family,period,geometryId,
  searchText:foldSearch([id,names.ro,names.en,family,...terms,period?.start,period?.end].filter(x=>x!==null&&x!==undefined).join(' '))};
}
// Only existing audited source pair records with matching version/asset IDs.
// No comparison is evidence of institutional identity or legal transfer.
export function auditedPair(a,b,register){
 if(!a||!b||!Array.isArray(register?.cases))return null;
 const ohm=a.family==='OHM'?a:b.family==='OHM'?b:null;
 const roh=a.family==='ROHGIS'?a:b.family==='ROHGIS'?b:null;
 if(!ohm||!roh||ohm===roh)return null;
 const row=register.cases.find(c=>c.ohmId===ohm.id&&c.rohgisEntityId===roh.sourceEntityId&&
  c.geometryIds?.ohm===ohm.geometryId&&c.geometryIds?.rohgis===roh.geometryId);
 if(!row||row.historicalIdentityCertified!==false||row.legalBoundaryCertified!==false)return null;
 const g=row.geometricComparison;
 if(!g||g.crs!=='EPSG:3844'||!['intersectionOverUnion','ohmSqKm','rohgisSqKm','onlyOhmSqKm','onlyRohgisSqKm','symmetricDifferenceSqKm'].every(k=>Number.isFinite(g[k])&&g[k]>=0)||g.intersectionOverUnion>1)return null;
 const intersection=g.ohmSqKm-g.onlyOhmSqKm;
 if(intersection<0||Math.abs(intersection-(g.rohgisSqKm-g.onlyRohgisSqKm))>0.01)return null;
 return {caseId:row.caseId,crs:g.crs,intersectionSqKm:intersection,unionSqKm:intersection+g.symmetricDifferenceSqKm,
  intersectionOverUnion:g.intersectionOverUnion,symmetricDifferenceSqKm:g.symmetricDifferenceSqKm,
  areaA:a===ohm?g.ohmSqKm:g.rohgisSqKm,areaB:a===ohm?g.rohgisSqKm:g.ohmSqKm,
  onlyA:a===ohm?g.onlyOhmSqKm:g.onlyRohgisSqKm,onlyB:a===ohm?g.onlyRohgisSqKm:g.onlyOhmSqKm};
}
export function comparisonOverlay(a,b){
 const valid=x=>x?.feature&&['Polygon','MultiPolygon'].includes(x.feature.geometry?.type);
 return [valid(a)?a:null,valid(b)&&(!valid(a)||a.geometryId!==b.geometryId)?b:null];
}
