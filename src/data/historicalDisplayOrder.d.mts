import type {Projection,ReviewInventory} from './historicalInstitutionalContexts.mjs';
export const HISTORICAL_SECTION_ORDER:readonly string[];
export function compareHistoricalName(a:string,b:string):number;
export function compareHistoricalPeriods(a:{start:string|null;end:string|null},b:{start:string|null;end:string|null}):number;
export function compareRohgisNames(a:{nameRo:string;entityId:string;versionId:string},b:{nameRo:string;entityId:string;versionId:string}):number;
export function createHistoricalDisplayOrder(projection:Projection,inventory:ReviewInventory):{
 versions<T extends {id:string}>(rows:readonly T[]):T[];
 nodes(ids:readonly string[],section?:string):string[];
};
