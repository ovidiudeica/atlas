import type {GeodataSourceEntry} from './historicalGeodata.mjs';
export interface Documentary1897Record {
 readonly id:string; readonly kind:'root'|'county'; readonly displayName:Readonly<{ro:string;en:string}>;
 readonly editorialGroup:string|null; readonly existence:string; readonly identity:'HOLD_NOT_ASSERTED';
 readonly membership:string; readonly seatRo:string|null; readonly administrativeRegime:string|null;
 readonly notesRo:string; readonly warningRo:string; readonly warningEn:string; readonly references:readonly string[];
}
export const DOC1897_ID:string;
export function isDocumentary1897Time(time:unknown):boolean;
export function hasDocumentary1897Query(time:unknown):boolean;
export function documentary1897AtTime(time:unknown):readonly Documentary1897Record[];
export function toDocumentary1897Entry(id:string):GeodataSourceEntry;
