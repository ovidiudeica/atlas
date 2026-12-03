import {institutionForVersion} from './historicalConsolidatedInstitutions.mjs';
import {dateBounds,sourceMatches,temporalQuery,type TemporalQuery} from './atlasTemporal.mjs';
import {foldHistoricalSearch} from './historicalSearch.mjs';
import type {GeodataSourceEntry,GeodataSourceFeature} from './historicalGeodata.mjs';

export function historicalVersionPerspective(family:string,period:{start:string|null;end:string|null}):TemporalQuery{
 const start=dateBounds(period.start);
 if(family==='ROHGIS'&&start)return temporalQuery('year',Number(start.lower.slice(0,4)));
 const end=dateBounds(period.end);
 if(start&&end&&start.lower<=end.upper)return temporalQuery('year',Number(start.lower.slice(0,4)));
 return temporalQuery('all',start?Number(start.lower.slice(0,4)):1835);
}

export function historicalPeriodLabel(period:{start:string|null;end:string|null},lang:'ro'|'en'){
 const unknown=lang==='ro'?'necunoscut':'unknown';
 return (period.start??unknown)+' — '+(period.end??unknown);
}

export function historicalCardPeriodLabel(entry:GeodataSourceEntry,lang:'ro'|'en'){
 const {kind,start,end}=entry.sourcePeriod;
 if(entry.sourceFamily==='DOCUMENTARY')return undefined;
 if(kind==='undated'||!start&&!end)return lang==='ro'?'Datare necunoscută':'Dates unknown';
 if(kind==='snapshot')return (lang==='ro'?'Instantaneu cartografic · ':'Cartographic snapshot · ')+start?.slice(0,4);
 return (lang==='ro'?'Interval declarat · ':'Source-reported interval · ')+historicalPeriodLabel(entry.sourcePeriod,lang);
}

export function historicalTypeInTitle(title:string,type:string|undefined,lang:'ro'|'en'){
 const value=foldHistoricalSearch(title);
 switch(type){
  case 'county_judet':return lang==='ro'?/^judetul\b/.test(value):/\bcounty$/.test(value);
  case 'county_comitat':return lang==='ro'?/^comitatul\b/.test(value):/\bcounty$/.test(value);
  case 'kingdom':return lang==='ro'?/^regatul\b/.test(value):/^kingdom\b/.test(value);
  case 'united_principalities':return lang==='ro'?/^principatele unite\b/.test(value):/^united .*principalities\b/.test(value);
  case 'principality':return lang==='ro'?/^principatul\b/.test(value):/^principality\b/.test(value);
  case 'grand_principality':return lang==='ro'?/^marele principat\b/.test(value):/^grand principality\b/.test(value);
  case 'duchy':return lang==='ro'?/^ducatul\b/.test(value):/^duchy\b/.test(value);
  case 'empire':return lang==='ro'?/^imperiul\b/.test(value):/\bempire$/.test(value);
  default:return false;
 }
}

type Mappable={entry:GeodataSourceEntry;feature?:GeodataSourceFeature};
export function historicalMapGroups<T extends Mappable>(visible:readonly T[],selected:T|null,time:TemporalQuery){
 const groups=new Map<string,T[]>();
 const byId=new Map(visible.map(record=>[record.entry.id,record]));
 if(selected?.feature)byId.set(selected.entry.id,selected);
 for(const record of byId.values()){
  if(!record.feature||!record.entry.geometryId||!sourceMatches(record.entry,time))continue;
  const id=record.entry.geometryId;
  const candidates=groups.get(id)??[];
  candidates.push(record);
  groups.set(id,candidates);
 }
 for(const candidates of groups.values())candidates.sort((a,b)=>a.entry.id<b.entry.id?-1:a.entry.id>b.entry.id?1:0);
 return groups;
}

export function countDisplayedHistoricalEntities(groups: ReadonlyMap<string, readonly Mappable[]>) {
 const identities = new Set<string>();
 for (const records of groups.values()) {
  for (const {entry} of records) {
   const institution = institutionForVersion(entry.id);
   const identity = institution?.id ?? (entry.sourceFamily === 'OHM'
    ? 'OHM:' + entry.sourceGroup : entry.id.replace(/:version:1930$/, ''));
   identities.add(identity);
  }
 }
 return identities.size;
}
