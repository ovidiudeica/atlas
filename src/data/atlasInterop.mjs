// Shared search and comparison keys. Never infer historical identity.
export const foldSearch=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('ro-RO').trim();
export function rankSearchFields(fields,query){
 const phrase=foldSearch(query).replace(/\s+/g,' ');if(!phrase)return null;
 const ids=(fields.ids??[]).map(foldSearch),names=(fields.names??[]).map(foldSearch),aliases=(fields.aliases??[]).map(foldSearch);
 if(ids.includes(phrase))return 0;if(names.includes(phrase))return 1;if(aliases.includes(phrase))return 2;
 if([...names,...aliases].some(n=>n.startsWith(phrase)))return 3;
 const text=foldSearch([...ids,...names,...aliases,...(fields.terms??[])].join(' '));
 return phrase.split(' ').every(t=>text.includes(t))?4:null;
}
export function actualSearchFields(node,lookup){
 const tags=node.sourceTags??{};
 return {ids:[node.id,node.osmRelationId,node.registry?.code,...(node.statisticalRoles??[]).map(x=>x.code)],names:[node.name,node.officialName,node.shortName?.ro,node.shortName?.en],aliases:[tags['name:ro'],tags['name:en'],...String(tags.alt_name??'').split(';'),...String(tags.old_name??'').split(';')],terms:[lookup]};
}
export function searchAtlas(records,query,limit=60){
 const tokens=foldSearch(query).split(/\s+/).filter(Boolean);
 if(!tokens.length)return {total:0,rows:[]};
 const phrase=tokens.join(' ');
 const matches=records.map(r=>({r,rank:rankSearchFields(r.rankFields??{ids:[r.id],names:[r.names.ro,r.names.en],terms:[r.searchText]},phrase)})).filter(x=>x.rank!==null);
 matches.sort((a,b)=>a.rank-b.rank||Number(Boolean(a.r.scope))-Number(Boolean(b.r.scope))||a.r.names.ro.localeCompare(b.r.names.ro,'ro')||a.r.key.localeCompare(b.r.key));
 return {total:matches.length,rows:matches.slice(0,limit).map(x=>x.r)};
}
export function makeSearchRecord({module,id,names,terms=[],family,period=null,geometryId=null,rankFields,scope=null,kind=null}){
 if(!module||!id||!names?.ro||!names?.en)throw Error('Invalid search record');
 return {key:scope?JSON.stringify([module,scope,id,kind]):module+':'+id,module,id,names,family,period,geometryId,scope,kind,
  rankFields:rankFields??{ids:[id],names:[names.ro,names.en],terms:[family,...terms,period?.start,period?.end]},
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
