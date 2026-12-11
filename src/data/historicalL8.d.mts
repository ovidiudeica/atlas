import type {TemporalQuery} from './atlasTemporal.mjs';
import type {GeodataSourceEntry} from './historicalGeodata.mjs';
export type L8Axis='documentary'|'observed'|'source';
export interface L8Perspective {id:string;axis:L8Axis;kind:string;year:number;date:string|null;labels:{ro:string;en:string};count:number;eventCount?:number;yearRange?:[number,number|null];sourceCount?:number;referenceWindow?:[string,string]|null;temporalGrade?:string;rights?:string;publication?:string}
export interface L8Entity {id:string;names:string[];level:string;identity:string;existence:string;documentary:string}
export interface L8Version {id:string;axis:string;state:string|null;date:string|null;nextDate:string|null;documentary:string;dateGrade:string;identity:string;interval:string;geometry:string;entities:string[]}
export interface L8Record {id:string;recordId:string;perspectiveId:string;axis:L8Axis;kind:'event'|'relation'|'observation';name:string;county:string|null;category:string;level?:string;act?:string;date?:string|null;dateGrade?:string;dateStatus?:string;documentary:string;identity:string;existence?:string;implementation?:string;membership?:string;interval:string;geometry:string;rights?:string;before?:string|null;after?:string|null;parent?:string|null;locator?:string;references?:string[];entities?:L8Entity[];versions?:L8Version[];observedBefore?:number;observedAfter?:number;sourceEvents?:string[];relation?:string;source?:string;grade?:string;type?:string}
export interface L8Context {id:string;name:string;act:string;date:string|null;category:string;documentary:string;identity:string;implementation:string;dateGrade:string;before:string|null;after:string|null;locator:string}
export interface L8Bridge {recordId:string;actualId:string;actualName:string;perspectiveId:string;admission:string;type:string}
export const l8Perspectives:readonly L8Perspective[];
export const l8Counts:Readonly<{events:number;relations:number;entities:number;versions:number;holdEvents:number;holdRelations:number}>;
export const l8Attribution:Readonly<{ro:string;en:string}>;
export const l8Context:readonly L8Context[];
export function hasL8Query(q:unknown):boolean;
export function l8Time(id:string):TemporalQuery;
export function l8Perspective(q:TemporalQuery):L8Perspective|null;
export function l8ViewKey(q:TemporalQuery):string|null;
export function l8EntryViewKey(e:GeodataSourceEntry):string|null;
export function l8Loaded():boolean;
export function loadL8Data():Promise<void>;
export function l8AtTime(q:TemporalQuery):readonly L8Record[];
export function l8Rpl(q:TemporalQuery):readonly {edition:number;sourceCount:number;matches:number}[];
export function l8ActualFor(id:string):L8Bridge[];
export function l8HistoricalFor(id:string):L8Bridge[];
export function toL8Entry(r:L8Record):GeodataSourceEntry;
export function loadL8Feature():never;
export function l8MapPolicy(q:TemporalQuery):{active:false;raster:false;vector:false;rights:string;attribution:{ro:string;en:string}};
