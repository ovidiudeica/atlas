import {useEffect,useMemo,useState} from 'react';
import type {ReactNode} from 'react';
import type {TemporalQuery} from '../data/atlasTemporal.mjs';
import {listPerspectives,nativeQuery,resolveQuery} from '../data/unifiedHistorical.mjs';
import type {RegistryRow} from '../data/unifiedHistorical.mjs';
import type { Locale } from '../data/territories';
const registry=listPerspectives();
const chapters=[
 ['ERA-1','Înainte de 1859','Before 1859'],
 ['ERA-2','1859–1918','1859–1918'],
 ['ERA-3','1919–1937','1919–1937'],
 ['ERA-4','1938–1940','1938–1940'],
 ['ERA-5','1940–1950','1940–1950'],
 ['ERA-6','1950–1968','1950–1968'],
 ['ERA-7','1968–1990','1968–1990'],
 ['ERA-8','1990–ACTUAL','1990–present']
] as const;
const typeLabel:Record<string,[string,string]>={
 REFORM_REFERENCE:['Reper de reformă','Reform reference'],
 NORMATIVE_REFERENCE:['Atestare normativă','Normative reference'],
 INTERMEDIATE_REFERENCE:['Configurație / reper intermediar','Intermediate reference'],
 DOCUMENTARY_ATTESTATION:['Atestare documentară','Documentary attestation'],
 DOCUMENTARY_EVENT:['Eveniment documentar','Documentary event'],
 OBSERVED_CONFIGURATION:['Configurație observată','Observed configuration'],
 OBSERVED_REFERENCE:['Referință observată','Observed reference'],
 OBSERVED_MEMBERSHIP:['Apartenență observată','Observed membership'],
 SOURCE_EDITION:['Ediție cartografică','Cartographic edition'],
 SOURCE_SNAPSHOT:['Configurație-sursă','Source snapshot'],
 SOURCE_APPROXIMATION:['Aproximare geometrică','Geometry approximation'],
 EDITORIAL_CHAPTER:['Capitol editorial','Editorial chapter'],
 EDITORIAL_CONTEXT:['Context documentar','Documentary context'],
 COMPOSITE_REFERENCE:['Referință compozită','Composite reference']
};
export function perspectiveForTime(time:TemporalQuery):RegistryRow|null{
 const exact=resolveQuery(time);if(exact)return exact;
 if(['l5PerspectiveId','l6PerspectiveId','l7PerspectiveId','l8PerspectiveId','l8Axis','doc1897PerspectiveId'].some(k=>Object.hasOwn(time,k)))return null;
 return registry.find(p=>!p.route.queryField&&p.route.mode===time.mode&&p.route.year===time.year&&p.route.date===time.date)??null;
}
export function UnifiedHistoricalSelector({time,lang,onSelect,mapCounts}:{time:TemporalQuery;lang:Locale;onSelect:(id:string,time:TemporalQuery)=>void;mapCounts?:ReactNode}){
 const active=perspectiveForTime(time),[era,setEra]=useState(active?.era??'ERA-3'),[pick,setPick]=useState(active?.id??'');
 useEffect(()=>{if(active){setEra(active.era);setPick(active.id)}else setPick('')},[active?.id]);
 const items=useMemo(()=>registry.filter(p=>p.era===era),[era]);
 const groups=useMemo(()=>{const m=new Map<string,RegistryRow[]>();for(const p of items){const a=m.get(p.kind)??[];a.push(p);m.set(p.kind,a)}return [...m]},[items]);
 const ro=lang==='ro',label=(k:string)=>typeLabel[k]?.[ro?0:1]??k;
 return <div className="history-unified-selector" data-unified-selector data-active-perspective={active?.id??'source-filter'}>
  <div className="history-unified-active">
   <strong>{active?.labels[lang]??(time.mode==='all'?(ro?'Toate perioadele':'All periods'):time.date??String(time.year))}</strong>
   {active&&<small>{label(active.kind)}</small>}
   {mapCounts}
  </div>
  <label><span>{ro?'Capitol':'Chapter'}<span className="sr-only">{ro?' cronologic':' (chronological)'}</span></span>
   <select data-unified-era value={era} onChange={e=>{setEra(e.target.value);setPick('')}}>
    {chapters.map(c=><option key={c[0]} value={c[0]}>{c[ro?1:2]}</option>)}
   </select>
  </label>
  <label><span>{ro?'Referință':'Reference'} <span className="sr-only">{ro?'istorică':'historical'}</span><span className="history-unified-count">{items.length}/{registry.length}</span></span>
   <select data-unified-perspective value={pick} onChange={e=>{const id=e.target.value;if(!id)return;setPick(id);onSelect(id,nativeQuery(id) as unknown as TemporalQuery)}}>
    <option value="">{ro?'Alege referința…':'Choose reference…'}</option>
    {groups.map(([k,ps])=><optgroup key={k} label={label(k)}>{ps.map(p=><option key={p.id} value={p.id}>{p.labels[lang]}</option>)}</optgroup>)}
   </select>
  </label>
  {items.length===0&&<small>{ro?'Acest capitol nu are o referință dedicată. Consultă filtrele avansate ale surselor.':'No dedicated reference in this chapter. Use advanced source filters.'}</small>}
  <small className="history-unified-note">{ro?'Capitole editoriale, nu intervale juridice.':'Editorial chapters, not legal intervals.'}</small>
 </div>
}
