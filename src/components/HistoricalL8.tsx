import {useEffect,useMemo,useState} from 'react';
import {EntityCardSection} from './EntityCardSection';
import {l8Perspectives,l8Perspective,l8Time,l8AtTime,l8Loaded,loadL8Data,l8Counts,l8Context,l8Rpl,l8Attribution,l8MapPolicy,l8ActualFor,l8HistoricalFor,type L8Axis,type L8Record} from '../data/historicalL8.mjs';
import type {TemporalQuery} from '../data/atlasTemporal.mjs';
import type { Locale } from '../data/territories';
const axes:L8Axis[]=['documentary','observed','source'];
const first=(axis:L8Axis)=>l8Perspectives.find(p=>p.axis===axis)!;
const fold=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const translate=(k:string,ro:boolean)=>{
 const labels:Record<string,[string,string]>={RANK_CHANGE:['Schimbări de rang','Rank changes'],RENAME:['Redenumiri','Renamings'],CREATION:['Înființări','Establishments'],RESTORATION:['Reînființări','Restorations'],TRANSFER_AS_STATED:['Transferuri documentate','Documented transfers'],COMPOSITION_ASSERTION:['Componență documentată','Documented composition'],OBSERVED_MEMBERSHIP:['Apartenențe observate','Observed memberships'],ABROGATION:['Abrogări','Repeals'],COUNTY_STATUS:['Statut județean','County status'],FUNCTIONAL_REGIME:['Regim funcțional','Functional regime']};
 return labels[k]?.[ro?0:1]??k.replaceAll('_',' ');
};
export function HistoricalL8Selector({lang,time,onTime}:{lang:Locale;time:TemporalQuery;onTime:(t:TemporalQuery)=>void}){
 const p=l8Perspective(time),ro=lang==='ro',axis=p?.axis??'documentary';
 return <section className="history-geodata-category history-l5-group" data-l8-selector>
  <h3>{ro?'1990–ACTUAL · Evoluție administrativă':'1990–present · Administrative evolution'}</h3>
  <label className="history-l5-selector">{ro?'Tip de perspectivă':'Perspective type'}<select aria-label={ro?'Axa HIST-L8':'HIST-L8 axis'} data-l8-axis value={p?.axis??''} onChange={e=>{if(axes.includes(e.target.value as L8Axis))onTime(l8Time(first(e.target.value as L8Axis).id));}}>
   <option value="" disabled>{ro?'Alege o axă':'Choose an axis'}</option>
   <option value="documentary">{ro?'Legislativă / documentară':'Legislative / documentary'}</option><option value="observed">{ro?'Configurație observată':'Observed configuration'}</option><option value="source">{ro?'Ediție cartografică':'Cartographic edition'}</option>
  </select></label>
  <label className="history-l5-selector">{ro?'Referință explicită':'Explicit reference'}<select data-l8-perspective-selector aria-label={ro?'Perspectivă post-1990':'Post-1990 perspective'} value={p?.id??''} onChange={e=>{if(e.target.value)onTime(l8Time(e.target.value));}}>
   <option value="" disabled>{ro?'Alege o referință':'Choose a reference'}</option>
   {axis==='documentary'?<>
    <optgroup label={ro?'Capitole de navigare':'Navigation chapters'}>{l8Perspectives.filter(x=>x.axis===axis&&x.kind!=='point').map(x=><option key={x.id} value={x.id}>{x.labels[lang]} · {x.count}</option>)}</optgroup>
    <optgroup label={ro?'Repere punctuale':'Documentary points'}>{l8Perspectives.filter(x=>x.axis===axis&&x.kind==='point').map(x=><option key={x.id} value={x.id}>{x.labels[lang]} · {x.count}</option>)}</optgroup>
   </>:l8Perspectives.filter(x=>x.axis===axis).map(x=><option key={x.id} value={x.id}>{x.labels[lang]}</option>)}
  </select></label>
  <p className="source-caveat">{ro?'Axele sunt independente. Referințele nu constituie intervale juridice certificate.':'Axes are independent. References do not constitute certified legal intervals.'}</p>
 </section>;
}
function IlfovEvidence({lang}:{lang:Locale}){
 const ro=lang==='ro';
 return <details className="history-geodata-category history-l5-group" data-l8-ilfov open>
  <summary>{ro?'Sectorul Agricol Ilfov – județul Ilfov · repere probatorii':'Ilfov Agricultural Sector – Ilfov County · evidence references'}</summary>
  <p className="source-caveat">{ro?'Context documentar păstrat din dosarul sigilat; nu constituie admiterea identității sau a succesiunii juridice.':'Documentary context retained from the sealed dossier; not admission of identity or legal succession.'}</p>
  <ul>{l8Context.map(x=><li key={x.id} data-l8-context-id={x.id}><strong>{x.act}</strong> · {translate(x.category,ro)}<br/>{x.date??(ro?'Dată necalificată':'Unqualified date')} · {x.documentary} · {ro?'identitate':'identity'} {x.identity} · {ro?'implementare':'implementation'} {x.implementation}<br/><small>{x.id} · {x.locator||'—'}</small></li>)}</ul>
 </details>;
}
function RecordCluster({rows,lang,selectedId,onChoose,query,title}:{rows:L8Record[];lang:Locale;selectedId:string|null;onChoose:(r:L8Record)=>void;query:string;title:string}){
 const [limit,setLimit]=useState(40),ro=lang==='ro';
 return <details className="history-geodata-category history-l5-group" open={Boolean(query)||undefined}>
  <summary>{title} · {rows.length}</summary>
  {rows.slice(0,limit).map(r=><div key={r.id} className="history-tree-node"><div className="history-tree-version-row history-l5-row" data-l8-record-id={r.recordId}>
   <button type="button" className={'history-tree-name'+(selectedId===r.id?' is-selected':'')} aria-current={selectedId===r.id?'true':undefined} onClick={()=>onChoose(r)}>{r.name} <small>· {r.kind==='relation'?(ro?'relație':'relation'):r.kind==='observation'?(ro?'observat':'observed'):(ro?'act':'act')} · {r.act??r.source}</small></button>
  </div></div>)}
  {rows.length>limit&&<button type="button" onClick={()=>setLimit(x=>x+40)}>{ro?'Mai multe':'More'} · {rows.length-limit}</button>}
 </details>;
}
export function HistoricalL8Tree({lang,time,query,selectedId,onChoose}:{lang:Locale;time:TemporalQuery;query:string;selectedId:string|null;onChoose:(r:L8Record)=>void}){
 const p=l8Perspective(time),ro=lang==='ro',term=fold(query.trim()),[loaded,setLoaded]=useState(l8Loaded),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;if(p&&p.axis!=='source'&&p.kind!=='context'){setError('');loadL8Data().then(()=>{if(active)setLoaded(true);}).catch(e=>{if(active)setError(String(e));});}return()=>{active=false;};},[p?.id,retry]);
 const rows=useMemo(()=>loaded?l8AtTime(time):[],[time,loaded]);
 const groups=useMemo(()=>{const by=new Map<string,Map<string,L8Record[]>>();
  for(const r of rows){const hay=fold([r.name,r.county,r.category,r.act,r.recordId,r.date,r.before,r.after,r.parent,r.source,r.references?.join(' '),r.entities?.map(e=>e.id+' '+e.names.join(' ')).join(' '),r.versions?.map(v=>v.id+' '+v.state).join(' ')].join(' '));if(term&&!hay.includes(term))continue;
   const county=r.county??(ro?'Context neatribuit':'Unassigned context');let g=by.get(county);if(!g){g=new Map();by.set(county,g);}const k=r.kind+'|'+r.category;const a=g.get(k)??[];a.push(r);g.set(k,a);}
  return [...by.entries()].sort(([a],[b])=>a.localeCompare(b,lang)).map(([county,g])=>({county,clusters:[...g.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([key,rs])=>({key,rows:rs.sort((a,b)=>a.name.localeCompare(b.name,lang)||a.recordId.localeCompare(b.recordId))}))}));
 },[rows,term,ro,lang]);
 if(!p)return null;
 const policy=l8MapPolicy(time);
 return <section className="history-geodata-category history-l5-tree" data-l8-perspective={p.id} data-l8-axis-active={p.axis}>
  <h3>{p.labels[lang]}</h3>
  <p className="source-caveat">{ro?'Acoperire parțială. Fără intervale juridice continue, fără părinte direct certificat și fără geometrie istorică admisă.':'Partial coverage. No continuous legal intervals, certified direct parent or admitted historical geometry.'}</p>
  {p.axis==='source'?<div data-l8-raster-hold>
    <p>{ro?'Ediția sursei, nu dată de reformă':'Source edition, not a reform date'} · {p.year} · {p.count} {ro?'observații ale sursei':'source observations'}</p>
    <p>{ro?'Referință națională':'National reference'}: {p.referenceWindow?.join(' – ')??(ro?'Necertificată':'Not certified')} · {p.temporalGrade}</p>
    <p role="status">{ro?'Hartă neactivată — drepturi de publicare HOLD. Niciun vector restricționat nu este livrat.':'Map disabled — publication rights HOLD. No restricted vector delivery.'}</p>
    <p>{policy.attribution[lang]} · GISCO / Eurostat</p>
   </div>:p.kind==='context'?<IlfovEvidence lang={lang}/>:<>
    {p.kind==='chapter'&&(p.id==='L8-C01'||p.id==='L8-C02')&&<IlfovEvidence lang={lang}/>}
    {error?<p role="alert">{error} <button onClick={()=>setRetry(x=>x+1)}>{ro?'Reîncearcă':'Retry'}</button></p>:!loaded?<p role="status">{ro?'Se încarcă referințele':'Loading references'}</p>:p.kind==='rpl'?<div data-l8-rpl><p>{ro?'Comparații statistice ale edițiilor COMM cu recensământul, nu inventar juridic al UAT.':'Statistical comparisons of COMM editions with the census, not a legal administrative inventory.'}</p><ul>{l8Rpl(time).map(x=><li key={x.edition}>COMM {x.edition} · {x.matches}/{x.sourceCount}</li>)}</ul></div>:<>
      <p>{rows.length} {ro?'afirmații admise la nivelul relevant':'assertions admitted at the relevant level'} · {ro?'grupare contextuală, nu arbore canonic':'contextual grouping, not a canonical tree'}</p>
      {groups.map(g=><details key={g.county} className="history-geodata-category history-l5-group" open={Boolean(term)||undefined}><summary>{g.county} · {g.clusters.reduce((n,c)=>n+c.rows.length,0)}</summary>{g.clusters.map(c=><RecordCluster key={c.key+'|'+term} rows={c.rows} title={translate(c.key.split('|')[1],ro)} query={term} selectedId={selectedId} lang={lang} onChoose={onChoose}/>)}</details>)}
      {!groups.length&&<p role="status">{ro?'Nicio înregistrare admisă pentru această referință sau căutare.':'No admitted record for this reference or search.'}</p>}
    </>}
   </>}
  <p className="source-caveat">{ro?'Registrul integral păstrează pozițiile condiționate, neadmise în arbore.':'The full register retains conditional records, not admitted into the tree.'} {l8Counts.holdEvents} / {l8Counts.holdRelations}.</p>
 </section>;
}
export function HistoricalL8Card({record:r,lang,onActual}:{record:L8Record;lang:Locale;onActual:(id:string)=>void}){
 const ro=lang==='ro',links=l8ActualFor(r.recordId);
 return <section className="detail-content history-entity-detail" data-historical-card-id={r.id}><div className="entity-card history-l5-card" data-l8-card={r.recordId}>
  <header className="entity-title"><div><p className="history-card-family">{ro?'Referință politico-administrativă post-1990':'Post-1990 political-administrative reference'}</p><h3>{r.name}</h3><small>{r.act??r.source} · {r.recordId}</small></div></header>
  <p className="source-caveat">{ro?'Afirmație documentară sau observație punctuală; identitatea, apartenența și aplicarea efectivă rămân calificate independent.':'Documentary assertion or point observation; identity, membership and implementation remain independently qualified.'}</p>
  <EntityCardSection title={ro?'Identitate și atestare':'Identity and attestation'} kind="identity"><p>{r.county??'—'} · {translate(r.category,ro)}</p><p>{ro?'Documentar':'Documentary'}: {r.documentary} · {ro?'Identitate':'Identity'}: {r.identity} · {ro?'Existență/apartenență observată':'Observed existence/membership'}: {r.existence??r.grade??'—'}</p>
    {r.entities?.map(e=><p key={e.id}>{e.names.join(' / ')} · {e.id} · {e.level} · {e.identity}</p>)}
  </EntityCardSection>
  <EntityCardSection title={ro?'Eveniment și apartenență':'Event and membership'} kind="administrative">
   {r.date&&<p>{ro?'Data din registru':'Register date'}: {r.date} · {r.dateGrade} · {r.dateStatus}</p>}
   <p>{r.before??'—'} → {r.after??r.parent??'—'}</p><p>{ro?'Aplicare efectivă':'Implementation'}: {r.implementation??'HOLD'} · {ro?'Interval continuu':'Continuous interval'}: {r.interval}</p>
   {r.source&&<p>{r.source} · {r.relation} · {r.grade} · {r.type}</p>}
   <p>{ro?'Părintele menționat nu este o relație teritorială directă certificată.':'The mentioned parent is not a certified direct territorial relationship.'}</p>
  </EntityCardSection>
  {Boolean(r.versions?.length)&&<EntityCardSection title={ro?'Versiuni individuale':'Individual versions'} kind="records">{r.versions?.map(v=><p key={v.id} data-l8-version-id={v.id}>{v.id} · {v.axis} · {v.state??'—'} · {v.date??'—'} · {v.dateGrade} · {v.identity}<br/>{ro?'Următorul reper documentat':'Next documented point'}: {v.nextDate??'—'} · {ro?'Interval':'Interval'} {v.interval}</p>)}</EntityCardSection>}
  <EntityCardSection title={ro?'Geometrie și drepturi':'Geometry and rights'} kind="cartographic"><p data-l8-no-geometry>{ro?'Geometrie istorică necertificată. Evidențierea și localizarea sunt dezactivate; fără substituire ACTUAL.':'Historical geometry not certified. Highlighting and locating disabled; no ACTUAL substitution.'} · {r.geometry} · {r.rights??'HOLD'}</p></EntityCardSection>
  <EntityCardSection title={ro?'Surse și locatori':'Sources and locators'} kind="records"><p>HIST-L8.3 · {r.act??r.source} · {r.locator??'—'} · {r.recordId}</p><p>{r.references?.join(' · ')}</p></EntityCardSection>
  <EntityCardSection title={ro?'Corespondențe ACTUAL':'ACTUAL correspondences'} kind="administrative">{links.length?links.map(b=><button type="button" key={b.actualId} onClick={()=>onActual(b.actualId)}>{b.actualName} · {b.type}</button>):<p>{ro?'Nicio corespondență individuală admisă; codurile candidate nu constituie legături.':'No individually admitted correspondence; candidate codes are not links.'}</p>}</EntityCardSection>
 </div></section>;
}
export function L8ActualLinks({id,lang,onHistorical}:{id:string;lang:Locale;onHistorical:(r:L8Record)=>void}){
 const links=l8HistoricalFor(id);if(!links.length)return null;
 return <EntityCardSection title={lang==='ro'?'Referințe istorice post-1990':'Post-1990 historical references'} kind="administrative">{links.map(b=><button key={b.recordId+'|'+b.perspectiveId} type="button" onClick={()=>{void loadL8Data().then(()=>{const r=l8AtTime(l8Time(b.perspectiveId)).find(x=>x.recordId===b.recordId);if(r)onHistorical(r);});}}>{b.recordId} · {b.type}</button>)}</EntityCardSection>;
}
