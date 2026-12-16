import type {HistoricalDocumentaryParent,OhmParentageLink} from '../data/historicalOhmTree.mjs';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {Dispatch,ReactNode,SetStateAction} from 'react';
import {foldHistoricalSearch} from '../data/historicalSearch.mjs';
import {consolidatedInstitutions,countPrimaryCountyInstitutions} from '../data/historicalConsolidatedInstitutions.mjs';
import {createHistoricalNavigationProjection} from '../data/historicalNavigationProjection';
import {historicalNavigationPath} from '../data/historicalNavigationPath.mjs';
import {historicalGeometryAvailability} from '../data/historicalGeometryAdmission.mjs';
import type {ProjectionNode,ReviewInventory,ReviewVersion} from '../data/historicalInstitutionalContexts.mjs';
import {historicalNames,historicalGroupName,historicalTypeLabel,historicalContextLabel,historicalNormativeName} from '../data/historicalTerminology.mjs';
import {sourceMatches,temporalKey,type TemporalQuery} from '../data/atlasTemporal.mjs';
import type {GeodataSourceEntry} from '../data/historicalGeodata.mjs';
import {historicalPeriodLabel,historicalTypeInTitle,historicalVersionPerspective} from '../data/historicalPresentation';
import {HistoricalVersionUnavailable,normative1851Selection,type HistoricalGeodataSelection} from './HistoricalGeodataBrowser';
import rawInventory from '../../docs/historical/classification/HIST-UI.3a-INSTITUTIONAL-REVIEW.json?raw';

const inventory=JSON.parse(rawInventory) as ReviewInventory;
const reviewById=new Map(inventory.versions.map(v=>[v.sourceRecord.id,v]));
const primaryCountyCount=countPrimaryCountyInstitutions(
 inventory.versions.filter(v=>v.family==='OHM'&&v.sourceKey.startsWith('Județe istorice/Județul ')).map(v=>v.sourceRecord.id),
 inventory.versions.filter(v=>v.family==='ROHGIS'&&v.sourceRecord.proposedType==='county_judet').map(v=>v.sourceRecord.id)
);
import type { Locale as Lang } from '../data/territories';
const contextOrder=['romania','moldavia','wallachia','transylvania','hungary','habsburg','russian_empire','czechoslovakia','soviet','special_jurisdictions','review'];
const shortContexts:Record<string,{ro:string;en:string}>={
 transylvania:{ro:'Transilvania',en:'Transylvania'},
 habsburg:{ro:'Sistemele habsburgice',en:'Habsburg systems'},
 review:{ro:'În curs de calificare',en:'Under review'}
};
const sections:Record<string,[string,string]>={formations:['Formațiuni politice','Political formations'],administrative:['Unități administrative','Administrative units'],configurations:['Configurații datate','Dated configurations'],special:['Jurisdicții speciale','Special jurisdictions'],documentary:['Instituții documentare','Documentary institutions'],references:['Referințe documentare','Documentary references'],review:['În curs de calificare','Under review']};
const typeName=historicalTypeLabel;
const name=(v:ReviewVersion,lang:Lang)=>historicalNames({family:v.family,sourceKey:v.sourceKey,type:v.sourceRecord.proposedType,original:v.sourceRecord.sourceName})[lang];
const originalNames=(v:ReviewVersion)=>typeof v.sourceRecord.sourceName==='string'?[v.sourceRecord.sourceName]:[v.sourceRecord.sourceName.ro,v.sourceRecord.sourceName.en];
const statusLabel=(s:string,lang:Lang)=>s==='uncertain'?(lang==='ro'?'datare incertă':'uncertain dating'):s==='outside'?(lang==='ro'?'în afara perioadei':'outside period'):'';
function documentaryEntry(id:string,family:string,group:string,names:{ro:string;en:string},type:string,period:{start:string|null;end:string|null}):GeodataSourceEntry{
 return {
  id,sourceFamily:family,sourceGroup:group,displayName:names,sourcePeriod:{...period,sourceOnly:true},
  sourceType:type,geometryId:'',featureId:'',geometryShard:'',sourceDriveFileId:null,sourcePath:group,sourceFileSha256:'',
  geometryValidSource:false,sourceFilename:family==='HISTOGIS'?'HistoGIS v9.0':group,sourceRelationId:null,
  provenance:family,status:'source_candidate_not_certified',sourceTagWarnings:[]
 };
}

export function HistoricalInstitutionalNavigation({time,lang,query,entries,selectedId,visibleIds,busy,onSelect,onToggle,rohgisTree,showRohgis,configurationJump,onConfigurationJumpHandled,onInstitutionQuery,sourceAlias,onTime,onSelectDocumentary,documentaryRecords,qualifiedEvidence,opened,setOpened,supplementalMatches=false}:{
 time:TemporalQuery;lang:Lang;query:string;entries:ReadonlyMap<string,GeodataSourceEntry>;selectedId:string|null;visibleIds:string[];busy:boolean;
 documentaryRecords:ReadonlyMap<string,HistoricalDocumentaryParent>;qualifiedEvidence:ReadonlyMap<string,OhmParentageLink[]>;
 supplementalMatches?:boolean;sourceAlias?:string;onTime:(time:TemporalQuery)=>void;onSelectDocumentary:(selection:HistoricalGeodataSelection)=>void;
 onSelect:(id:string,groupLinkId:string|null)=>void;onToggle:(id:string,value:boolean)=>void;rohgisTree:(navigate:(institutionId:string)=>void)=>ReactNode;showRohgis:boolean;configurationJump:'1851'|'1930'|null;onConfigurationJumpHandled:(request:'1851'|'1930')=>void;
 opened:ReadonlySet<string>;setOpened:Dispatch<SetStateAction<Set<string>>>;onInstitutionQuery:(id:string)=>void;
}){
 const model=useMemo(()=>createHistoricalNavigationProjection(inventory,time,entries),[time,entries]);
 const {projection:p,nodes,order,branches,parentLink}=model;
 const term=foldHistoricalSearch(query);
 const {shown,visibleContexts,normativeBranches,permitsVersion,exactVersion}=useMemo(()=>model.filter(term,sourceAlias),[model,term,sourceAlias]);
 const visibleSet=useMemo(()=>new Set(visibleIds),[visibleIds]);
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
  if(!configurationJump||term)return;
  const rohgis=configurationJump==='1930';
  if(rohgis?!showRohgis||time.mode!=='year'||time.year!==1930:
   !normativeBranches.length||time.mode!=='date'||time.date!=='1851-05-16')return;
  const context=rohgis?'romania':'transylvania';
  const disclosure=rohgis?'rohgis:1930':'normative:1851';
  if(!opened.has(context)||!opened.has(disclosure)){
   setOpened(old=>new Set([...old,context,disclosure]));
   return;
  }
  const frame=requestAnimationFrame(()=>{
   const selector=rohgis?'[data-institutional-snapshot="1930"]':'[data-normative-snapshot="1851-05-16"]';
   const target=container.current?.querySelector<HTMLElement>(selector+' > summary');
   if(target&&target.getClientRects().length){
    target.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
    target.focus({preventScroll:true});
    onConfigurationJumpHandled(configurationJump);
   }
  });
  return ()=>cancelAnimationFrame(frame);
 },[configurationJump,showRohgis,normativeBranches,time.mode,time.year,time.date,term,opened,setOpened,onConfigurationJumpHandled]);
 const toggle=(id:string,open:boolean)=>{if(term)return;setOpened(old=>{if(old.has(id)===open)return old;const next=new Set(old);if(open)next.add(id);else next.delete(id);return next;});};
 const groupTitle=(n:ProjectionNode)=>branches.get(n.id)?.institution?.names[lang]??(n.kind==='documentary'?n.record?.names[lang]??n.id:n.kind==='source_group_scope'?historicalGroupName(n.sourceKey??n.id,lang):name(reviewById.get(order.versions(n.versions)[0]?.id)!,lang));
 const relationshipName=(key:string)=>nodes.get(key)?.record?.names[lang]??historicalGroupName(key,lang);
 const disclosureKey=(id:string)=>term?id+':search:'+term:id;
 function revealRoute(route:NonNullable<ReturnType<typeof historicalNavigationPath>>,id:string){
  setOpened(old=>new Set([...old,route.contextId,'refs:'+route.contextId,...route.nodeIds]));setFocus({id});
 }
 function navigate(id:string){const route=historicalNavigationPath(p,id);if(route&&shown(id))revealRoute(route,id);}
 function navigateInstitution(institutionId:string){
  const target=[...branches].find(([,branch])=>branch.institution?.id===institutionId)?.[0];
  if(!target)return;
  const route=historicalNavigationPath(p,target);
  if(!route)return;
  if(!shown(target))onInstitutionQuery(institutionId);
  revealRoute(route,target);
 }
 function renderVersion(v:{id:string;status:string},n:ProjectionNode,compact=false){
  const r=reviewById.get(v.id)!;const entry=entries.get(v.id);
  const availability=historicalGeometryAvailability(r.family,entry);
  const enabled=availability.status==='available'&&Boolean(entry)&&sourceMatches(entry!,time);
  const versionName=name(r,lang),groupName=groupTitle(n);
  // Suppress only exact repeated display names; retain the full accessible name and source title.
  const repeatsName=!compact&&(n.versions.length>1||Boolean(branches.get(n.id)?.institution))&&versionName===groupName;
  const familyLabel=r.family==='ROHGIS'?'RoHGIS':r.family;
  const period=historicalPeriodLabel(r.sourceRecord.period,lang);
  const eligibility=entry&&!enabled?(lang==='ro'?' · Geometrie indisponibilă în perioada aleasă':' · Geometry unavailable for the selected period'):'';
  const status=statusLabel(v.status,lang);
  const showType=(compact||!n.type||n.type!==r.sourceRecord.proposedType)&&!historicalTypeInTitle(versionName,r.sourceRecord.proposedType,lang);
  // Retain the source version as a documentary record, never an actionable polygon.
  if(availability.status==='withdrawn')return <div key={v.id} className={'history-tree-version-row'+(compact?' history-compact-version':'')} data-review-version={v.id} data-temporal-status={v.status} data-geometry-withdrawn="true" data-version-current={selectedId===v.id}>
   <div className="history-version-details" title={originalNames(r).join(' / ')}><a href="#history-source-reference" aria-current={selectedId===v.id?'true':undefined} onClick={event=>{
    event.preventDefault();
    const original=r.sourceRecord.sourceName;
    const names=typeof original==='string'?{ro:original,en:original}:original;
    onSelectDocumentary({entry:documentaryEntry(v.id,r.family,r.sourceKey,names,r.sourceRecord.proposedType,r.sourceRecord.period),documentaryType:r.sourceRecord.proposedType,evidenceTimeKey:temporalKey(time),
     sourceRelations:branches.get(n.id)?.candidates.filter(c=>c.childVersion===v.id).map(c=>{
      const parent=reviewById.get(c.parentVersion??'');
      return {id:c.link?.id??v.id,name:parent?{ro:name(parent,'ro'),en:name(parent,'en')}:{ro:'Referință-sursă',en:'Source reference'},
       start:c.link?.start,end:c.link?.end,underReview:Boolean(c.topologyHold)};
     })});
   }}>{versionName}</a><span className="history-version-period">{period}</span><small>{r.family} · {lang==='ro'?'Referință-sursă; geometrie retrasă':'Source reference; geometry withdrawn'}{status?' · '+status:''}{showType?' · '+typeName(r.sourceRecord.proposedType,lang):''}</small></div>
  </div>;
  return <div key={v.id} className={'history-tree-version-row'+(compact?' history-compact-version':'')} data-review-version={r.family==='ROHGIS'?undefined:v.id} data-rohgis-version={r.family==='ROHGIS'?v.id:undefined} data-geometry-visible={visibleSet.has(v.id)} data-temporal-status={v.status} data-version-name-repeated={repeatsName?'true':'false'} data-version-current={selectedId===v.id}>
   <input type="checkbox" checked={visibleSet.has(v.id)} disabled={busy||!enabled}
    aria-label={(lang==='ro'?'Afișează geometria ':'Show geometry ')+versionName+' · '+period+' · '+r.family} onChange={e=>onToggle(v.id,e.target.checked)}/>
   <button type="button" className={'history-version-button'+(selectedId===v.id?' is-selected':'')} aria-current={selectedId===v.id?'true':undefined} title={originalNames(r).join(' / ')+' · '+period+' · '+r.family} disabled={!entry} onClick={()=>onSelect(v.id,parentLink(n))}>
    <span className={'history-version-details'+(repeatsName?' history-version-details-repeated':'')}><span className={repeatsName?'sr-only':'history-version-label'} title={originalNames(r).join(' / ')}>{versionName}</span><span className="history-version-period">{period}</span>
    <small>{familyLabel}{status?' · '+status:''}{eligibility}{showType?' · '+typeName(r.sourceRecord.proposedType,lang):''}{!showType&&<span className="sr-only">{' · '+typeName(r.sourceRecord.proposedType,lang)}</span>}</small></span>
   </button>
  </div>;
 }
 function renderNode(id:string):ReactNode{
  const n=nodes.get(id);if(!n||!shown(id))return null;
  const {versions,windows,qualified,candidates,institution,rohgisVersion}=branches.get(id)!;
  const rows=(rohgisVersion?[...versions,rohgisVersion]:versions).filter(v=>permitsVersion(v.id));
  const refIds=order.nodes((n.reviewRefs??[]).filter(shown),'references');
  const scopeRefs=order.nodes((p.scopeReferences[id]??[]).filter(shown),'references');
  // Compress presentation only when no structural or documentary content would be hidden.
  const compact=!institution&&n.kind==='review_group'&&n.versions.length===1&&rows.length===1&&!n.children.length&&!n.reviewRefs?.length&&!scopeRefs.length&&!windows.length&&!qualified&&!candidates.length;
  if(compact)return <div key={id} data-review-node={id} data-review-kind={n.kind} data-institutional-type={n.type} data-review-layout="compact" tabIndex={-1} className="history-tree-node">{renderVersion(rows[0],n,true)}</div>;
  return <details key={disclosureKey(id)} data-consolidated-institution={institution?.id} data-review-layout="expanded" data-review-node={id} data-review-kind={n.kind} data-institutional-type={n.type} className="history-tree-node history-catalog-method"
   open={Boolean(term)||opened.has(id)} onToggle={e=>{if(e.target===e.currentTarget)toggle(id,e.currentTarget.open);}}>
   <summary><span className="history-review-heading">{groupTitle(n)}</span><span className="history-review-heading-meta">{n.type&&<small className={historicalTypeInTitle(groupTitle(n),n.type,lang)?'sr-only':undefined}>{typeName(n.type,lang)}</small>}{n.kind==='source_group_scope'&&<small className="history-review-kind-label">{lang==='ro'?'Grup de dovezi':'Evidence group'}</small>}{n.kind==='documentary'&&<small className="history-review-kind-label">{lang==='ro'?'Instituție documentară':'Documentary institution'}</small>}{qualified&&<small title={lang==='ro'?'Apartenență calificată la nivel de grup':'Qualified group-level membership'}>✓</small>}{rows.length>1&&<small className="history-review-count" aria-label={rows.length+(lang==='ro'?' versiuni':' versions')}>{rows.length}</small>}</span></summary>
   {n.record?.documentedWindows.map(w=><p className="history-documentary-label" key={w.start+w.end}>{w.start} — {w.end} · {lang==='ro'?'fereastră documentară':'documentary window'}</p>)}
   {n.record&&<button type="button" className="history-tree-name history-documentary-card-link" onClick={()=>{
    const record=n.record!;
    onSelectDocumentary({entry:documentaryEntry(id,'DOCUMENTARY',record.names[lang],record.names,record.kind,{start:null,end:null}),
     documentaryType:record.kind,documentaryRecord:documentaryRecords.get(id),documentaryWindows:record.documentedWindows});
   }}>{lang==='ro'?'Deschide fișa documentară':'Open documentary record'}</button>}
   {n.kind==='documentary'&&Boolean(documentaryRecords.get(id)?.evidence.length)&&<details className="history-catalog-method">
    <summary>{lang==='ro'?'Dovezi și surse':'Evidence and sources'}</summary>
    <ul>{documentaryRecords.get(id)?.evidence.map((item,i)=><li key={i}><a href={item.url} target="_blank" rel="noopener noreferrer">{item.type.replaceAll('_',' ')}</a> · {item.detail}</li>)}</ul>
   </details>}
   {n.kind==='source_group_scope'&&Boolean(qualifiedEvidence.get(n.sourceKey??'')?.length)&&<details className="history-catalog-method" data-group-evidence={n.sourceKey}>
    <summary>{lang==='ro'?'Apartenență documentată a grupului':'Documented group membership'}</summary>
    <ul>{qualifiedEvidence.get(n.sourceKey??'')?.map(link=><li key={link.id}>{relationshipName(link.parentSourceGroup)} · {link.start} — {link.end}
     <ul>{link.evidence.map((item,i)=><li key={i}><a href={item.url} target="_blank" rel="noopener noreferrer">{item.type.replaceAll('_',' ')}</a> · {item.detail}</li>)}</ul>
    </li>)}</ul>
   </details>}
   {n.kind!=='review_group'&&windows.length>0&&!qualifiedEvidence.get(n.sourceKey??'')?.length&&<ul className="history-documentary-label">{windows.map(w=><li key={w.id}>{relationshipName(w.parent)} · {w.start} — {w.end}</li>)}</ul>}
   {n.kind==='source_group_scope'&&refIds.length>0&&<div className="history-review-reference-list"><p className="history-documentary-label">{lang==='ro'?'Referințe (nu copii administrativi)':'References (not administrative children)'}</p>{refIds.map(ref=><button type="button" className="history-tree-name history-review-reference" data-history-reference-target={ref} key={ref} onClick={()=>navigate(ref)}><span aria-hidden="true">↗</span><span>{groupTitle(nodes.get(ref)!)} · {typeName(nodes.get(ref)?.type,lang)}</span></button>)}</div>}
   {scopeRefs.length>0&&<details className="history-review-backlinks" open={opened.has('backlinks:'+id)} onToggle={e=>{if(e.target===e.currentTarget)toggle('backlinks:'+id,e.currentTarget.open);}}><summary>{lang==='ro'?'Grupuri de dovezi asociate':'Related evidence groups'} · {scopeRefs.length}</summary>{scopeRefs.map(ref=><button type="button" className="history-tree-name history-review-reference" data-history-reference-target={ref} key={ref} onClick={()=>navigate(ref)}><span aria-hidden="true">↗</span><span>{groupTitle(nodes.get(ref)!)}</span></button>)}</details>}
   {(institution||rows.length>1)&&<h5 className="history-branch-label">{lang==='ro'?'Versiuni':'Versions'}</h5>}
   {rows.length>0&&<div className="history-review-versions">{rows.map(v=>renderVersion(v,n))}</div>}
   {candidates.length>0&&<ul className="history-documentary-label">{candidates.map(c=><li key={c.link?.id??c.childVersion}>{lang==='ro'?'Relație declarată de sursă · necertificată':'Source-reported relation · uncertified'}: {reviewById.get(c.parentVersion??'')?name(reviewById.get(c.parentVersion!)!,lang):c.parentVersion}{c.topologyHold?' · HOLD':''}</li>)}</ul>}
   {n.children.some(shown)&&<>
    <h5 className="history-branch-label">{lang==='ro'?'Apartenențe documentate ale grupurilor':'Documented group memberships'}</h5>
    <div className="history-review-children">{order.nodes(n.children).map(child=>renderNode(child))}</div>
   </>}
  </details>;
 }
 const hasMatches=visibleContexts.some(({sections})=>sections.some(({ids})=>ids.length))||
  showRohgis||normativeBranches.length>0||supplementalMatches;
 return <div ref={container} className="history-geodata-groups" data-institutional-navigation="3d" data-primary-county-count={primaryCountyCount}>

  {!hasMatches&&(exactVersion?<HistoricalVersionUnavailable lang={lang} id={exactVersion.sourceRecord.id}
    onReveal={()=>onTime(historicalVersionPerspective(exactVersion.family,exactVersion.sourceRecord.period))}/>:
   <p className="history-catalog-empty" role="status">{term?
   (time.mode==='all'?(lang==='ro'?'Nicio potrivire în inventar.':'No matches in the catalogue.'):
    (lang==='ro'?'Nicio potrivire în perioada selectată. Schimbă termenul sau perioada.':'No matches in the selected period. Change the search or period.')):
   (lang==='ro'?'Nicio înregistrare pentru perioada selectată.':'No records for the selected period.')}</p>)}
  {[...visibleContexts].sort((a,b)=>contextOrder.indexOf(a.context.id)-contextOrder.indexOf(b.context.id)).map(({context:c,sections:rootSections})=>{
   const hasRoh=c.id==='romania'&&showRohgis;
   const hasNorm=c.id==='transylvania'&&normativeBranches.length>0;
   if(!rootSections.some(({ids})=>ids.length)&&!hasRoh&&!hasNorm)return null;
   return <details key={disclosureKey(c.id)} className="history-geodata-category history-institutional-cluster" data-institutional-context={c.id} open={Boolean(term)||opened.has(c.id)} onToggle={e=>{if(e.target===e.currentTarget)toggle(c.id,e.currentTarget.open);}}>
    <summary title={c[lang]}><span className="history-category-name">{shortContexts[c.id]?.[lang]??historicalContextLabel(c.id,lang,c[lang])}</span>
     <small className="history-context-kind sr-only">{lang==='ro'?'Context editorial':'Editorial context'}</small></summary>
    {rootSections.map(({key,ids})=>key==='references'?ids.length>0&&
     <details key={disclosureKey('refs:'+c.id)} className="history-context-evidence" data-editorial-evidence={c.id}
      open={opened.has('refs:'+c.id)||Boolean(term)&&!rootSections.some(section=>section.key!=='references'&&section.ids.length)&&!hasRoh&&!hasNorm} onToggle={e=>{if(e.target===e.currentTarget)toggle('refs:'+c.id,e.currentTarget.open);}}>
      <summary>{lang==='ro'?'Referințe și dovezi':'References and evidence'} · {ids.length}</summary>
      <div className="history-tree-forest" data-review-section={key}>{ids.map(id=>renderNode(id))}</div>
     </details>:key==='configurations'?(hasRoh||hasNorm)&&<div key={key} className="history-tree-forest" data-review-section={key}><h4 className="history-documentary-label">{sections[key][lang==='ro'?0:1]}</h4>
    {hasRoh&&<details className="history-catalog-method" data-institutional-snapshot="1930" open={Boolean(term)||opened.has('rohgis:1930')} onToggle={e=>{if(e.target===e.currentTarget)toggle('rohgis:1930',e.currentTarget.open);}}><summary>{lang==='ro'?'Regatul României — configurația administrativă de referință 1930':'Kingdom of Romania — 1930 reference administrative configuration'}</summary><p className="history-documentary-label">{lang==='ro'?'Perioada declarată a colecției: județe 1929–1938; plăși 1929–1933. Nu este dovadă a hotarelor continue.':'Declared collection period: counties 1929–1938; plăși 1929–1933. Not evidence of continuous boundaries.'}</p>{rohgisTree(navigateInstitution)}</details>}
    {hasNorm&&<details className="history-catalog-method" data-normative-snapshot="1851-05-16" open={Boolean(term)||opened.has('normative:1851')} onToggle={e=>{if(e.target===e.currentTarget)toggle('normative:1851',e.currentTarget.open);}}><summary>{lang==='ro'?'Structura normativă din 16 mai 1851':'Normative structure of 16 May 1851'}</summary><p className="history-documentary-label">{lang==='ro'?'Atestare la publicarea actului; funcționarea efectivă și hotarele nu sunt certificate.':'Attested at publication; operation and boundaries not certified.'}</p>{normativeBranches.map(([n,children])=><details key={disclosureKey(n.id)} open={term?true:undefined}><summary title={n.name}>{historicalNormativeName(n.name,lang)} · {typeName(n.kind,lang)}</summary><button type="button" className="history-tree-name" data-normative-card={n.id} onClick={()=>onSelectDocumentary(normative1851Selection(n))}>{lang==='ro'?'Deschide atestarea':'Open attestation'}</button><ul>{children.map(c=><li key={c.id} tabIndex={term?0:undefined} title={c.name}><button type="button" className="history-tree-name" data-normative-card={c.id} onClick={()=>onSelectDocumentary(normative1851Selection(c))}>{historicalNormativeName(c.name,lang)} · {typeName(c.kind,lang)}{historicalNormativeName(c.name,lang)!==c.name&&<small> ({c.name})</small>}</button></li>)}</ul></details>)}</details>}
    </div>:ids.length>0&&<div key={key} className="history-tree-forest" data-review-section={key}><h4 className="history-documentary-label">{sections[key]?.[lang==='ro'?0:1]??key}</h4>{ids.map(id=>renderNode(id))}</div>)}

   </details>;
  })}
  <details className="history-inventory-information">
   <summary>{lang==='ro'?'Despre inventar · 758 versiuni · 697 grupuri':'Inventory · 758 versions · 697 review groups'}</summary>
   <p className="history-documentary-label">{lang==='ro'?'Identități județene primare':'Primary county identities'} · {primaryCountyCount} · {lang==='ro'?'Identități consolidate OHM–RoHGIS':'Consolidated OHM–RoHGIS identities'} · {consolidatedInstitutions.length}</p>
   <p className="history-documentary-label">{lang==='ro'?'Inventar politico-instituțional: 704 versiuni geometrice OHM/RoHGIS și 54 referințe HistoGIS fără geometrie publicată. Grupurile și relațiile păstrează statutul probatoriu.':'Politico-institutional inventory: 704 OHM/RoHGIS geometry versions and 54 HistoGIS source references without published geometry. Groups and relations retain their evidence status.'}</p>
  </details>
 </div>;
}
