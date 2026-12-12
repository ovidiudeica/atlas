import type {Feature,Geometry} from 'geojson';
export interface RankFields {ids?:readonly unknown[];names?:readonly unknown[];aliases?:readonly unknown[];terms?:readonly unknown[]}
export function rankSearchFields(fields:RankFields,query:string):number|null;
export function actualSearchFields(node:import('./territories').Territory,lookup:string):RankFields;
export interface SearchRecord {rankFields?:RankFields;scope?:string|null;kind?:string|null;key:string;module:string;id:string;names:{ro:string;en:string};family:string;period:{start:string|null;end:string|null}|null;geometryId:string|null;searchText:string;}
export interface ComparisonRecord extends SearchRecord {geometryId:string;sourceEntityId?:string;feature:Feature<Geometry>;}
export interface AuditedPair {caseId:string;crs:string;intersectionSqKm:number;unionSqKm:number;intersectionOverUnion:number;symmetricDifferenceSqKm:number;areaA:number;areaB:number;onlyA:number;onlyB:number;}
export function foldSearch(value:unknown):string;
export function makeSearchRecord(input:{module:string;id:string;names:{ro:string;en:string};terms?:unknown[];family:string;period?:{start:string|null;end:string|null}|null;geometryId?:string|null;rankFields?:RankFields;scope?:string|null;kind?:string|null}):SearchRecord;
export function searchAtlas<T extends SearchRecord>(records:T[],query:string,limit?:number):{total:number;rows:T[]};
export function auditedPair(a:ComparisonRecord|null,b:ComparisonRecord|null,register:unknown):AuditedPair|null;
export function comparisonOverlay(a:ComparisonRecord|null,b:ComparisonRecord|null):[ComparisonRecord|null,ComparisonRecord|null];
