// ATLAS-TIME.1 — shared civil-date query contract; no source data mutation.
// Gregorian date strings are used as a comparison convention, not a conversion
// of historical calendars. Unknown endpoints never become open-ended validity.
import {l5ViewKey,l5EntryViewKey} from "./historicalL5.mjs";
import {l6ViewKey,l6EntryViewKey} from './historicalL6.mjs';
import {l7ViewKey,l7EntryViewKey} from './historicalL7.mjs';
import {hasL8Query,l8ViewKey,l8EntryViewKey} from './historicalL8.mjs';
import {hasDocumentary1897Query,isDocumentary1897Time} from "./documentary1897.mjs";
const pad=(n,w=2)=>String(n).padStart(w,'0');
const leap=y=>y%4===0&&(y%100!==0||y%400===0);
const days=(y,m)=>[31,leap(y)?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
export function dateBounds(value){
 if(typeof value!=='string')return null;
 const m=/^(\d{3,4})(?:-(\d\d)(?:-(\d\d))?)?$/.exec(value);
 if(!m)return null;
 const y=Number(m[1]),mo=m[2]?Number(m[2]):null,d=m[3]?Number(m[3]):null;
 if(y<1||mo!==null&&(mo<1||mo>12)||d!==null&&(d<1||d>days(y,mo)))return null;
 const yy=pad(y,4);
 if(mo===null)return {lower:yy+'-01-01',upper:yy+'-12-31',precision:'year'};
 const ym=yy+'-'+pad(mo);
 if(d===null)return {lower:ym+'-01',upper:ym+'-'+pad(days(y,mo)),precision:'month'};
 const iso=ym+'-'+pad(d);
 return {lower:iso,upper:iso,precision:'day'};
}
export function temporalQuery(mode,year,date=null){
 if(!['all','year','date'].includes(mode)||!Number.isInteger(year)||year<1000||year>2100)
  throw Error('Invalid temporal query');
 if(mode==='date'){
  const b=dateBounds(date);
  if(!b||b.precision!=='day'||b.lower!==date||Number(date.slice(0,4))!==year)throw Error('Invalid exact date');
 }
 return Object.freeze({mode,year,date:mode==='date'?date:null});
}
export const DEFAULT_TEMPORAL_QUERY=temporalQuery('all',1835);
export const temporalKey=q=>hasDocumentary1897Query(q)?(isDocumentary1897Time(q)?"doc1897:regatul-romaniei":"doc1897:invalid"):hasL8Query(q)?(l8ViewKey(q)??"l8:invalid"):l7ViewKey(q)??l6ViewKey(q)??l5ViewKey(q)??(q.mode==='all'?'all':q.mode==='date'?'date:'+q.date:'year:'+q.year);
export function temporalWindow(q){
 if(hasDocumentary1897Query(q)||hasL8Query(q)||q.mode==='all')return null;
 if(q.mode==='date')return {start:q.date,end:q.date};
 return {start:pad(q.year,4)+'-01-01',end:pad(q.year,4)+'-12-31'};
}
// For documented day-precision relationships/windows, inclusive endpoints.
export function evidenceMatches(interval,q){
 if(hasDocumentary1897Query(q)||hasL8Query(q))return false;
 const s=dateBounds(interval?.start),e=dateBounds(interval?.end);
 if(!s||!e||s.precision!=='day'||e.precision!=='day'||s.lower>e.upper)return false;
 const w=temporalWindow(q);
 return !w||s.lower<=w.end&&e.upper>=w.start;
}
// Match status describes source compatibility only, not certified validity.
// A coarse endpoint may intersect a year; an exact-day query requires the
// day to be within every interpretation of both bounded endpoints.
export function sourceTemporalStatus(entry,q){
 if(hasDocumentary1897Query(q)||entry?.documentary1897)return isDocumentary1897Time(q)&&entry?.documentary1897?"match":"outside";
 const l8=l8ViewKey(q),entryL8=l8EntryViewKey(entry);
 if(hasL8Query(q)||entry?.historicalL8)return l8&&entryL8===l8?"match":"outside";
 const l7=l7ViewKey(q),entryL7=l7EntryViewKey(entry);
 if(q.l7PerspectiveId||l7||entryL7)return l7&&entryL7===l7?'match':'outside';
 const l6=l6ViewKey(q),entryL6=l6EntryViewKey(entry);
 if(q.l6PerspectiveId||l6||entryL6)return entryL6&&(l6??(!q.l6PerspectiveId?l5ViewKey(q):null))===entryL6?'match':'outside';
 const l5=l5ViewKey(q),entryL5=l5EntryViewKey(entry);
 if(l5||entryL5)return l5&&l5===entryL5?'match':'outside';
 // Documentary 1922 is an annual attestation, not a validity interval.
 if(entry?.documentary1938){const date=entry.documentary1938.scope==='1938'?'1938-08-14':entry.documentary1938.scope==='1940-events'?'1940-09-16':null;return date&&q.mode==='date'&&q.date===date&&q.year===Number(date.slice(0,4))?'match':'outside';}
 if(entry?.documentary1922)return entry.documentary1922.attestation_year===1922&&q.mode==='year'&&q.year===1922?'match':'outside';
 // Reuse is a year-only display permission, not a source validity interval.
 if(entry?.approximate1926)return entry.approximate1926.perspectiveYear===1926&&q.mode==='year'&&q.year===1926?'match':'outside';
 if(q.mode==='all')return 'unfiltered';
 const p=entry?.sourcePeriod,s=dateBounds(p?.start),e=dateBounds(p?.end);
 if(!s||!e||s.lower>e.upper||p.kind==='undated')return 'uncertain';
 const w=temporalWindow(q);
 if(s.lower>w.end||e.upper<w.start)return 'outside';
 // RoHGIS is a year snapshot, not a day-specific interval.
 if(entry.sourceFamily==='ROHGIS'&&q.mode==='date')return 'uncertain';
 if(p.kind==='snapshot'&&entry.sourceFamily!=='ROHGIS'&&s.lower!==e.upper)return 'uncertain';
 if(q.mode==='date'&&(s.upper>w.start||e.lower<w.end))return 'uncertain';
 return 'match';
}
export const sourceMatches=(entry,q)=>['match','unfiltered'].includes(sourceTemporalStatus(entry,q));
export function uniqueSourceVersion(versions,q){
 const matches=versions.filter(e=>sourceMatches(e,q));
 return matches.length===1?matches[0]:null;
}
export function groupEvidenceForQuery(links,q){
 const out=new Map();
 for(const l of links){
  if(l.kind!=='direct_administrative_membership'||l.evidenceStatus!=='qualified_membership_only'||!evidenceMatches(l,q))continue;
  const rows=out.get(l.childSourceGroup)||[];rows.push(l);out.set(l.childSourceGroup,rows);
 }
 for(const rows of out.values())rows.sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
 return out;
}
// A documented window boundary is not an event of creation, dissolution or
// transfer. Derived timeline entries retain exact provenance and scope.
export function evidenceTimeline(links,q){
 const rows=[...groupEvidenceForQuery(links,q).values()].flat();
 return rows.flatMap(l=>[{id:l.id+':start',date:l.start,kind:'evidence_window_start',relationship:l},
  {id:l.id+':end',date:l.end,kind:'evidence_window_end',relationship:l}])
  .sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
