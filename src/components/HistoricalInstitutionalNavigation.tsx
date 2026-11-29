import {useEffect,useMemo,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {createHistoricalSearchIndex,foldHistoricalSearch,matchesHistoricalContext,matchesNormativeBranch} from '../data/historicalSearch.mjs';
import {historicalNavigationPath} from '../data/historicalNavigationPath.mjs';
import {historicalGeometryAvailability} from '../data/historicalGeometryAdmission.mjs';
import {createHistoricalDisplayOrder,HISTORICAL_SECTION_ORDER} from '../data/historicalDisplayOrder.mjs';
import {projectInstitutionalContexts,type ProjectionNode,type ReviewInventory,type ReviewVersion} from '../data/historicalInstitutionalContexts.mjs';
import {historicalNames,historicalGroupName,historicalTypeLabel,historicalContextLabel,historicalNormativeName} from '../data/historicalTerminology.mjs';
import {sourceMatches,type TemporalQuery} from '../data/atlasTemporal.mjs';
import type {GeodataSourceEntry} from '../data/historicalGeodata.mjs';
import rawInventory from '../../docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json?raw';

const inventory=JSON.parse(rawInventory) as ReviewInventory;
const reviewById=new Map(inventory.versions.map(v=>[v.sourceRecord.id,v]));
type Lang='ro'|'en';
const sections:Record<string,[string,string]>={formations:['Formațiuni politice','Political formations'],administrative:['Unități administrative','Administrative units'],configurations:['Configurații administrative istorice','Historical administrative configurations'],special:['Jurisdicții speciale','Special jurisdictions'],documentary:['Instituții documentare','Documentary institutions'],references:['Referințe documentare','Documentary references'],review:['În curs de calificare','Under review']};
const typeName=historicalTypeLabel;
const name=(v:ReviewVersion,lang:Lang)=>historicalNames({family:v.family,sourceKey:v.sourceKey,type:v.sourceRecord.proposedType,original:v.sourceRecord.sourceName})[lang];
const originalNames=(v:ReviewVersion)=>typeof v.sourceRecord.sourceName==='string'?[v.sourceRecord.sourceName]:[v.sourceRecord.sourceName.ro,v.sourceRecord.sourceName.en];
const statusLabel=(s:string,lang:Lang)=>s==='uncertain'?(lang==='ro'?'datare incertă':'uncertain dating'):s==='outside'?(lang==='ro'?'în afara perioadei':'outside period'):'';
export function HistoricalInstitutionalNavigation({time,lang,query,entries,selectedId,visibleIds,busy,onSelect,onToggle,rohgisTree,showRohgis,rohgisJump,onRohgisJumpHandled}:{
 time:TemporalQuery;lang:Lang;query:string;entries:ReadonlyMap<string,GeodataSourceEntry>;selectedId:string|null;visibleIds:string[];busy:boolean;
 onSelect:(id:string,groupLinkId:string|null)=>void;onToggle:(id:string,value:boolean)=>void;rohgisTree:ReactNode;showRohgis:boolean;rohgisJump:number;onRohgisJumpHandled:(request:number)=>void;
}){
 const p=useMemo(()=>projectInstitutionalContexts(inventory,time),[time]);
 const nodes=useMemo(()=>new Map(p.forest.nodes.map(n=>[n.id,n])),[p]);
 const order=useMemo(()=>createHistoricalDisplayOrder(p,inventory),[p]);
 const searchIndex=useMemo(()=>createHistoricalSearchIndex(p,inventory),[p]);
 const term=foldHistoricalSearch(query), visibleSet=new Set(visibleIds);
 const [opened,setOpened]=useState<Set<string>>(()=>new Set(['romania']));
 const [focus,setFocus]=useState<{id:string}|null>(null);
 const container=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!focus)return;
  const frame=requestAnimationFrame(()=>{
   const target=Array.from(container.current?.querySelectorAll<HTMLElement>('[data-review-node]')??[]).find(el=>el.dataset.reviewNode===focus.id);
   const control=target?.querySelector<HTMLElement>(':scope > summary, :scope > [data-review-version] .history-version-button:not(:disabled)')??target;
   if(control&&control.getClientRects().length){control.scrollIntoView({block:'nearest',inline:'nearest'});control.focus({preventScroll:true});}
   setFocus(null);
  });
  return ()=>cancelAnimationFrame(frame);
 },[focus,opened]);
 useEffect(()=>{
  if(!rohgisJump||!showRohgis||time.mode!=='year'||time.year!==1930||term)return;
  setOpened(old=>new Set([...old,'romania','rohgis:1930']));
  const frame=requestAnimationFrame(()=>{
   const target=container.current?.querySelector<HTMLElement>('[data-institutional-snapshot="1930"] > summary');
   if(target&&target.getClientRects().length){target.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});target.focus({preventScroll:true});onRohgisJumpHandled(rohgisJump);}
  });
  return ()=>cancelAnimationFrame(frame);
 },[rohgisJump,showRohgis,time.mode,time.year,term,onRohgisJumpHandled]);
 const toggle=(id:string,open:boolean)=>{if(term)return;setOpened(old=>{if(old.has(id)===open)return old;const next=new Set(old);if(open)next.add(id);else next.delete(id);return next;});};
 const groupTitle=(n:ProjectionNode)=>n.kind==='documentary'?n.record?.names[lang]??n.id:n.kind==='source_group_scope'?historicalGroupName(n.sourceKey??n.id,lang):name(reviewById.get(order.versions(n.versions)[0]?.id)!,lang);
 const windowsFor=(n:ProjectionNode)=>n.kind==='review_group'&&n.family!=='OHM'?[]:p.forest.documentaryWindows.filter(w=>w.child===(n.kind==='documentary'?n.id:n.sourceKey));
 const relationshipName=(key:string)=>nodes.get(key)?.record?.names[lang]??historicalGroupName(key,lang);
 const parentLink=(n:ProjectionNode)=>n.family==='OHM'?p.forest.edges.find(e=>e.child==='scope:OHM:'+n.sourceKey)?.link.id??null:null;
 const groupMatches=(n:ProjectionNode)=>searchIndex.matches(n.id,term);
 const versionRows=(n:ProjectionNode)=>order.versions(n.versions.filter(v=>time.mode==='all'||v.status==='match'||v.status==='uncertain'&&windowsFor(n).length>0));
 const visibleMemo=new Map<string,boolean>();
 function shown(id:string):boolean{
  if(visibleMemo.has(id))return visibleMemo.get(id)!;
  const n=nodes.get(id);if(!n||n.family==='ROHGIS')return false;
  const dated=n.kind==='review_group'?versionRows(n).length>0:n.kind==='source_group_scope'?time.mode==='all'||windowsFor(n).length>0||p.forest.edges.some(e=>e.parent===id):time.mode==='all'||(n.record?.documentedWindows??[]).some(w=>time.mode==='date'?w.start<=time.date!&&time.date!<=w.end:w.start<=String(time.year)+'-12-31'&&w.end>=String(time.year)+'-01-01')||p.forest.edges.some(e=>e.parent===id||e.child===id);
  const result=dated&&groupMatches(n)||n.children.some(shown)||(n.reviewRefs??[]).some(ref=>{const r=nodes.get(ref);return r?.kind==='review_group'&&versionRows(r).length>0&&groupMatches(r);});
  visibleMemo.set(id,result);return result;
 }
 function navigate(id:string){const route=historicalNavigationPath(p,id);if(!route||!shown(id))return;setOpened(old=>new Set([...old,route.contextId,...route.nodeIds]));setFocus({id});}
 function renderVersion(v:{id:string;status:string},n:ProjectionNode,compact=false){
  const r=reviewById.get(v.id)!;const entry=entries.get(v.id);
  const availability=historicalGeometryAvailability(r.family,entry);
  const enabled=availability.status==='available'&&Boolean(entry)&&sourceMatches(entry!,time);
  const versionName=name(r,lang),groupName=groupTitle(n);
  // Suppress only exact repeated display names; retain the full accessible name and source title.
  const repeatsName=!compact&&n.versions.length>1&&versionName===groupName;
  const period=(r.sourceRecord.period.start??'?')+' — '+(r.sourceRecord.period.end??'?');
  const status=statusLabel(v.status,lang);
  const showType=compact||!n.type||n.type!==r.sourceRecord.proposedType;
  // Retain the source version as a documentary record, never an actionable polygon.
  if(availability.status==='withdrawn')return <div key={v.id} className={'history-tree-version-row'+(compact?' history-compact-version':'')} data-review-version={v.id} data-temporal-status={v.status} data-geometry-withdrawn="true" aria-selected={false}>
   <div className="history-version-details" title={originalNames(r).join(' / ')}><span>{versionName}</span><span className="history-version-period">{period}</span><small>{r.family} · {lang==='ro'?'Referință-sursă; geometrie retrasă':'Source reference; geometry withdrawn'}{status?' · '+status:''}{showType?' · '+typeName(r.sourceRecord.proposedType,lang):''}</small><a href="https://doi.org/10.5281/zenodo.4432081" target="_blank" rel="noopener noreferrer">HistoGIS v9.0 · CC BY 4.0</a></div>
  </div>;
  return <div key={v.id} className={'history-tree-version-row'+(compact?' history-compact-version':'')} data-review-version={v.id} data-temporal-status={v.status} data-version-name-repeated={repeatsName?'true':'false'} aria-selected={selectedId===v.id}>
   <input type="checkbox" checked={visibleSet.has(v.id)} disabled={busy||!enabled}
    aria-label={(lang==='ro'?'Afișează geometria ':'Show geometry ')+versionName+' · '+period+' · '+r.family} onChange={e=>onToggle(v.id,e.target.checked)}/>
   <button type="button" className={'history-version-button'+(selectedId===v.id?' is-selected':'')} aria-current={selectedId===v.id?'true':undefined} title={originalNames(r).join(' / ')+' · '+period+' · '+r.family} disabled={busy||availability.status!=='available'} onClick={()=>onSelect(v.id,parentLink(n))}>
    <span className={'history-version-details'+(repeatsName?' history-version-details-repeated':'')}><span className={repeatsName?'sr-only':'history-version-label'} title={originalNames(r).join(' / ')}>{versionName}</span><span className="history-version-period">{period}</span>
    <small>{r.family}{status?' · '+status:''}{showType?' · '+typeName(r.sourceRecord.proposedType,lang):''}{!showType&&<span className="sr-only">{' · '+typeName(r.sourceRecord.proposedType,lang)}</span>}</small></span>
   </button>
  </div>;
 }
 function renderNode(id:string):ReactNode{
  const n=nodes.get(id);if(!n||!shown(id))return null;
  const rows=versionRows(n),windows=windowsFor(n),refIds=order.nodes((n.reviewRefs??[]).filter(shown),'references');
  const qualified=p.forest.edges.find(e=>e.child===id);
  const scopeRefs=order.nodes((p.scopeReferences[id]??[]).filter(shown),'references');
  const candidates=p.forest.candidates.filter(c=>rows.some(v=>c.childVersion===v.id));
  // Compress presentation only when no structural or documentary content would be hidden.
  const compact=n.kind==='review_group'&&n.versions.length===1&&rows.length===1&&!n.children.length&&!n.reviewRefs?.length&&!scopeRefs.length&&!windows.length&&!qualified&&!candidates.length;
  if(compact)return <div key={id} data-review-node={id} data-review-kind={n.kind} data-institutional-type={n.type} data-review-layout="compact" tabIndex={-1} className="history-tree-node">{renderVersion(rows[0],n,true)}</div>;
  return <details key={id} data-review-layout="expanded" data-review-node={id} data-review-kind={n.kind} data-institutional-type={n.type} className="history-tree-node history-catalog-method"
   open={Boolean(term)||opened.has(id)} onToggle={e=>{if(e.target===e.currentTarget)toggle(id,e.currentTarget.open);}}>
   <summary title={n.id}><span className="history-review-heading">{groupTitle(n)}</span><span className="history-review-heading-meta">{n.type&&<small>{typeName(n.type,lang)}</small>}{n.kind==='source_group_scope'&&<small className="history-review-kind-label">{lang==='ro'?'Grup documentar':'Documentary scope'}</small>}{n.kind==='documentary'&&<small className="history-review-kind-label">{lang==='ro'?'Instituție documentară':'Documentary institution'}</small>}{qualified&&<small title={lang==='ro'?'Apartenență calificată la nivel de grup':'Qualified group-level membership'}>✓</small>}{rows.length>1&&<small className="history-review-count" aria-label={rows.length+(lang==='ro'?' versiuni':' versions')}>{rows.length}</small>}</span></summary>
   {n.record?.documentedWindows.map(w=><p className="history-documentary-label" key={w.start+w.end}>{w.start} — {w.end} · {lang==='ro'?'fereastră documentară':'documentary window'}</p>)}
   {n.kind!=='review_group'&&windows.length>0&&<ul className="history-documentary-label">{windows.map(w=><li key={w.id}>{relationshipName(w.parent)} · {w.start} — {w.end}</li>)}</ul>}
   {n.kind==='source_group_scope'&&refIds.length>0&&<div className="history-review-reference-list"><p className="history-documentary-label">{lang==='ro'?'Referințe (nu copii administrativi)':'References (not administrative children)'}</p>{refIds.map(ref=><button type="button" className="history-tree-name history-review-reference" data-history-reference-target={ref} key={ref} onClick={()=>navigate(ref)}><span aria-hidden="true">↗</span><span>{groupTitle(nodes.get(ref)!)} · {typeName(nodes.get(ref)?.type,lang)}</span></button>)}</div>}
   {scopeRefs.length>0&&<div className="history-review-backlinks"><p className="history-documentary-label">{lang==='ro'?'Grupuri documentare asociate (referințe)':'Associated documentary scopes (references)'}</p>{scopeRefs.map(ref=><button type="button" className="history-tree-name history-review-reference" data-history-reference-target={ref} key={ref} onClick={()=>navigate(ref)}><span aria-hidden="true">↗</span><span>{groupTitle(nodes.get(ref)!)}</span></button>)}</div>}
   {rows.length>0&&<div className="history-review-versions">{rows.map(v=>renderVersion(v,n))}</div>}
   {candidates.length>0&&<ul className="history-documentary-label">{candidates.map(c=><li key={c.link?.id??c.childVersion}>{lang==='ro'?'Relație-sursă, necertificată':'Uncertified source relation'}: {reviewById.get(c.parentVersion??'')?name(reviewById.get(c.parentVersion!)!,lang):c.parentVersion}{c.topologyHold?' · HOLD':''}</li>)}</ul>}
   {n.children.length>0&&<div className="history-review-children">{order.nodes(n.children).map(child=>renderNode(child))}</div>}
  </details>;
 }
 const norms=p.forest.normativeNodes;
 const normativeRoots=norms.filter(n=>!norms.some(x=>x.id===n.parentId));
 const normativeMatches=normativeRoots.filter(n=>p.contexts.some(c=>c.id==='transylvania'&&matchesHistoricalContext(c,term))||matchesNormativeBranch(n,norms.filter(c=>c.parentId===n.id),term));
 return <div ref={container} className="history-geodata-groups" data-institutional-navigation="3d">

  {p.contexts.map(c=>{
   // Keep the projection and its placements unchanged. Only split the displayed root sections.
   const scopeRoots=Object.values(c.sections).flat().filter(id=>nodes.get(id)?.kind==='source_group_scope'&&shown(id));
   const rootSections=HISTORICAL_SECTION_ORDER.map(key=>[key,order.nodes(key==='references'?scopeRoots:(c.sections[key]??[]).filter(id=>nodes.get(id)?.kind!=='source_group_scope'&&shown(id)),key)] as const);
   const hasRoh=c.id==='romania'&&showRohgis;
   const hasNorm=c.id==='transylvania'&&normativeMatches.length>0;
   if(!rootSections.some(([,ids])=>ids.length)&&!hasRoh&&!hasNorm)return null;
   return <details key={c.id} className="history-geodata-category history-institutional-cluster" data-institutional-context={c.id} open={Boolean(term)||opened.has(c.id)||hasRoh&&time.mode!=='all'} onToggle={e=>{if(e.target===e.currentTarget)toggle(c.id,e.currentTarget.open);}}>
    <summary><span className="history-category-name">{historicalContextLabel(c.id,lang,c[lang])}</span></summary>
    {rootSections.map(([key,ids])=>key==='configurations'?(hasRoh||hasNorm)&&<div key={key} className="history-tree-forest" data-review-section={key}><p className="history-documentary-label">{sections[key][lang==='ro'?0:1]}</p>
    {hasRoh&&<details className="history-catalog-method" data-institutional-snapshot="1930" open={Boolean(term)||time.mode!=='all'||opened.has('rohgis:1930')} onToggle={e=>{if(e.target===e.currentTarget)toggle('rohgis:1930',e.currentTarget.open);}}><summary>{lang==='ro'?'Regatul României — configurația administrativă de referință 1930':'Kingdom of Romania — 1930 reference administrative configuration'}</summary><p className="history-documentary-label">{lang==='ro'?'Perioada declarată a colecției: județe 1929–1938; plăși 1929–1933. Nu este dovadă a hotarelor continue.':'Declared collection period: counties 1929–1938; plăși 1929–1933. Not evidence of continuous boundaries.'}</p>{rohgisTree}</details>}
    {hasNorm&&<details className="history-catalog-method" data-normative-snapshot="1851-05-16" open={Boolean(term)||opened.has('normative:1851')} onToggle={e=>{if(e.target===e.currentTarget)toggle('normative:1851',e.currentTarget.open);}}><summary>{lang==='ro'?'Structura normativă din 16 mai 1851':'Normative structure of 16 May 1851'}</summary><p className="history-documentary-label">{lang==='ro'?'Atestare la publicarea actului; funcționarea efectivă și hotarele nu sunt certificate.':'Attested at publication; operation and boundaries not certified.'}</p>{normativeMatches.map(n=><details key={n.id}><summary title={n.name}>{historicalNormativeName(n.name,lang)} · {typeName(n.kind,lang)}</summary><ul>{norms.filter(c=>c.parentId===n.id).map(c=><li key={c.id} title={c.name}>{historicalNormativeName(c.name,lang)} · {typeName(c.kind,lang)}{historicalNormativeName(c.name,lang)!==c.name&&<small> ({c.name})</small>}</li>)}</ul></details>)}</details>}
    </div>:ids.length>0&&<div key={key} className="history-tree-forest" data-review-section={key}><p className="history-documentary-label">{sections[key]?.[lang==='ro'?0:1]??key}</p>{ids.map(id=>renderNode(id))}</div>)}

   </details>;
  })}
  <details className="history-inventory-information">
   <summary>{lang==='ro'?'Despre inventar · 758 versiuni · 697 grupuri':'Inventory · 758 versions · 697 review groups'}</summary>
   <p className="history-documentary-label">{lang==='ro'?'Inventar politico-instituțional: 704 versiuni geometrice OHM/RoHGIS și 54 referințe HistoGIS fără geometrie publicată. Grupurile și relațiile păstrează statutul probatoriu.':'Politico-institutional inventory: 704 OHM/RoHGIS geometry versions and 54 HistoGIS source references without published geometry. Groups and relations retain their evidence status.'}</p>
  </details>
 </div>;
}
