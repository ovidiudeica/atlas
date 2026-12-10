import type {TemporalQuery} from './atlasTemporal.mjs';
import type {GeodataSourceEntry} from './historicalGeodata.mjs';
type Bilingual={ro:string;en:string};
export interface L7Record {id:string;entityId:string;name:string;nameLiteral:string;kind:string;perspectiveId:string;reference:string;displayName:Bilingual;documentaryLocatorId:string;existence:string;identity:string;affiliation:string;geometryVerdict:string;geometryUse:null;geometryWarning:Bilingual;sourceAdmission:string;successorStatus:string;}
export interface L7Perspective {id:string;reference:string;label:Bilingual;coverageWarning:Bilingual;coverageScope:string;act:string;dateStatus:string|null;actDate:string|null;documentaryCount:number;countsByKind:Record<string,number>;}
export interface L7Bridge {versionId:string;actualId:string;actualName:string;status:string;}
export interface L7Transfer {id:string;reference:string;name:string;former:string;later:string;act:string|null;publication:string|null;sourceVersions:string[];destinationVersions:string[];}
export interface L7Restoration {name:string;county:string;abolition:string|null;destination:string|string[]|null;restoration:string|null;source:string|null;status:string;versionIds:string[];}
export const l7Perspectives:L7Perspective[];
export const l7Versions:L7Record[];
export const l7Transfers:L7Transfer[];
export const l7Restorations:L7Restoration[];
export const l7Sai:{reference:string;communes:number;towns:number;members:{name:string;kind:string}[]}[];
export const l7Bridge:L7Bridge[];
export function l7Time(id:string):TemporalQuery;
export function l7Perspective(t:TemporalQuery):L7Perspective|null;
export function l7ViewKey(t:TemporalQuery):string|null;
export function l7EntryViewKey(e:GeodataSourceEntry|undefined|null):string|null;
export function l7AtTime(t:TemporalQuery):L7Record[];
export function l7Tree(id:string):{groups:{id:string;items:{versionId:string;groupedUnderVersionId:string|null}[]}[]}|undefined;
export function l7Record(id:string):L7Record|undefined;
export function l7Locator(id:string):{stage:string;file:string;locator:string}|undefined;
export function l7Relations(id:string):{id:string;object:string;status:string;territorialParent:boolean;kind:string}[];
export function l7ActualFor(id:string):L7Bridge[];
export function l7HistoricalFor(id:string):L7Bridge[];
export function toL7Entry(r:L7Record):GeodataSourceEntry;
export function loadL7Feature():never;

export function l7Loaded(id:string):boolean;
export function loadL7Perspective(id:string):Promise<void>;
export function l7ReverseLoaded():boolean;
export function loadL7Reverse():Promise<void>;
export function loadAllL7():Promise<void>;
export interface L7Reverse extends L7Bridge {perspectiveId:string;reference:string;displayName:Bilingual;}
export function l7ReverseFor(id:string):L7Reverse[];
