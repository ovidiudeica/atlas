import {useEffect,useMemo,useRef,useState} from 'react';
import type {Territory,Locale} from '../data/territories';
import {lookupKeys,loadGeometryShard} from '../data/territories';
import {loadGeodataSourceIndex,loadGeodataSharedAsset,type GeodataSourceEntry,type GeodataSourceFeature} from '../data/historicalGeodata.mjs';
import {loadRohgis1930Catalog,toRohgisGeodataEntry,loadRohgis1930Feature} from '../data/historicalRohgis1930.mjs';
import {validateDocumentaryParents,type HistoricalDocumentaryParent,type HistoricalDocumentaryParentRegistry} from '../data/historicalOhmTree.mjs';
import {validateHistoricalAdminBridge,navigationTargetForBridge,type HistoricalAdminLink} from '../data/historicalAdminBridge.mjs';
import {historicalEntryNames} from '../data/historicalTerminology.mjs';
import {makeSearchRecord,searchAtlas,auditedPair,actualSearchFields,type SearchRecord,type ComparisonRecord} from '../data/atlasInterop.mjs';
import {loadAtlasHistoricalSearchModel} from './HistoricalGeodataBrowser';
import type {SearchHit,RankedHistoricalHit} from '../data/unifiedHistoricalContracts.mjs';
import {historicalGeometryAvailability} from '../data/historicalGeometryAdmission.mjs';
type Result=SearchRecord&{sourceEntityId?:string;load?:()=>Promise<ComparisonRecord>;open:()=>Promise<void>|void};
type Props={catalog:Territory[];lang:Locale;query:string;onQuery:(q:string)=>void;
 onActual:(id:string)=>void;onHistoricalHit:(hit:SearchHit)=>void;
 context:{module:string;id:string}|null;slots:[ComparisonRecord|null,ComparisonRecord|null];onSlot:(i:0|1,r:ComparisonRecord|null)=>void;
 shown:boolean;onShown:(v:boolean)=>void;opacity:number;onOpacity:(v:number)=>void;onFit:()=>void};
const base=import.meta.env.BASE_URL;
const read=async(path:string)=>{const r=await fetch(base+'data/historical/v1/'+path);if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
export function AtlasInteropPanel({catalog,lang,query,onQuery,onActual,onHistoricalHit,context,slots,onSlot,shown,onShown,opacity,onOpacity,onFit}:Props){
 const [history,setHistory]=useState<Result[]>([]),[loading,setLoading]=useState(true),[failed,setFailed]=useState<string[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[audit,setAudit]=useState<unknown>(null);
 const [family,setFamily]=useState('all');
 const [ranked,setRanked]=useState<{query:string;family:string;total:number;rows:RankedHistoricalHit[]}|null>(null);
 const [rankedError,setRankedError]=useState('');
 const [retryRanked,setRetryRanked]=useState(0);
 const scopedFamily=['all','L1','L2','L3','L4','L5','L6','L7','L8','DOC1897','ROHGIS'].includes(family);
 useEffect(()=>{
  setRanked(null);setRankedError('');if(!scopedFamily||!query.trim())return;
  const controller=new AbortController();let active=true;
  const timer=setTimeout(()=>{loadAtlasHistoricalSearchModel().then(m=>{controller.signal.throwIfAborted();return m.searchRanked({query,family,signal:controller.signal})}).then(r=>{if(active)setRanked({query,family,...r})}).catch(e=>{if(active)setRankedError(String(e))})},350);
  return()=>{active=false;clearTimeout(timer);controller.abort()};
 },[query,family,scopedFamily,retryRanked]);
 const [documentary,setDocumentary]=useState<HistoricalDocumentaryParent|null>(null);
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
 const [bridge,setBridge]=useState<HistoricalAdminLink[]|null>(null),[bridgeError,setBridgeError]=useState(false);
 const ro=lang==='ro';
 useEffect(()=>{
  let active=true;
  // Index only; geometry shards are fetched on explicit open or comparison.
  const make=(entry:GeodataSourceEntry,load:()=>Promise<GeodataSourceFeature>,sourceEntityId?:string):Result=>{
   const labels=historicalEntryNames(entry);
   const record=makeSearchRecord({module:'historical',id:entry.id,names:labels,family:entry.sourceFamily,
    terms:[entry.displayName.ro,entry.displayName.en,entry.sourceGroup,entry.sourceType,entry.sourceExternalId,entry.sourceRelationId,sourceEntityId,entry.urbanClassification?.pointAlias],
    rankFields:{ids:[entry.id,entry.sourceRelationId,entry.sourceExternalId,sourceEntityId],names:[labels.ro,labels.en,entry.displayName.ro,entry.displayName.en],aliases:[entry.urbanClassification?.pointAlias],terms:[entry.sourceGroup,entry.sourceType,entry.sourceFamily,entry.sourcePeriod.start,entry.sourcePeriod.end]},
    period:entry.sourcePeriod,geometryId:entry.geometryId});
   const eligible=historicalGeometryAvailability(entry.sourceFamily,entry).status==='available';
   return {...record,sourceEntityId,...(eligible?{load:async()=>({...record,geometryId:entry.geometryId,sourceEntityId,feature:await load()})}:{}),
    open:()=>onHistoricalHit({scopeId:entry.sourceFamily+':source-observation:'+entry.id,perspectiveId:null,versionId:entry.sourceFamily+':'+entry.id,entityId:sourceEntityId??null,nativeId:entry.id,name:labels.ro,kind:'SOURCE_OBSERVATION',matchedField:'nativeId',sourceFamily:entry.sourceFamily as 'OHM'|'ROHGIS'})};
  };
  const tasks=[
   loadGeodataSourceIndex(base).then(index=>index.entries.map(e=>make(e,()=>loadGeodataSharedAsset(index,e,base)))),
   loadRohgis1930Catalog(base).then(c=>c.versions.map(v=>make(toRohgisGeodataEntry(v),()=>loadRohgis1930Feature(c,v,base),v.entityId))),
   Promise.all([read('documentary-parents.json'),read('documentary-parents-extensions.json')]).then(([a,b])=>{
    const registry:HistoricalDocumentaryParentRegistry={...a,nodes:[...a.nodes,...b.nodes]};
    const gate=validateDocumentaryParents(registry);if(!gate.ok)throw Error(gate.errors.join('; '));
    return registry.nodes.map(doc=>({...makeSearchRecord({module:'historical',id:doc.id,names:doc.names,family:'DOCUMENTARY',terms:[doc.kind,...doc.documentedWindows.flatMap(w=>[w.start,w.end])]}),open:()=>setDocumentary(doc)}));
   })
  ];
  Promise.allSettled(tasks).then(results=>{
   if(!active)return;
   setHistory(results.flatMap(x=>x.status==='fulfilled'?x.value:[]));
   setFailed(results.flatMap((x,i)=>x.status==='rejected'?[['OHM','RoHGIS','Documentary'][i]]:[]));setLoading(false);
  });
  return ()=>{active=false};
 // callbacks select the current explicit source; they are supplied by stable App adapters.
 },[onHistoricalHit]);
 useEffect(()=>{
  if(!slots[0]||!slots[1])return;
  let active=true;
  read('reconciliation/ohm-rohgis-1930.json').then(x=>{if(active)setAudit(x)}).catch(()=>{if(active)setAudit(null)});
  return ()=>{active=false};
 },[slots[0]?.key,slots[1]?.key]);
 const actual=useMemo(()=>catalog.map(node=>{
  const record=makeSearchRecord({module:'administrative',id:node.id,names:{ro:node.shortName?.ro||node.name,en:node.shortName?.en||node.name},
   family:'ACTUAL',rankFields:{...actualSearchFields(node,lookupKeys(node)),terms:[lookupKeys(node),node.country]},terms:[lookupKeys(node),node.country],period:{start:'2026-10-05',end:'2026-10-05'},geometryId:'actual:'+node.id+':detailed'});
  return {...record,open:()=>onActual(node.id),load:async()=>{
   const feature=(await loadGeometryShard(node.geometryShard,'detailed')).get(node.id);
   if(!feature)throw Error('Missing detailed geometry '+node.id);
   return {...record,geometryId:'actual:'+node.id+':detailed',feature};
  }} as Result;
 }),[catalog,onActual]);
 useEffect(()=>{
  if(loading||!catalog.length)return;
  let active=true;read('admin-bridge.json').then(data=>{
   if(data.schema!=='atlas-active-admin-historical-bridge-v1')throw Error('Invalid active bridge schema');
   const admitted=history.filter(r=>Boolean(r.load));
   const gate=validateHistoricalAdminBridge(data.bridge,{actualIds:catalog.map(n=>n.id),historicalEntityIds:admitted.flatMap(r=>r.sourceEntityId?[r.sourceEntityId]:[]),historicalVersionIds:admitted.map(r=>r.id),actualSnapshotDate:'2026-10-05'});
   if(!gate.ok)throw Error(gate.errors.join('; '));
   if(active){setBridge(data.bridge);setBridgeError(false);}
  }).catch(()=>{if(active){setBridge(null);setBridgeError(true);}});return ()=>{active=false;};
 },[loading,catalog,history]);
 const related=useMemo(()=>!context||!bridge?[]:bridge.flatMap(link=>{
  if(context.module==='administrative'&&link.actualId!==context.id||context.module==='historical'&&link.historicalVersionId!==context.id)return [];
  if(context.module!=='administrative'&&context.module!=='historical')return [];
  const target=navigationTargetForBridge(link,context.module);
  if(!target)return [];
  const record=target.module==='administrative'?actual.find(r=>r.id===target.entityId):history.find(r=>r.id===target.versionId&&r.sourceEntityId===target.entityId);
  return record?[{link,record}]:[];
 }),[context,bridge,actual,history]);
 const scopeReady=ranked?.query===query&&ranked?.family===family;
 const scopePending=scopedFamily&&Boolean(query.trim())&&!scopeReady&&!rankedError;
 const result=useMemo(()=>{
  const legacy=[...actual,...history].filter(r=>family==='all'||r.family===family);
  const scoped:Result[]=scopeReady?ranked!.rows.map(x=>({...makeSearchRecord({module:'historical',id:x.hit.nativeId,names:x.names,family:x.family,scope:x.hit.scopeId,kind:x.hit.kind,rankFields:x.rankFields}),open:()=>onHistoricalHit(x.hit)})):[];
  const r=searchAtlas([...legacy,...scoped],query);
  return {...r,total:r.total+(scopeReady?ranked!.total-scoped.length:0)};
 },[actual,history,family,query,ranked,scopeReady,onHistoricalHit]);
 const pair=auditedPair(slots[0],slots[1],audit);
 const kindLabel=(k:string|null|undefined)=>k==='PERSPECTIVE_METADATA'?(ro?'Referință — deschide perspectiva':'Reference — open perspective'):k==='CONTEXT_OR_OBSERVATION'?(ro?'Observație — deschide perspectiva':'Observation — open perspective'):k==='NORMATIVE_ATTESTATION'?(ro?'Atestare normativă':'Normative attestation'):k==='VERSION'?(ro?'Versiune individuală':'Individual version'):k??'';
 const fmt=(n:number)=>n.toLocaleString(ro?'ro-RO':'en-GB',{maximumFractionDigits:2});
 const act=async(r:Result,slot?:0|1)=>{
  setBusy(true);setError('');
  try{if(slot===undefined)await r.open();else if(r.load){const record=await r.load();if(mounted.current)onSlot(slot,record);}}
  catch(e){setError(String(e));}finally{setBusy(false);}
 };
 return <section className="atlas-interop" aria-label={ro?'Căutare globală și comparație':'Global search and comparison'}>
  <label>{ro?'Caută în cataloagele implementate (ACTUAL și Istoric)':'Search implemented catalogues (ACTUAL and History)'}
   <input autoFocus type="search" value={query} onChange={e=>onQuery(e.target.value)} placeholder={ro?'Nume, alias, ID, an':'Name, alias, ID, year'}/></label>
  <label>{ro?'Domeniu de căutare':'Search scope'} <select value={family} onChange={e=>setFamily(e.target.value)}>
   {['all','ACTUAL','OHM','ROHGIS','DOCUMENTARY','L1','L2','L3','L4','L5','L6','L7','L8','DOC1897'].map(f=><option key={f} value={f}>{f==='all'?(ro?'Toate cataloagele':'All catalogues'):f}</option>)}</select></label>
  <p className="note">{ro?'Căutarea deschide identități distincte. Potrivirea numelui nu este o legătură istorică certificată.':'Search opens distinct identities. A name match is not a certified historical link.'}</p>
  {context&&<details className="atlas-interop-related"><summary>{ro?'Legături documentate':'Documented links'} · {related.length}</summary>
   {bridgeError?<p>{ro?'Registrul nu poate fi validat.':'Registry could not be validated.'}</p>:bridge===null?<p>{ro?'Registrul se încarcă…':'Loading registry…'}</p>:!related.length?<p>{ro?'Nicio legătură calificată disponibilă pentru acest identificator.':'No qualified link available for this identifier.'}</p>:related.map(({link,record})=><p key={link.id}><button type="button" disabled={busy} onClick={()=>void act(record)}>{record.names[lang]}</button> · {link.kind} · {link.sourceIds.join(', ')}</p>)}
  </details>}
  {loading&&<p role="status">{ro?'Se încarcă indexurile istorice…':'Loading historical indexes…'}</p>}
  {failed.length>0&&<p role="alert">{ro?'Indexuri indisponibile: ':'Unavailable indexes: '}{failed.join(', ')}</p>}
  {error&&<p role="alert">{error}</p>}
  {scopePending&&<p role="status">{ro?'Se caută în perspectivele istorice; rezultatele sunt parțiale.':'Searching historical perspectives; results are partial.'}</p>}
  {rankedError&&<p role="alert">{ro?'Căutare istorică incompletă: ':'Incomplete historical search: '}{rankedError} <button onClick={()=>setRetryRanked(x=>x+1)}>{ro?'Reîncearcă':'Retry'}</button></p>}
  {query.trim()&&<><p role="status" data-interop-count={result.total} data-interop-complete={!loading&&!scopePending&&!rankedError&&!failed.length}>{result.total} {ro?'rezultate':'results'} · {result.rows.length} {ro?'afișate':'shown'}</p>
  <div className="atlas-interop-results">{result.rows.map(r=><div key={r.key} className="atlas-interop-result" data-interop-family={r.family} data-interop-id={r.id} data-interop-scope={r.scope??undefined}>
   <button type="button" className="atlas-interop-open" disabled={busy} onClick={()=>void act(r)}>{r.names[lang]}<small>{r.family} · {r.scope?r.scope+' · '+kindLabel(r.kind)+' · ':''}{r.id}{r.period?' · '+(r.period.start??'?')+' — '+(r.period.end??'?'):''}</small></button>
   <button type="button" disabled={busy||!r.load} aria-label={'A · '+r.names[lang]} onClick={()=>void act(r,0)}>A</button>
   <button type="button" disabled={busy||!r.load} aria-label={'B · '+r.names[lang]} onClick={()=>void act(r,1)}>B</button>
  </div>)}</div></>}
  {documentary&&<section className="atlas-interop-documentary"><h3>{documentary.names[lang]}</h3><p>{ro?'Nod documentar fără geometrie. Ferestrele probatorii nu certifică durata instituției.':'Documentary node without geometry. Evidence windows do not certify institutional duration.'}</p><ul>{documentary.documentedWindows.map(w=><li key={w.start+'|'+w.end}>{w.start} — {w.end}</li>)}</ul><ul>{documentary.evidence.map((e,i)=><li key={i}><a href={e.url} target="_blank" rel="noopener noreferrer">{e.type}</a> · {e.detail}</li>)}</ul><button type="button" onClick={()=>setDocumentary(null)}>{ro?'Închide fișa':'Close record'}</button></section>}
  <h3>{ro?'Comparație teritorială':'Territorial comparison'}</h3>
  <p className="note">{ro?'A/B: numai activele admise anterior pentru comparație. Rezultatele perspectivelor deschid fișele native; nu acordă drepturi geometrice.':'A/B: only assets previously admitted for comparison. Perspective results open native records; they grant no geometry rights.'}</p>
  {slots.map((r,i)=><div key={i} className="atlas-interop-slot" data-slot={i?'B':'A'}>
   <strong>{i?'B':'A'}</strong> <span>{r?r.names[lang]+' · '+r.family+' · '+r.id:(ro?'Alege un rezultat':'Choose a result')}</span>
   {r&&<button type="button" onClick={()=>onSlot(i as 0|1,null)} aria-label={(ro?'Elimină ':'Remove ')+(i?'B':'A')}>×</button>}
  </div>)}
  <label><input type="checkbox" checked={shown} onChange={e=>onShown(e.target.checked)}/> {ro?'Suprapune A/B pe hartă':'Overlay A/B on map'}</label>
  <label>{ro?'Opacitate':'Opacity'} <input type="range" min="0.05" max="0.65" step="0.05" value={opacity} onChange={e=>onOpacity(Number(e.target.value))}/></label>
  <button type="button" disabled={!slots.some(Boolean)} onClick={onFit}>{ro?'Încadrează comparația':'Fit comparison'}</button>
  {slots[0]&&slots[1]&&<div className="atlas-interop-metrics">
   {slots[0].geometryId===slots[1].geometryId&&<p>{ro?'Același activ geometric; identitățile rămân distincte.':'Same geometry asset; identities remain distinct.'}</p>}
   {pair?<><p>{ro?'Comparație geometrică auditată':'Audited geometric comparison'} · {pair.crs} · {pair.caseId}</p>
    <dl><dt>{ro?'Intersecție':'Intersection'}</dt><dd>{fmt(pair.intersectionSqKm)} km²</dd>
    <dt>{ro?'Numai A':'A only'}</dt><dd>{fmt(pair.onlyA)} km²</dd><dt>{ro?'Numai B':'B only'}</dt><dd>{fmt(pair.onlyB)} km²</dd>
    <dt>{ro?'Diferență simetrică':'Symmetric difference'}</dt><dd>{fmt(pair.symmetricDifferenceSqKm)} km²</dd>
    <dt>IoU</dt><dd>{fmt(pair.intersectionOverUnion*100)}%</dd></dl>
   </>:<p>{ro?'Suprapunere vizuală; nu există o măsurătoare auditată pentru această pereche.':'Visual overlay; no audited measurement for this pair.'}</p>}
  </div>}
  <p className="note">{ro?'Comparația este separată de filtrul temporal și de selecțiile modulelor. Nu atestă identitate, hotar juridic sau transfer teritorial.':'Comparison is independent of temporal filters and module selections. It does not establish identity, legal boundaries or territorial transfer.'}</p>
 </section>
}
