import type {GeodataSourceEntry} from './historicalGeodata.mjs';
import type {OhmParentageLink} from './historicalOhmTree.mjs';
export interface InstitutionalSlice {key:string;type:string;label:{readonly ro:string;readonly en:string};versions:GeodataSourceEntry[];}
export function hasInstitutionalSlices(group:string):boolean;
export function institutionalSlices(group:string,versions:GeodataSourceEntry[]):InstitutionalSlice[];
export function annualGroupEvidence(links:OhmParentageLink[],year:number):Map<string,OhmParentageLink[]>;
export function groupEvidenceStatus(links:OhmParentageLink[]):'unresolved'|'documented_window'|'ambiguous_annual';
