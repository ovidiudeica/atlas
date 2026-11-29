import type {Projection,ReviewInventory,NormativeNode} from './historicalInstitutionalContexts.mjs';
import type {Rohgis1930Version} from './historicalRohgis1930.mjs';
export function foldHistoricalSearch(s:string):string;
export function matchesHistoricalSearch(fields:readonly (string|null|undefined)[],term:string):boolean;
export function matchesHistoricalContext(context:{id:string;ro:string;en:string},term:string):boolean;
export function createHistoricalSearchIndex(projection:Projection,inventory:ReviewInventory):{matches(id:string,term:string):boolean};
export function matchesNormativeBranch(root:NormativeNode,children:NormativeNode[],term:string):boolean;
export function matchesRohgisSearch(v:Rohgis1930Version,term:string):boolean;
