import type {TemporalQuery} from './atlasTemporal.mjs';
import type {GeodataSourceEntry} from './historicalGeodata.mjs';
export type DocumentaryScope='1938'|'1940-events';
export interface Documentary1938Locator {id:string;sursa:string;referinta_temporala:string;locator:string;url:string;stare:string;limita:string}
export interface Documentary1938Record {id:string;sourceId?:string;kind:'root'|'territory'|'county'|'membership_event'|'delimitation_event';scope:DocumentaryScope;name:string;sourceName:string;seat:string;parentName:string;locators:readonly Documentary1938Locator[];entity?:Readonly<Record<string,unknown>>;relationship?:Readonly<Record<string,unknown>>|null;event?:Readonly<{judet:string;parinte_anterior?:string;parinte_raportat?:string;data_decret?:string;publicare_act?:string;data_atestare_aplicare?:string;nota?:string;descriere?:string;locator?:string;publicare?:string}>}
export function validate1938(p:unknown):true;
export const documentary1938Root:Documentary1938Record;
export const documentary1938Groups:readonly {record:Documentary1938Record;children:readonly Documentary1938Record[]}[];
export const documentary1938Records:readonly Documentary1938Record[];
export const documentary1940Events:readonly Documentary1938Record[];
export function isDocumentary1938Time(t:TemporalQuery):boolean;
export function isDocumentary1940EventsTime(t:TemporalQuery):boolean;
export function documentaryViewKey(t:TemporalQuery):'1922'|DocumentaryScope|string|null;
export function documentaryEntryViewKey(entry:GeodataSourceEntry|undefined|null):'1922'|DocumentaryScope|string|null;
export function documentary1938AtTime(t:TemporalQuery):readonly Documentary1938Record[];
export function documentary1938Names(r:Documentary1938Record):{ro:string;en:string};
export function toDocumentary1938Entry(r:Documentary1938Record):GeodataSourceEntry;
