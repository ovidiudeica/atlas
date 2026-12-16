import {useLayoutEffect,useRef} from 'react';
import {EntityCardSection} from './EntityCardSection';
import {l5Perspectives,l5Perspective,l5Tree,l5Record,l5Names,l5Relations,l5ObjectName,l5Locator,l5Time,type L5Record,type L5Perspective} from '../data/historicalL5.mjs';
import type {TemporalQuery} from '../data/atlasTemporal.mjs';
import type { Locale } from '../data/territories';
const labels:Record<string,[string,string]>={
 '1940-sep16':['Reorganizări județene','County reorganisations'],'1940-sep22':['Desființarea ținuturilor','Dissolution of ținuturi'],
 '1941-sep04':['Provincii de război','Wartime provinces'],'1941-oct06':['Provincii de război — modificare','Wartime provinces — amendment'],
 '1942-jan22':['Circumscripții de control','Control circumscrip­tions'],'1944-oct23':['Circumscripții de control','Control circumscrip­tions'],
 '1945-jan01':['Circumscripții de control','Control circumscrip­tions'],'1945-may01':['Organizare postbelică','Postwar organisation'],
 '1948-jan25':['Recensământ','Census'],'1950-sep08':['Regiuni — reforma','Regions — reform'],
 'event-1940-06-28-basarabia-si-nordul-bucovinei':['Cedare / ocupație sovietică — Basarabia și nordul Bucovinei','Cession / Soviet occupation — Bessarabia and Northern Bukovina'],
 'event-1940-08-30-nordul-transilvaniei':['Cedare — nordul Transilvaniei','Cession — Northern Transylvania'],
 'event-1940-09-07-cadrilater':['Cedare — Cadrilater','Cession — Southern Dobruja'],
 'event-1941-09-04-basarabia-si-nordul-bucovinei':['Reintegrare în administrația de război','Wartime administrative reintegration'],
 'event-1941-09-12-transnistria':['Transnistria — ocupație','Transnistria — occupation'],
 'event-1945-05-01-nordul-transilvaniei':['Reintegrare — nordul Transilvaniei','Reintegration — Northern Transylvania'],
 'event-1947-02-10-frontiera-postbelica':['Frontiera postbelică','Postwar frontier'],
 'transfer-crucea':['Transfer — Crucea','Transfer — Crucea'],'transfer-soporul-de-campie':['Transfer — Soporul de Câmpie','Transfer — Soporul de Câmpie'],
 'transfer-vartescoiu':['Proiect HOLD — Vârteșcoiu','HOLD project — Vârteșcoiu']};
const groupLabels:Record<string,[string,string]>={
 CONTROL_ORGANS_NOT_TERRITORIAL_TIER:['Organe de control (nu treaptă teritorială)','Control organs (not a territorial tier)'],
 WARTIME_PROVINCES:['Provincii administrative de război','Wartime administrative provinces'],REGIONS_1950:['Regiuni administrative','Administrative regions'],
 STATISTICAL_COUNTIES:['Județe — rubrici statistice','Counties — statistical rubrics'],PROVINCIAL_COUNTIES:['Județe provinciale','Provincial counties'],
 COUNTIES_UNDER_CONTROL:['Județe — supraveghere','Counties — oversight'],DOCUMENTARY_COUNTIES_NO_PARENT_ASSERTION:['Județe — atestări documentare','Counties — documentary attestations'],
 EVENT_CEDED:['Teritorii cedate','Ceded territories'],EVENT_REINTEGRATED:['Teritorii reintegrate','Reintegrated territories'],EVENT_REINTEGRATED_WARTIME:['Reintegrare în administrația de război','Wartime administrative reintegration'],
 EVENT_TEMPORARY_OCCUPATION:['Jurisdicție temporară de ocupație — separată de teritoriul național','Temporary occupation jurisdiction — separate from national territory'],
 EVENT_INTERNATIONAL_BOUNDARY:['Frontieră internațională','International frontier'],TRANSFER_EVENT:['Transferuri documentate','Documented transfers'],TRANSFER_PROJECT:['Proiecte neconfirmate','Unconfirmed projects']};
const relationLabels:Record<string,[string,string]>={OVERSIGHT_MEMBERSHIP:['Supraveghere (nu subordonare teritorială)','Oversight (not territorial subordination)'],CONTROL_ORGAN:['Organ de control','Control organ'],ADMINISTRATIVE_MEMBERSHIP:['Apartenență administrativă','Administrative membership'],PROVINCIAL_ADMINISTRATION:['Administrare provincială','Provincial administration'],REGION_MEMBERSHIP:['Apartenență regională','Regional membership'],STATISTICAL_COVERAGE:['Acoperire statistică (nu subordonare)','Statistical coverage (not subordination)'],TRANSFER_FROM:['Transfer din','Transfer from'],TRANSFER_TO:['Transfer către','Transfer to']};
const chooseLabel=(m:Record<string,[string,string]>,k:string,lang:Locale)=>m[k]?.[lang==='ro'?0:1]??k;
const statusLabels:Record<string,[string,string]>={"DOCUMENTARY_ATTESTED":["Identitate atestată documentar","Documentarily attested identity"],"NOMINAL_SERIES_CONTINUITY_HOLD":["Continuitate nominală; identitatea între versiuni rămâne HOLD","Nominal continuity; identity across versions remains HOLD"],"DOCUMENTARY_EVENT_SUBJECT":["Subiect documentar al unui eveniment","Documentary event subject"],"DISTINCT_COMPOSITE_NOT_CLUJ_OR_TURDA":["Entitate compusă distinctă de Cluj și Turda","Composite entity distinct from Cluj and Turda"],"HOLD_HISTORICAL_LOCALITY_MATCH":["Corespondența localității istorice rămâne HOLD","Historical locality match remains HOLD"],"ATTESTED_NORMATIVE":["Atestare normativă","Normative attestation"],"STATISTICAL_RUBRIC_ATTESTED":["Rubrică statistică atestată","Attested statistical rubric"],"CONTEXT_EVENT_NOT_INSTITUTION":["Eveniment contextual, nu instituție","Contextual event, not an institution"],"PASS_NORMATIVE_TRANSFER":["Transfer atestat normativ","Normatively attested transfer"],"HOLD_PROJECT_ONLY":["Proiect neconfirmat — HOLD","Unconfirmed project — HOLD"],"ROMANIA":["România","Romania"],"Romania statistical coverage":["România — acoperire statistică","Romania — statistical coverage"],"NOT_A_HIERARCHY_ASSERTION":["Nu constituie o relație ierarhică","Not a hierarchy assertion"],"NATIONAL":["Teritoriu național","National territory"],"WARTIME_PROVINCE":["Provincie administrativă de război","Wartime administrative province"],"WARTIME_REINTEGRATED_ADMINISTRATION":["Administrație reintegrată în timpul războiului","Wartime reintegrated administration"],"CEDED":["Teritoriu cedat","Ceded territory"],"REINTEGRATED_WARTIME":["Reintegrare în timpul războiului","Wartime reintegration"],"TEMPORARY_OCCUPATION":["Jurisdicție temporară de ocupație","Temporary occupation jurisdiction"],"REINTEGRATED":["Teritoriu reintegrat","Reintegrated territory"],"INTERNATIONAL_BOUNDARY":["Frontieră internațională","International boundary"],"FACTS_ONLY_SOURCE_REPUBLICATION_HOLD":["Numai fapte și referințe; republicarea sursei rămâne HOLD","Facts and references only; source republication remains HOLD"],"PUBLICATION_ATTESTATION":["Atestare la publicarea actului","Attestation upon publication"],"NORMATIVE_EFFECT_EXPLICIT":["Efect normativ explicit","Explicit normative effect"],"STATISTICAL_SNAPSHOT":["Referință statistică punctuală","Statistical snapshot"],"EVENT_REFERENCE":["Referință la un eveniment","Event reference"],"STATISTICAL_ATTESTATION":["Atestare statistică","Statistical attestation"],"HOLD":["HOLD — necertificat","HOLD — uncertified"],"Basarabia":["Basarabia","Bessarabia"],"Bucovina":["Bucovina","Bukovina"]};
const statusLabel=(s:string,lang:Locale)=>s.startsWith("Romania; oversight ")?(lang==="ro"?"România — supraveghere ":"Romania — oversight ")+s.slice(19):chooseLabel(statusLabels,s,lang);
const title=(p:L5Perspective,lang:Locale)=>p.reference+' · '+chooseLabel(labels,p.id,lang);
const fold=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export function HistoricalL5Selector({lang,time,onTime}:{lang:Locale;time:TemporalQuery;onTime:(t:TemporalQuery)=>void}){
 return <label className="history-l5-selector">{lang==='ro'?'1940–1950 · Perspective documentare':'1940–1950 · Documentary perspectives'}
 <select aria-label={lang==='ro'?'Perspectivă istorică 1940–1950':'Historical perspective 1940–1950'} data-l5-perspective-selector value={l5Perspective(time)?.id??''} onChange={e=>{if(e.target.value)onTime(l5Time(e.target.value));}}>
 <option value="" disabled>{lang==='ro'?'Alege o referință exactă':'Choose an exact reference'}</option>{l5Perspectives.map(p=><option value={p.id} key={p.id}>{title(p,lang)}</option>)}</select></label>;
}
type Props={lang:Locale;time:TemporalQuery;query:string;selectedId:string|null;visibleIds:string[];busy:boolean;onChoose:(r:L5Record)=>void;onToggle:(r:L5Record,enabled:boolean)=>void};
export function HistoricalL5Tree({lang,time,query,selectedId,visibleIds,busy,onChoose,onToggle}:Props){
 const p=l5Perspective(time);if(!p)return null;
 const ro=lang==='ro',tree=l5Tree(p.id),term=fold(query.trim()),visible=new Set(visibleIds);
 const items=tree?.groups.flatMap(g=>g.items.map(x=>({...x,group:g.kind,record:l5Record(x.versionId)!})))??[];
 const childIds=new Set(items.filter(i=>i.groupedUnderVersionId).map(i=>i.versionId));
 const roots=items.filter(i=>!childIds.has(i.versionId));
 const match=(r:L5Record)=>!term||fold([r.name,r.id,l5Names(r)[lang],r.affiliation].join(' ')).includes(term);
 const row=(r:L5Record)=><div className="history-tree-version-row history-l5-row" key={r.id} data-l5-version-id={r.id} data-l5-verdict={r.geometryVerdict}>
 {r.geometryUse&&<input type="checkbox" aria-label={(ro?'Afișează aproximarea ':'Show approximation ')+r.name} checked={visible.has(r.id)} disabled={busy} onChange={e=>onToggle(r,e.target.checked)}/>}
 <button type="button" className={'history-tree-name'+(selectedId===r.id?' is-selected':'')} aria-current={selectedId===r.id?'true':undefined} onClick={()=>onChoose(r)}>{r.name}<small> · {r.geometryUse?(ro?'aprox.':'approx.'):(ro?'doc.':'doc.')}</small></button></div>;
 const groups=[...new Set(roots.map(i=>i.group))];
 const sourceNote=ro?'Referință documentară, nu inventar exhaustiv al întregului teritoriu. Nu se extrapolează hotarele sau intervalele.':'Documentary reference, not an exhaustive inventory of the whole territory. No extrapolation of boundaries or intervals.';
 return <section className="history-geodata-category history-l5-tree" data-l5-perspective={p.id} aria-label={title(p,lang)}>
 <h3>{title(p,lang)}</h3><p className="source-caveat">{sourceNote}</p>
 <p className="history-documentary-label">{p.versionCount} {ro?'versiuni':'versions'} · {p.geometryCount} {ro?'aproximări':'approximations'} · {p.documentaryCount} {ro?'documentare':'documentary'}</p>
 {p.id==='1948-jan25'&&<p className="source-caveat">{ro?'58 de rubrici județene; fără geometrie admisă sau părinte administrativ dedus.':'58 county rubrics; no admitted geometry or inferred administrative parent.'}</p>}
 {p.id==='1950-sep08'&&<p className="source-caveat">{ro?'28 de regiuni. Anexa originală rămâne HOLD; pozițiile raionale candidate sunt în completarea HIST-L6.':'28 regions. Original annex remains HOLD; candidate raion records are in the HIST-L6 extension.'}</p>}
 {p.id==='1940-sep22'&&<p>{ro?'Reper normativ fără versiuni individuale; nu se reconstruiește un inventar.':'Normative reference without individual versions; no inventory reconstructed.'} · {p.source}</p>}
 {groups.map(g=>{
 const rr=roots.filter(i=>i.group===g).map(i=>({...i,children:items.filter(x=>x.groupedUnderVersionId===i.versionId&&(match(i.record)||match(x.record)))})).filter(i=>match(i.record)||i.children.length);
 if(!rr.length)return null;
 return <details className="history-geodata-category history-l5-group" key={p.id+g} data-l5-group={g} open><summary>{chooseLabel(groupLabels,g,lang)}</summary>
 {rr.map(i=><div key={i.versionId} className="history-tree-node">{row(i.record)}{i.children.length>0&&<details className="history-tree-children" open={Boolean(term)||undefined}><summary>{i.children[0].relationshipKind==='OVERSIGHT_MEMBERSHIP'?(ro?'Județe supravegheate':'Counties under oversight'):(ro?'Județe componente':'Member counties')} · {i.children.length}</summary>{i.children.map(x=>row(x.record))}</details>}</div>)}</details>;
 })}
 {term&&!items.some(i=>match(i.record))&&<p role="status">{ro?'Nicio entitate potrivită.':'No matching entity.'}</p>}
 {p.geometryCount>0&&<p className="source-caveat"><a href="https://rohgis.ro/geografic/" target="_blank" rel="noopener noreferrer">RoHGIS · Andrei Nacu, Cezar Buterez · 1930</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p>}
 </section>;
}
export function HistoricalL5Card({record:r,lang,loaded,onLocate,geometryError,onRetry}:{record:L5Record;lang:Locale;loaded:boolean;onLocate:()=>void;geometryError:string|null;onRetry:()=>void}){
 const ro=lang==='ro',u=r.geometryUse,relations=l5Relations(r.id),locator=l5Locator(r.documentaryLocatorId),ref=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{const el=ref.current, panel=el?.closest<HTMLElement>('.detail-sidebar,.drawer-detail');for(let n:HTMLElement|null=el;n;n=n.parentElement){n.scrollTop=0;if(n===panel)break;}},[r.id]);
 return <section ref={ref} id="history-source-reference" className="detail-content history-entity-detail" data-historical-card-id={r.id}>
 <div className="entity-card history-l5-card" data-l5-card={r.id} key={r.id}>
 <header className="entity-title"><div><p className="history-card-family">{ro?'Perspectivă istorică 1940–1950':'Historical perspective 1940–1950'}</p><h3>{l5Names(r)[lang]}</h3><small>{r.reference}</small></div></header>
 <p className="source-caveat" data-l5-geometry-status={r.geometryVerdict}><strong>{u?(ro?'Aproximare cartografică — RoHGIS 1930':'Cartographic approximation — RoHGIS 1930'):(ro?'Referință exclusiv documentară — fără geometrie activă':'Documentary reference only — no active geometry')}</strong> · {r.geometryVerdict}</p>
 {u&&<><p data-l5-individual-warning className="source-caveat">{ro?'Hotar juridic și interval continuu necertificate.':'Legal boundary and continuous interval uncertified.'} {u.warning}</p>
 <p data-l5-attribution><a href="https://rohgis.ro/geografic/" target="_blank" rel="noopener noreferrer">RoHGIS — Andrei Nacu, Cezar Buterez</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · 1930</p>
 {loaded&&<button type="button" className="history-1922-source-jump" onClick={onLocate}>{ro?'Încadrează pe hartă':'Zoom to boundary'}</button>}
 {geometryError&&<div role="alert">{ro?'Geometria nu a putut fi încărcată.':'Geometry could not be loaded.'}<button type="button" onClick={onRetry}>{ro?'Reîncearcă':'Retry'}</button></div>}</>}
 <EntityCardSection title={ro?'Identitate și apartenență':'Identity and affiliation'} kind="identity"><dl className="metadata">
 <dt>{ro?'Identitate':'Identity'}</dt><dd>{statusLabel(r.identity,lang)}</dd><dt>{ro?'Existență':'Existence'}</dt><dd>{statusLabel(r.existence,lang)}</dd><dt>{ro?'Apartenență atestată':'Attested affiliation'}</dt><dd>{statusLabel(r.affiliation,lang)}</dd><dt>{ro?'Domeniu teritorial':'Territorial scope'}</dt><dd>{statusLabel(r.territorialScope,lang)}</dd></dl></EntityCardSection>
 <EntityCardSection title={ro?'Relații documentate':'Documented relationships'} kind="administrative">
 {relations.length?<ul className="history-documentary-sources">{relations.map(rel=><li key={rel.id} data-l5-relation={rel.kind}><strong>{chooseLabel(relationLabels,rel.kind,lang)}</strong> · {l5ObjectName(rel.object)} · {statusLabel(rel.status,lang)}{rel.projectOnly&&<p>{ro?'Proiect HOLD — nu este transfer activ.':'HOLD project — not an active transfer.'}</p>}<small>{l5Locator(rel.locatorId)?.literal}</small></li>)}</ul>:<p>{ro?'Nicio relație administrativă proiectată.':'No projected administrative relationship.'}</p>}</EntityCardSection>
 <EntityCardSection title={ro?'Referință temporală':'Temporal reference'} kind="administrative"><dl className="metadata"><dt>{ro?'Referință':'Reference'}</dt><dd>{r.reference} · {statusLabel(r.temporal.referenceKind,lang)}</dd><dt>{ro?'Început / sfârșit normativ':'Normative start / end'}</dt><dd>{r.temporal.normativeFrom??'HOLD'} / {r.temporal.normativeToExclusive??'HOLD'}</dd><dt>{ro?'Interval operațional':'Operational interval'}</dt><dd>{statusLabel(r.temporal.operationalInterval,lang)}</dd></dl>{r.restorationEvidence&&<p>DL 552/1944 · art. {r.restorationEvidence.article} · {r.restorationEvidence.restored_reference} · <a href={r.restorationEvidence.source} target="_blank" rel="noopener noreferrer">MO 253/1944</a></p>}</EntityCardSection>
 <EntityCardSection title={ro?'Geometrie și drepturi':'Geometry and rights'} kind="cartographic"><p>{r.geometryWarning}</p><p>{ro?'Fără corespondență geometrică ACTUAL.':'No ACTUAL geometry equivalence.'}</p><details><summary>{ro?'Motivare individuală':'Individual evidence note (source language)'}</summary><p>{r.geometricReason}</p></details></EntityCardSection>
 <EntityCardSection title={ro?'Surse și locatori':'Sources and locators'} kind="records"><p data-l5-locator={r.documentaryLocatorId}>{locator?.literal} · {locator?.locatorQuality}</p>{r.censusLocator&&<p data-l5-rec1948>REC1948 · p. {r.censusLocator.printedPage} / PDF {r.censusLocator.pdfPage} · {ro?'Rubrică statistică':'Statistical rubric'}</p>}<p>{r.documentaryNote}</p><p>{statusLabel(r.documentaryRights,lang)}</p><details className="history-source-metadata"><summary>{ro?"Coduri tehnice ale registrului":"Technical register codes"}</summary><dl className="metadata">{Object.entries({identity:r.identity,existence:r.existence,affiliation:r.affiliation,territorialScope:r.territorialScope,referenceKind:r.temporal.referenceKind,operationalInterval:r.temporal.operationalInterval,documentaryRights:r.documentaryRights}).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></details></EntityCardSection>
 </div></section>;
}
