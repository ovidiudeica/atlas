import projection from './historical1926Projection.mjs';
import {toRohgisGeodataEntry,loadRohgis1930Feature} from './historicalRohgis1930.mjs';
export function approximate1926Entries(catalog){
 if(!catalog)return [];
 if(projection.publication!=='NOT_AUTHORIZED'||projection.geometries.length!==13)throw Error('1926 projection scope drift');
 return projection.geometries.map(p=>{
  const v=catalog.versions.find(x=>x.versionId===p.sourceVersionId);
  if(!v||v.kind!=='judet'||v.entityId!==p.entityId||v.geometryId!==p.geometryId||v.sourceHashSha256!==p.sourceSha256||p.boundaryCertified!==false||p.validFrom!==null||p.validTo!==null||p.geometryId!=='rohgis:geom:'+p.wkbSha256.slice(0,24))throw Error('1926 source identity mismatch: '+p.proposalId);
  return {version:v,entry:{...toRohgisGeodataEntry(v),id:'approx1926:'+p.entityId,sourceFamily:'ROHGIS_APPROX_1926',sourceGroup:'RoHGIS/1926 approximation/'+v.nameRo,approximate1926:p,sourceCitation:{creator:'Andrei Nacu, Cezar Buterez / RoHGIS',title:'Romanian county boundaries, 1930 (v1.0.0, 2016; original 2012)',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',url:'https://rohgis.ro/judete_plasi_1930/',basis:'Documented CC BY 4.0; publisher/local county WKB identity checked 71/71',adaptation:'1930 source geometry reused approximately for the 1926 year perspective; no certified interval or legal boundary.',sourceUrls:['https://rohgis.ro/despre/','https://geo-spatial.org/vechi/download/rohgis']}}};
 });
}
export const loadApproximate1926Feature=(catalog,record,base)=>loadRohgis1930Feature(catalog,record.version,base);
export function rec30AtTime(time){return time.mode==='year'&&time.year===1930||time.mode==='date'&&time.date==='1930-12-29'?projection.facts:[];}
