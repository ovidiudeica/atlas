// Phase-one active geometry policy, independent of historical source archives.
export const HISTORICAL_GEOMETRY_FAMILIES=Object.freeze(['OHM','ROHGIS']);

/** Availability is decided by the admitted catalogue, not by archived geometry IDs.
 * A retired source remains a documentary reference, never an active asset.
 */
export function historicalGeometryAvailability(family,entry){
 if(!HISTORICAL_GEOMETRY_FAMILIES.includes(family))
  return {status:family==='HISTOGIS'?'withdrawn':'not_admitted',geometryId:null};
 if(!entry||entry.sourceFamily!==family||typeof entry.geometryId!=='string'||!entry.geometryId)
  return {status:'unavailable',geometryId:null};
 return {status:'available',geometryId:entry.geometryId};
}
