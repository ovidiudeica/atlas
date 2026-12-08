import type {TemporalQuery} from './atlasTemporal.mjs';
import type {GeodataSourceEntry} from './historicalGeodata.mjs';
export interface L6Record {id:string;entityId:string;name:string;kind:string;perspectiveId:string;reference:string;sourceReferenceLiteral:string;identity:string;existence:string;affiliation:string;documentaryLocatorId:string;documentaryNote:string;geometryVerdict:string;geometryUse:null;geometryWarning:string;geometricReason:string;displayName:{ro:string;en:string};presentationGroup:string;activeSnapshot:boolean;sourceQualification:string;geometryCandidateAssetId?:string;}
export interface L6Perspective {id:string;reference:string;kind:string;label:{ro:string;en:string};coverageScope:string;versionCount:number;candidateCount:number;rejectedCount:number;eventIds:string[];}
export interface L6Event {id:string;type:string;effective_date:string;subject_version:string|null;from_context:string|null;to_context:string|null;source:string;qualification:string;old_name?:string;new_name?:string;locatorId:string;perspectiveId:string;}
export const l6Catalog:{versions:L6Record[];perspectives:L6Perspective[]};
export const l6Perspectives:L6Perspective[];
export const l6Events:L6Event[];
export const l6Attribution:{ro:{credit:string;warning:string;exception:string};en:{credit:string;warning:string;exception:string};license_url:string;data_source_doi:string};
export const l6Bridge:{l6_source_version:string;l5_version:string;name:string}[];
export function l6Time(id:string):TemporalQuery;
export function l6Perspective(t:TemporalQuery):L6Perspective|null;
export function l6ViewKey(t:TemporalQuery):string|null;
export function l6EntryViewKey(e:GeodataSourceEntry|undefined|null):string|null;
export function l6AtTime(t:TemporalQuery):L6Record[];
export function l6Tree(id:string):{groups:{id:string;kind:string;label?:{ro:string;en:string};items:{versionId:string;groupedUnderVersionId:string|null}[]}[]}|undefined;
export function l6Record(id:string):L6Record|undefined;
export function l6Locator(id:string):{literal:string;source:string;locatorQuality:string}|undefined;
export function l6Relations(id:string):{id:string;object:string;status:string;territorialParent:boolean;kind:string}[];
export function l6ObjectName(id:string):string;
export function l6EventsAt(id:string):L6Event[];
export function toL6Entry(r:L6Record):GeodataSourceEntry;
export function loadL6Feature():never;
