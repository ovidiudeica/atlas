import type {GeodataSourceEntry} from './historicalGeodata.mjs';
import type {TemporalQuery} from './atlasTemporal.mjs';
export interface Documentary1922Record {
 id:string; name:string; nameEn:string; source_group:string; row_in_group:number; printed_page:number;
 attestation_year:1922; validFrom:null; validTo:null; geometryId:null; legalParentId:null; boundaryCertified:false;
 reportedSeat:{name:string;mapName:string;source:string;referenceWindow:string;dateCertified:false;officialUrbanSeatCount:0|1};
 sources:readonly {edition:1923|1924;referenceYear:1922;printedPage:number;pdfPage:number;row:number;url:string;nameTranscription:string}[];
}
export function validate1922(d:unknown):true;
export function isDocumentary1922Time(time:TemporalQuery):boolean;
export function documentary1922AtTime(time:TemporalQuery):readonly Documentary1922Record[];
export const documentary1922Groups:readonly {id:string;label:string;labelEn:string;count:number;kind:'EDITORIAL_ONLY';legalParent:false}[];
export function toDocumentary1922Entry(record:Documentary1922Record):GeodataSourceEntry;
