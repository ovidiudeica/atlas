import {useMemo,useState,useEffect,useRef,type ReactNode} from 'react';
import {EntityCardSection} from './EntityCardSection';
import {l7Perspectives,l7Perspective,l7Time,l7Tree,l7AtTime,l7Relations,l7Locator,l7Record,l7ActualFor,l7HistoricalFor,l7Transfers,l7Restorations,l7Sai,l7Loaded,loadL7Perspective,l7ReverseLoaded,loadL7Reverse,l7ReverseFor,type L7Record} from '../data/historicalL7.mjs';
import type {TemporalQuery} from '../data/atlasTemporal.mjs';
import type { Locale } from '../data/territories';
const fold=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const order:Record<string,number>={county:0,municipality:1,agricultural_sector:2,sector:3,town:4,suburban_commune:5,commune:6};
const groups:Record<string,[string,string]>={county:['Județe','Counties'],municipality:['Municipii','Municipalities'],agricultural_sector:['Sectorul Agricol Ilfov','Ilfov Agricultural Sector'],sector:['Sectoare','Sectors'],town:['Orașe','Towns'],suburban_commune:['Comune suburbane','Suburban communes'],commune:['Comune','Communes']};
const label=(k:string,lang:Locale)=>groups[k]?.[lang==='ro'?0:1]??k;
export function HistoricalL7Selector({lang,time,onTime}:{lang:Locale;time:TemporalQuery;onTime:(t:TemporalQuery)=>void}){
 return <label className="history-l5-selector">{lang==='ro'?'1968–1990 · Județe și comune':'1968–1990 · Counties and communes'}<select data-l7-perspective-selector aria-label={lang==='ro'?'Perspectivă 1968–1990':'1968–1990 perspective'} value={l7Perspective(time)?.id??''} onChange={e=>{if(e.target.value)onTime(l7Time(e.target.value));}}><option value="" disabled>{lang==='ro'?'Alege o referință exactă':'Choose an exact reference'}</option>{l7Perspectives.map(p=><option key={p.id} value={p.id}>{p.reference} · {p.label[lang]}</option>)}</select></label>;
}
// Mount nested content only after opening; searches force matching ancestors open.
function L7Disclosure({initial=false,forced=false,summary,render,className,kind}:{initial?:boolean;forced?:boolean;summary:ReactNode;render:()=>ReactNode;className:string;kind?:string}){
 const [open,setOpen]=useState(initial);
 return <details className={className} data-l7-kind={kind} open={forced||open} onToggle={e=>{if(!forced)setOpen(e.currentTarget.open);}}><summary>{summary}</summary>{(forced||open)&&render()}</details>;
}
function useL7Load(id:string|undefined,reverse=false){
 const [revision,setRevision]=useState(0),[error,setError]=useState(false),[attempt,retry]=useState(0);
 const ready=reverse?l7ReverseLoaded():Boolean(id&&l7Loaded(id));
 useEffect(()=>{if(ready||(!reverse&&!id))return;let live=true;setError(false);
  (reverse?loadL7Reverse():loadL7Perspective(id!)).then(()=>{if(live)setRevision(x=>x+1);},()=>{if(live)setError(true);});
  return()=>{live=false;};
 },[id,reverse,ready,attempt]);
 return {ready,error,revision,retry:()=>retry(x=>x+1)};
}
function L7Loading({lang,error,retry}:{lang:Locale;error:boolean;retry:()=>void}){
 return <p className="source-caveat" role="status">{error?(lang==='ro'?'Datele istorice nu au putut fi încărcate.':'Historical data could not be loaded.'):(lang==='ro'?'Se încarcă datele istorice…':'Loading historical data…')}{error&&<button className="l7-link" onClick={retry}>{lang==='ro'?'Reîncearcă':'Retry'}</button>}</p>;
}
export function HistoricalL7Tree({lang,time,query,selectedId,onChoose}:{lang:Locale;time:TemporalQuery;query:string;selectedId:string|null;onChoose:(r:L7Record)=>void}){
 const p=l7Perspective(time),load=useL7Load(p?.id),rows=useMemo(()=>l7AtTime(time),[time,load.ready,load.revision]),ro=lang==='ro',term=fold(query.trim());
 const structure=useMemo(()=>{const by=new Map(rows.map(r=>[r.id,r])),children=new Map<string|null,L7Record[]>(),parents=new Map<string,string|null>();for(const i of l7Tree(p?.id??'')?.groups.flatMap(g=>g.items)??[]){const r=by.get(i.versionId);if(!r)continue;const par=i.groupedUnderVersionId;parents.set(r.id,par);const a=children.get(par)??[];a.push(r);children.set(par,a);}for(const a of children.values())a.sort((a,b)=>(order[a.kind]??99)-(order[b.kind]??99)||a.name.localeCompare(b.name,lang)||a.id.localeCompare(b.id));const search=new Map(rows.map(r=>[r.id,fold([r.name,r.nameLiteral,r.displayName[lang],r.id].join(' '))]));return {by,children,parents,search};},[rows,p,lang]);
 const found=useMemo(()=>{if(!term)return null;const set=new Set<string>();for(const r of rows)if(structure.search.get(r.id)?.includes(term)){let i:string|null|undefined=r.id;while(i&&!set.has(i)){set.add(i);i=structure.parents.get(i);}}return set;},[rows,term,structure,lang]);
 if(!p)return null;
 if(!load.ready)return <L7Loading lang={lang} error={load.error} retry={load.retry}/>;
 const renderGroups=(parent:string|null)=>{
  const children=(structure.children.get(parent)??[]).filter(r=>!found||found.has(r.id));const by=new Map<string,L7Record[]>();
  for(const r of children){const a=by.get(r.kind)??[];a.push(r);by.set(r.kind,a);}
  return [...by].map(([k,a])=><L7Disclosure key={k} initial={parent===null} forced={Boolean(term)} kind={k} className="history-geodata-category history-l5-group" summary={<>{label(k,lang)} · {a.length}</>} render={()=>a.map(r=><div key={r.id} className="history-tree-node">
   <div className="history-tree-version-row history-l5-row" data-l7-version-id={r.id}><button type="button" className={'history-tree-name'+(selectedId===r.id?' is-selected':'')} aria-current={selectedId===r.id?'true':undefined} onClick={()=>onChoose(r)}>{r.displayName[lang]}</button></div>
   {(structure.children.get(r.id)?.length??0)>0&&<L7Disclosure forced={Boolean(term)} className="history-tree-children" summary={<>{ro?'Subunități documentate':'Documented units'} · {structure.children.get(r.id)?.length}</>} render={()=>renderGroups(r.id)}/>}
  </div>)}/>);
 };
 const later=p.reference>='1981-01-23';const transfers=l7Transfers.filter(e=>e.reference<=p.reference&&(!term||fold(e.name+' '+e.former+' '+e.later).includes(term)));
 return <section className="history-geodata-category history-l5-tree l7-tree" data-l7-perspective={p.id}><h3>{p.label[lang]}</h3><p className="source-caveat" data-l7-coverage>{p.coverageWarning[lang]}</p><p className="l7-summary">{p.documentaryCount} · {ro?'Referință documentară, nu interval. Fără poligoane admise.':'Documentary reference, not a validity interval. No admitted polygons.'}</p>{renderGroups(null)}{found?.size===0&&<p role="status">{ro?'Nicio înregistrare potrivită.':'No matching record.'}</p>}
 {later&&<details className="history-geodata-category history-l5-group"><summary>{ro?'Sectorul Agricol Ilfov — componență documentată':'Ilfov Agricultural Sector — documented membership'}</summary><p>{ro?'Repere distincte, nu inventar exhaustiv al tuturor modificărilor.':'Separate references, not an exhaustive ledger of changes.'}</p>{l7Sai.filter(s=>s.reference<=p.reference).map(s=><details key={s.reference}><summary>{s.reference} · {s.communes} + {s.towns}</summary><p>{s.members.map(m=>m.name).join(', ')}</p></details>)}</details>}
 {transfers.length>0&&<details className="history-geodata-category history-l5-group"><summary>{ro?'Transferuri administrative documentate':'Documented administrative transfers'} · {transfers.length}</summary><ul>{transfers.map(e=><li key={e.id}>{e.reference} · {e.name}: {e.former} → {e.later} · {e.act}</li>)}</ul></details>}
 {p.reference==='1990-01-23'&&<details className="history-geodata-category history-l5-group"><summary>{ro?'Succesiuni documentate din 1989–1990':'Documented 1989–1990 successions'} · {l7Restorations.length}</summary><ul>{l7Restorations.filter(e=>!term||fold(e.name+' '+e.county).includes(term)).map(e=><li key={e.county+e.name}>{e.name} ({e.county}) · {e.restoration??'—'} · {Array.isArray(e.destination)?e.destination.join(', '):e.destination??'—'}</li>)}</ul></details>}</section>;
}
export function HistoricalL7Card({record:r,lang,onActual}:{record:L7Record;lang:Locale;onActual:(id:string)=>void}){
 const ro=lang==='ro',l=l7Locator(r.documentaryLocatorId),p=l7Perspectives.find(p=>p.id===r.perspectiveId),links=l7ActualFor(r.id),rels=l7Relations(r.id);
 return <section id="history-source-reference" className="detail-content history-entity-detail" data-historical-card-id={r.id}><div className="entity-card history-l5-card" data-l7-card={r.id}><header className="entity-title"><div><p className="history-card-family">{ro?'Perspectivă politico-administrativă':'Political-administrative perspective'}</p><h3>{r.displayName[lang]}</h3><small>{r.reference}</small></div></header><p className="source-caveat">{p?.coverageWarning[lang]} · {r.geometryWarning[lang]}</p>
 <EntityCardSection title={ro?'Identitate și apartenență':'Identity and affiliation'} kind="identity"><p>{ro?'Atestare documentară; continuitatea instituțională și intervalul juridic nu sunt deduse din nume.':'Documentary attestation; institutional continuity and legal interval are not inferred from the name.'}</p><p>{r.nameLiteral}</p><details><summary>{ro?'Coduri probatorii':'Evidence codes'}</summary><p>{r.identity} · {r.existence} · {r.affiliation}</p></details></EntityCardSection>
 <EntityCardSection title={ro?'Relații documentare':'Documentary relationships'} kind="administrative">{rels.length?<ul>{rels.map(x=><li key={x.id}>{l7Record(x.object)?.displayName[lang]} · {x.territorialParent?(ro?'Subordonare explicită':'Explicit subordination'):(ro?'Context documentar, nu subordonare certificată':'Documentary context, not certified subordination')}</li>)}</ul>:<p>{ro?'Fără părinte direct calificat în această referință.':'No qualified direct parent in this reference.'}</p>}</EntityCardSection>
 <EntityCardSection title={ro?'Geometrie și drepturi':'Geometry and rights'} kind="cartographic"><p>{ro?'Fără substituire ACTUAL, fără extrapolare temporală. Evidențierea pe hartă este dezactivată.':'No ACTUAL substitution or temporal extrapolation. Map highlighting is disabled.'}</p></EntityCardSection>
 <EntityCardSection title={ro?'Surse și locatori':'Sources and locators'} kind="records"><p>{p?.act}</p><p data-l7-locator={r.documentaryLocatorId}>{l?.stage} · {l?.file} · {l?.locator}</p></EntityCardSection>
 {links.length>0&&<EntityCardSection title={ro?'Corespondențe ACTUAL':'ACTUAL correspondences'} kind="administrative"><p>{ro?'Legături nominale/documentare, nu echivalență teritorială.':'Nominal/documentary links, not territorial equivalence.'}</p>{links.map(b=><button key={b.actualId} type="button" className="l7-link" data-l7-actual={b.actualId} onClick={()=>onActual(b.actualId)}>{b.actualName} · ACTUAL</button>)}</EntityCardSection>}</div></section>;
}
export function L7ActualLinks({id,lang,onHistorical}:{id:string;lang:Locale;onHistorical:(r:L7Record)=>void}){
 const load=useL7Load(undefined,true),[limit,setLimit]=useState(12),[busy,setBusy]=useState<string|null>(null),[failed,setFailed]=useState(false);
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const links=l7ReverseFor(id);
 if(!load.ready)return <L7Loading lang={lang} error={load.error} retry={load.retry}/>;
 if(!links.length)return null;
 return <EntityCardSection title={lang==='ro'?'Referințe istorice 1968–1990':'Historical references 1968–1990'} kind="administrative"><p>{lang==='ro'?'Corespondențe nominale, fără transfer geometric.':'Nominal correspondences, without geometry transfer.'}</p><ul>{links.slice(0,limit).map(b=><li key={b.versionId}><button type="button" className="l7-link" data-l7-historical={b.versionId} disabled={busy!==null} onClick={async()=>{setBusy(b.versionId);setFailed(false);try{await loadL7Perspective(b.perspectiveId);const r=l7Record(b.versionId);if(!r)throw Error('Missing record');if(alive.current)onHistorical(r);}catch{if(alive.current)setFailed(true);}finally{if(alive.current)setBusy(null);}}}>{b.reference} · {b.displayName[lang]}</button></li>)}</ul>{failed&&<p role="alert">{lang==='ro'?'Încărcare eșuată. Reîncearcă.':'Load failed. Try again.'}</p>}{links.length>limit&&<button className="l7-link" onClick={()=>setLimit(x=>x+12)}>{lang==='ro'?'Mai multe':'More'}</button>}</EntityCardSection>;
}
