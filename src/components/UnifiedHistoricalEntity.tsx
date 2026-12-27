import {useEffect,useState,useRef,useMemo} from 'react';
import type {ReactNode} from 'react';
import type {UnifiedHistoricalModel,SearchHit,SearchCursor} from '../data/unifiedHistoricalContracts.mjs';
import type {Entity,Version,Relationship,GeometryUse,Source} from '../data/unifiedHistorical.mjs';
import './unifiedHistoricalEntity.css';
import type { Locale } from '../data/territories';
export type CardProjection={entity?:Entity;version?:Version;relationships?:readonly Relationship[];geometryUses?:readonly GeometryUse[];sources?:readonly Source[];unresolved?:readonly Record<string,unknown>[];coverage?:string;actualCount?:number;assertedEntities?:readonly Entity[];assertedVersions?:readonly Version[]};
const labels:Record<string,[string,string]>={
 identity:['Identitate','Identity'],institutionalExistence:['Existență instituțională','Institutional existence'],membership:['Apartenență','Membership'],institutionalImplementation:['Implementare','Implementation'],continuousInterval:['Interval juridic continuu','Continuous legal interval'],geometry:['Geometrie','Geometry'],boundaryPrecision:['Precizia hotarului','Boundary precision'],rights:['Drepturi','Rights'],documentary:['Atestare documentară','Documentary attestation'],normativeDate:['Data normativă','Normative date'],observedMembership:['Apartenență observată','Observed membership'],observedExistence:['Existență / apartenență observată','Observed existence / membership']
};
const axes=['identity','institutionalExistence','membership','institutionalImplementation','continuousInterval','geometry','rights'];
const textOf=(v:unknown)=>typeof v==='string'?v:typeof v==='number'?String(v):v==null?'—':JSON.stringify(v);
export function UnifiedEntityPresentation({lang,name,nativeId,family,scope,projection,loading,children}:{lang:Locale;name:string;nativeId:string;family:string;scope:string;projection:CardProjection|null;loading:boolean;children:ReactNode}){
 const ro=lang==='ro',v=projection?.version,e=projection?.entity;
 // HIST-L8's native existence field grades observed existence/membership, not effective institutional existence.
 // Preserve the native grade; specialize only the presentation axis and keep institutional existence unqualified.
 const displayAxis=(axis:string)=>(family==='HIST-L8'||family==='DOC1897')&&axis==='institutionalExistence'?'observedExistence':axis;
 const unique=useMemo(()=>{const seen=new Set<string>();return [...(e?.qualification??[]),...(v?.qualification??[])].map(q=>({...q,axis:displayAxis(q.axis)})).filter(q=>{const k=JSON.stringify([q.axis,q.nativeGrade,q.grade]);if(seen.has(k))return false;seen.add(k);return true})},[e,v,family]);
 const distinct=[...new Set([...axes,...unique.map(q=>q.axis)])];
 const title=(k:string)=>labels[k]?.[ro?0:1]??k;
 const nativeEvidenceRef=useRef<HTMLElement>(null);
 const type=e?.kind??family;
 const typeLabel=type==='DOCUMENTARY_RECORD_NOT_INSTITUTIONAL_IDENTITY'?(ro?'Atestare documentară, nu identitate instituțională':'Documentary assertion, not institutional identity'):type;
 return <div className="history-unified-entity" data-unified-entity={nativeId} data-unified-entity-scope={scope}>
  <section className="history-entity-summary">
   <header className="entity-title"><div><small>{ro?'Referință istorică individuală':'Individual historical reference'} · {family}</small><h3>{name}</h3><small>{scope}</small></div></header>
   <p className="history-entity-kind">{ro?'Tip de prezentare':'Presentation type'}: {typeLabel}</p>
   <button type="button" className="history-native-jump" onClick={()=>{nativeEvidenceRef.current?.focus({preventScroll:true});nativeEvidenceRef.current?.scrollIntoView({block:'start'})}}>{ro?'Dovezi, atribuiri și acțiuni ↓':'Evidence, attribution and actions ↓'}</button>
   {!loading&&!projection&&<p className="source-caveat" data-unified-projection-fallback>{ro?'Proiecție comună indisponibilă; fișa nativă rămâne referința autorizată.':'Common projection unavailable; the native record remains authoritative.'}</p>}
   {loading&&<p role="status">{ro?'Se încarcă calificările…':'Loading qualifications…'}</p>}
   <section className="history-entity-section" data-unified-card-section="qualification">
    <h4>{ro?'Calificări independente':'Independent qualifications'}</h4>
    <p className="history-entity-note">{ro?'UNKNOWN = necalificat în proiecția comună; consultă dovezile native. Un PASS pe o axă nu certifică celelalte.':'UNKNOWN = not qualified in the common projection; consult native evidence. A PASS on one axis does not certify another.'}</p>
    <dl>{distinct.map(axis=>{const q=unique.filter(x=>x.axis===axis);return <div key={axis} data-unified-qualification-axis={axis}><dt>{title(axis)}</dt><dd>{q.length?q.map((x,i)=><span key={i} data-qualification={x.grade} className="history-entity-grade" title={x.reason??undefined}><strong>{x.grade}</strong>{x.nativeGrade!==x.grade&&<small>{x.nativeGrade}</small>}</span>):<span data-qualification="UNKNOWN">UNKNOWN</span>}</dd></div>})}</dl>
   </section>
   <details className="history-entity-section" data-unified-card-section="temporal"><summary>{ro?'Temporalitate și identitate':'Time and identity'}</summary><dl>
    <div><dt>{ro?'Referință':'Reference'}</dt><dd>{v?.reference.date??v?.reference.year??scope}</dd></div>
    <div><dt>{ro?'Fereastră-sursă':'Source window'}</dt><dd>{textOf(v?.reference.sourceWindow)}</dd></div>
    <div><dt>{ro?'Interval juridic':'Legal interval'}</dt><dd>{ro?'Necertificat prin acest adaptor':'Not certified by this adapter'}</dd></div>
    <div><dt>{ro?'Identificator nativ':'Native identifier'}</dt><dd>{nativeId}</dd></div>
    {e&&<div><dt>{ro?'Identificator de prezentare (nu dovadă de identitate)':'Presentation identifier (not identity evidence)'}</dt><dd>{e.id}</dd></div>}
   </dl></details>
   <details className="history-entity-section" data-unified-card-section="relations"><summary>{ro?'Relații și referințe nerezolvate':'Relationships and unresolved references'} · {projection?.relationships?.length??0}</summary>
    {projection?.relationships?.map(r=><div className="history-entity-relation" key={r.id}><strong>{r.treeRole}</strong><p>{r.type} · {r.toVersionId??(ro?'Destinație necalificată':'Unqualified endpoint')}</p>{r.qualification.map((q,i)=><small key={i}>{title(q.axis)} · {q.nativeGrade} </small>)}</div>)}
    {projection?.unresolved?.map((r,i)=><p key={i}>{textOf(r.target)} · {textOf(r.reason)}</p>)}
    <p className="history-entity-note">{ro?'Grupările editoriale nu sunt părinți administrativi. Relațiile native detaliate sunt mai jos.':'Editorial groups are not administrative parents. Detailed native relationships follow below.'}</p>
   </details>
   <details className="history-entity-section" data-unified-card-section="geometry"><summary>{ro?'Geometrie și drepturi':'Geometry and rights'}</summary>
    {projection?.geometryUses?.map(g=><p key={g.id}>{g.useKind} · {g.sourceEpoch??'—'} · {g.runtimeDecision}<br/>{g.warning}</p>)}
    <p className="history-entity-note">{ro?'Accesul geometric este controlat exclusiv de funcțiile native; proiecția nu acordă drepturi suplimentare.':'Geometry access is controlled exclusively by native functions; the projection grants no additional rights.'}</p>
   </details>
   <details className="history-entity-section" data-unified-card-section="sources"><summary>{ro?'Proveniență și locatori':'Provenance and locators'} · {v?.sourceLocators.length??0}</summary>
    {projection?.sources?.filter(s=>s.visibility==='PUBLIC').map(s=><p key={s.id}>{s.title} · {s.type}</p>)}
    {v?.sourceLocators.filter(l=>l.visibility==='PUBLIC').map((l,i)=><p key={i}>{l.nativeLocator}</p>)}
   </details>
   <details className="history-entity-section" data-unified-card-section="actual"><summary>ACTUAL{projection?.actualCount!==undefined?' · '+projection.actualCount:''}</summary><p>{projection?.actualCount!==undefined?(ro?'Corespondențe native certificate: ':'Certified native links: ')+projection.actualCount:(ro?'Nicio corespondență suplimentară dedusă de adaptor.':'No additional correspondence inferred by the adapter.')}</p><p className="history-entity-note">{ro?'Accesează legăturile certificate în dovezile native de mai jos.':'Use the certified links in the native evidence below.'}</p></details>
   {(projection?.assertedEntities?.length||projection?.assertedVersions?.length)?<details className="history-entity-section" data-unified-card-section="assertions"><summary>{ro?'Atestări individuale incluse':'Embedded individual assertions'}</summary>
    {projection.assertedEntities?.map(x=><div className="history-entity-relation" key={x.id}><strong>{x.names[lang]??x.id}</strong><small>{x.native.nativeId} · {x.kind}</small>{x.qualification.map((q,i)=><p key={i}>{title(displayAxis(q.axis))} · {q.grade} · {q.nativeGrade}</p>)}</div>)}
    {projection.assertedVersions?.map(x=><div className="history-entity-relation" key={x.id}><strong>{x.native.nativeId}</strong><small>{x.reference.date??'—'}</small>{x.qualification.map((q,i)=><p key={i}>{title(displayAxis(q.axis))} · {q.grade} · {q.nativeGrade}</p>)}</div>)}
    <p className="history-entity-note">{ro?'Atestările sunt distincte; nu reprezintă o contopire a identităților.':'Assertions are distinct; they do not merge identities.'}</p></details>:null}
   <details className="history-entity-section" data-unified-card-section="technical"><summary>{ro?'Metadate tehnice':'Technical metadata'}</summary><dl><div><dt>ID</dt><dd>{nativeId}</dd></div><div><dt>{ro?'Perspectivă':'Perspective'}</dt><dd>{scope}</dd></div><div><dt>{ro?'Versiune de prezentare':'Presentation version'}</dt><dd>{v?.id??'—'}</dd></div></dl></details>
  </section>
  <section ref={nativeEvidenceRef} tabIndex={-1} aria-label={ro?'Dovezi native':'Native evidence'} data-unified-native-evidence className="history-entity-native"><h4>{ro?'Dovezi native, atribuiri și acțiuni certificate':'Native evidence, attribution and certified actions'}</h4>{children}</section>
 </div>
}
export function UnifiedHistoricalSearch({model,loadModel,scope,lang,onChoose,onActual}:{model:UnifiedHistoricalModel;loadModel:(scope:string)=>Promise<UnifiedHistoricalModel>;scope:string|null;lang:Locale;onChoose:(hit:SearchHit)=>void;onActual:(query:string)=>void}){
 const ro=lang==='ro',[mode,setMode]=useState('current'),[query,setQuery]=useState(''),[submitted,setSubmitted]=useState(''),[hits,setHits]=useState<readonly SearchHit[]>([]),[cursor,setCursor]=useState<SearchCursor|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[more,setMore]=useState(0),[request,setRequest]=useState(0);
 const active=mode==='current'?scope:mode==='global'?'ALL_PUBLIC_PERSPECTIVES':mode==='ohm'?'OHM_SOURCE_OBSERVATIONS':mode==='rohgis'?'ROHGIS_SOURCE_OBSERVATIONS':null;
 useEffect(()=>{setHits([]);setCursor(null);setSubmitted('');setError('');setBusy(false);setMore(0)},[active,mode]);
 useEffect(()=>{
  if(!active||!submitted)return;const controller=new AbortController();let live=true;setBusy(true);setError('');
  loadModel(active).then(m=>{controller.signal.throwIfAborted();return m.search({scope:active,query:submitted,limit:40,cursor:more?cursor:null,signal:controller.signal})}).then(p=>{if(live){setHits(old=>more?[...old,...p.results]:p.results);setCursor(p.nextCursor);setBusy(false)}}).catch(e=>{if(live){setError(String(e));setBusy(false)}});return()=>{live=false;controller.abort()};
 },[model,active,submitted,more,request]);
 function submit(){const q=query.trim();if(!q)return;if(mode==='actual'){onActual(q);return}setHits([]);setCursor(null);setMore(0);setSubmitted(q);setRequest(n=>n+1);}
 return <details className="history-cross-search" data-unified-search><summary>{ro?'Căutare în cataloage':'Catalogue search'}</summary>
  <form onSubmit={e=>{e.preventDefault();submit()}}>
   <label>{ro?'Domeniu':'Scope'}<select data-unified-search-scope value={mode} onChange={e=>{setSubmitted('');setCursor(null);setMore(0);setHits([]);setMode(e.target.value)}}><option value="current" disabled={!scope}>{ro?'Perspectiva selectată':'Selected perspective'}</option><option value="global">{ro?'Toate perspectivele istorice':'All historical perspectives'}</option><option value="ohm">OHM · {ro?'Observații-sursă':'Source observations'}</option><option value="rohgis">RoHGIS · {ro?'Observații-sursă':'Source observations'}</option><option value="actual">ACTUAL</option></select></label>
   <label>{ro?'Denumire sau identificator exact':'Name or exact identifier'}<input data-unified-search-query value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <button type="submit" disabled={!query.trim()||(!active&&mode!=='actual')}>{ro?'Caută':'Search'}</button>
  </form>
  {busy&&<p role="status">{ro?'Se indexează la cerere…':'Indexing on demand…'} <button type="button" onClick={()=>{setSubmitted('');setHits([]);setCursor(null);setMore(0);setBusy(false)}}>{ro?'Anulează':'Cancel'}</button></p>}
  {error&&<p role="alert">{error}</p>}
  {submitted&&!busy&&!hits.length&&!error&&<p>{ro?'Niciun rezultat':'No results'}</p>}
  <div aria-live="polite" className="history-search-count">{submitted&&!busy&&!error?(ro?'Rezultate afișate: ':'Results shown: ')+hits.length:''}</div><div data-unified-search-results aria-busy={busy}>{hits.map((h,i)=><button key={h.scopeId+':'+h.nativeId+':'+i} type="button" data-unified-search-result={h.nativeId} onClick={()=>onChoose(h)}><strong>{h.name??h.nativeId}</strong><small>{h.perspectiveId??h.scopeId} · {h.kind} · {h.nativeId}</small></button>)}</div>
  {cursor&&!busy&&<button type="button" data-unified-search-more onClick={()=>setMore(n=>n+1)}>{ro?'Mai multe rezultate':'More results'}</button>}
 </details>
}
