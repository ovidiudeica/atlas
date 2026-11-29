export const HISTORICAL_GEOMETRY_FAMILIES:readonly string[];
export function historicalGeometryAvailability(family:string,entry?:{sourceFamily:string;geometryId:string}|null):
 {status:'available'|'withdrawn'|'not_admitted'|'unavailable';geometryId:string|null};
