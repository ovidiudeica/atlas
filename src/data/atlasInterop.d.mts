import type {Feature,Geometry} from 'geojson';
export interface SearchRecord {key:string;module:string;id:string;names:{ro:string;en:string};family:string;period:{start:string|null;end:string|null}|null;geometryId:string|null;searchText:string;}
export interface ComparisonRecord extends SearchRecord {geometryId:string;sourceEntityId?:string;feature:Feature<Geometry>;}
export interface AuditedPair {caseId:string;crs:string;intersectionSqKm:number;unionSqKm:number;intersectionOverUnion:number;symmetricDifferenceSqKm:number;areaA:number;areaB:number;onlyA:number;onlyB:number;}
export function foldSearch(value:unknown):string;
export function makeSearchRecord(input:{module:string;id:string;names:{ro:string;en:string};terms?:unknown[];family:string;period?:{start:string|null;end:string|null}|null;geometryId?:string|null}):SearchRecord;
export function searchAtlas<T extends SearchRecord>(records:T[],query:string,limit?:number):{total:number;rows:T[]};
export function auditedPair(a:ComparisonRecord|null,b:ComparisonRecord|null,register:unknown):AuditedPair|null;
export function comparisonOverlay(a:ComparisonRecord|null,b:ComparisonRecord|null):[ComparisonRecord|null,ComparisonRecord|null];
