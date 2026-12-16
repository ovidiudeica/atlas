import {useMemo} from 'react';
import {EntityCardSection} from './EntityCardSection';
import {l6Perspectives,l6Perspective,l6Time,l6Tree,l6AtTime,l6Relations,l6Locator,l6ObjectName,l6EventsAt,l6Attribution,type L6Record,type L6Event} from '../data/historicalL6.mjs';
import type {TemporalQuery} from '../data/atlasTemporal.mjs';
import type { Locale } from '../data/territories';
const fold=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const labels:Record<string,[string,string]>={ATTESTED_DOCUMENTARY:['Atestări documentare','Documentary attestations'],CANDIDATES_OR_LIMITED:['Poziții candidate — necertificate','Candidates — uncertified'],REJECTED_HISTORICAL_HYPOTHESIS:['Ipoteze respinse — nu fac parte din inventar','Rejected hypotheses — not part of inventory'],DOCUMENTARY_EVENTS:['Subiecții evenimentelor','Event subjects'],REDISTRIBUTION:['Redistribuire','Redistribution'],ABOLITION:['Desființare','Abolition'],URBAN_PROMOTION:['Promovare urbană','Urban promotion'],RENAME:['Redenumire','Renaming'],INTERREGIONAL_VILLAGE_TRANSFER:['Transfer interregional','Interregional transfer'],INTRA_REGIONAL_VILLAGE_TRANSFER:['Transfer intraregional','Intraregional transfer'],INTRA_REGIONAL_HOUSE_GROUP_TRANSFER:['Transfer grup de case','House group transfer']};
const lab=(k:string,l:Locale)=>labels[k]?.[l==='ro'?0:1]??k;
export function HistoricalL6Selector({lang,time,onTime}:{lang:Locale;time:TemporalQuery;onTime:(t:TemporalQuery)=>void}){
 return <label className="history-l5-selector">{lang==='ro'?'1950–1968 · Regiuni și raioane':'1950–1968 · Regions and raions'}<select data-l6-perspective-selector aria-label={lang==='ro'?'Perspectivă regională și raională':'Regional and raion perspective'} value={l6Perspective(time)?.id==='p1950'?'':l6Perspective(time)?.id??''} onChange={e=>{if(e.target.value)onTime(l6Time(e.target.value));}}><option value="" disabled>{l6Perspective(time)?.id==='p1950'?(lang==='ro'?'1950 — referința comună HIST-L5':'1950 — shared HIST-L5 reference'):(lang==='ro'?'Alege o referință exactă':'Choose an exact reference')}</option>{l6Perspectives.filter(p=>p.id!=='p1950').map(p=><option key={p.id} value={p.id}>{p.reference} · {p.label[lang]}</option>)}</select></label>;
}
function EventRow({e,lang}:{e:L6Event;lang:Locale}){
 const from=e.from_context?l6ObjectName(e.from_context):'',to=e.to_context?l6ObjectName(e.to_context):'';
 return <li data-l6-event={e.id}><strong>{lab(e.type,lang)}</strong> · {e.old_name??(e.subject_version?l6ObjectName(e.subject_version):'')} {e.new_name?' → '+e.new_name:''}<br/><small>{e.effective_date}{from?' · '+from:''}{to?' → '+to:''} · {e.source}</small></li>;
}
export function HistoricalL6Tree({lang,time,query,selectedId,onChoose}:{lang:Locale;time:TemporalQuery;query:string;selectedId:string|null;onChoose:(r:L6Record)=>void}){
 const p=l6Perspective(time),rows=useMemo(()=>l6AtTime(time),[time]),ro=lang==='ro',term=fold(query.trim());
 if(!p)return null;
 const tree=l6Tree(p.id),by=new Map(rows.map(r=>[r.id,r])),groups=tree?.groups??[];
 const matches=(r:L6Record)=>!term||fold([r.name,r.displayName[lang],r.id,r.affiliation].join(' ')).includes(term);
 const row=(r:L6Record)=><div key={r.id} className="history-tree-version-row history-l5-row" data-l6-version-id={r.id} data-l6-status={r.presentationGroup}><button type="button" className={'history-tree-name'+(selectedId===r.id?' is-selected':'')} aria-current={selectedId===r.id?'true':undefined} onClick={()=>onChoose(r)}>{r.displayName[lang]} <small>· {r.presentationGroup==='ATTESTED_DOCUMENTARY'?'doc.':r.presentationGroup==='REJECTED_HISTORICAL_HYPOTHESIS'?(ro?'respins':'rejected'):r.presentationGroup==='DOCUMENTARY_EVENTS'?(ro?'eveniment':'event'):(ro?'candidat':'candidate')}</small></button></div>;
 const events=l6EventsAt(p.id).filter(e=>!term||fold([e.subject_version?l6ObjectName(e.subject_version):'',e.old_name,e.new_name,e.type,e.source].join(' ')).includes(term));
 return <section className="history-geodata-category history-l5-tree" data-l6-perspective={p.id}>
 <h3>{p.id==='p1950'?(ro?'Subdiviziuni raionale — completare documentară':'Raion subdivisions — documentary extension'):p.reference+' · '+p.label[lang]}</h3>
 <p className="source-caveat">{ro?'Referință documentară · Inventar posibil incomplet · Fără geometrie activă.':'Documentary reference · Inventory may be incomplete · No active geometry.'}</p>
 {p.id==='p1950'&&<p>{ro?'28 regiuni în arborele HIST-L5 · Aici: raioane candidate.':'28 regions in the HIST-L5 tree · Candidate raions here.'}</p>}
 {p.id==='ref1954'&&<p>{ro?'Indicator intermediar, nu reformă administrativă.':'Intermediate index, not an administrative reform.'}</p>}
 {p.kind==='EVENT_ONLY'&&<p>{ro?'Evenimente, nu instantaneu administrativ complet.':'Events, not a complete administrative snapshot.'}</p>}
 {p.id==='p1960'&&<p className="source-caveat" data-l6-regis-credit>{l6Attribution[lang].credit} · {ro?'Geometrii candidate, neautorizate.':'Candidate geometries, not authorized.'} <a href={l6Attribution.license_url} target="_blank" rel="noopener noreferrer">CC BY-NC 4.0</a></p>}
 {Array.from(new Set(groups.map(g=>g.kind))).map(status=>{
 const visibleGroups=groups.filter(g=>g.kind===status).map(g=>{
  const items=g.items.filter(i=>by.has(i.versionId)), roots=items.filter(i=>!i.groupedUnderVersionId||!by.has(i.groupedUnderVersionId));
  const rr=roots.map(i=>({record:by.get(i.versionId)!,children:items.filter(x=>x.groupedUnderVersionId===i.versionId).map(x=>by.get(x.versionId)!)})).filter(i=>matches(i.record)||i.children.some(matches));
  return {g,rr};
 }).filter(x=>x.rr.length);
 if(!visibleGroups.length)return null;
 const category=(kind:string):string=>({region:ro?'Regiuni':'Regions',territorial_raion:ro?'Raioane teritoriale':'Territorial raions',regional_city:ro?'Orașe regionale':'Regional cities',republican_city:ro?'Orașe republicane':'Republican cities',urban_raion:ro?'Raioane urbane':'Urban districts',raional_city:ro?'Orașe raionale':'Raion cities',commune:ro?'Comune':'Communes',city_separately_reported:ro?'Orașe raportate separat':'Separately reported cities',city_with_regional_regime:ro?'Orașe cu regim regional':'Cities with regional status'} as Record<string,string>)[kind]??(ro?'Alte unități':'Other units');
 const count=visibleGroups.reduce((sum,x)=>sum+x.rr.reduce((n,i)=>n+1+i.children.filter(c=>matches(i.record)||matches(c)).length,0),0);
 return <details key={status} className="history-geodata-category history-l5-group" data-l6-group={status} open={Boolean(term)||status==='ATTESTED_DOCUMENTARY'||undefined}><summary>{lab(status,lang)} · {count}</summary>
 {visibleGroups.map(({g,rr})=>{
  const kindOrder=['region','republican_city','city_with_regional_regime','city_separately_reported','territorial_raion','regional_city','urban_raion','raional_city','commune'];
  const kinds=Array.from(new Set(rr.map(i=>i.record.kind))).sort((a,b)=>(kindOrder.indexOf(a)<0?999:kindOrder.indexOf(a))-(kindOrder.indexOf(b)<0?999:kindOrder.indexOf(b)));
  const contents=kinds.map(kind=>{
   const roots=rr.filter(i=>i.record.kind===kind);
   return <details key={kind} className="history-tree-children" open={Boolean(term)||status==='ATTESTED_DOCUMENTARY'||undefined}><summary>{category(kind)} · {roots.length}</summary>{roots.map(i=><div key={i.record.id} className="history-tree-node">{row(i.record)}{Array.from(new Set(i.children.map(c=>c.kind))).map(childKind=>{
     const children=i.children.filter(c=>c.kind===childKind&&(matches(i.record)||matches(c)));
     return children.length>0&&<details key={childKind} className="history-tree-children" open={Boolean(term)||undefined}><summary>{category(childKind)} · {children.length}</summary>{children.map(row)}</details>;
   })}</div>)}</details>;
  });
  const groupLabel=g.label?.[lang]==='Alte unități / Other units'?(ro?'Alte unități':'Other units'):g.label?.[lang];
  return groupLabel?<details key={g.id} className="history-tree-children" open={Boolean(term)||undefined}><summary>{groupLabel} · {rr.length}</summary>{contents}</details>:<div key={g.id}>{contents}</div>;
 })}</details>;
 })}
 {events.length>0&&<details className="history-geodata-category history-l5-group" data-l6-events open><summary>{ro?'Evenimente normative':'Normative events'} · {events.length}</summary><ul className="history-documentary-sources">{events.map(e=><EventRow key={e.id} e={e} lang={lang}/>)}</ul></details>}
 {term&&!rows.some(matches)&&!events.length&&<p role="status">{ro?'Nicio înregistrare potrivită.':'No matching record.'}</p>}
 </section>;
}
export function HistoricalL6Card({record:r,lang}:{record:L6Record;lang:Locale}){
 const ro=lang==='ro',l=l6Locator(r.documentaryLocatorId),rels=l6Relations(r.id);
 return <section id="history-source-reference" className="detail-content history-entity-detail" data-historical-card-id={r.id}><div className="entity-card history-l5-card" data-l6-card={r.id}>
 <header className="entity-title"><div><p className="history-card-family">{ro?'Perspectivă regională și raională':'Regional and raion perspective'}</p><h3>{r.displayName[lang]}</h3><small>{r.reference}</small></div></header>
 <p className="source-caveat" data-l6-card-status={r.presentationGroup}><strong>{lab(r.presentationGroup,lang)}</strong> · {ro?'Fără geometrie activă':'No active geometry'}</p>
 <EntityCardSection title={ro?'Identitate și apartenență':'Identity and affiliation'} kind="identity"><p>{lab(r.presentationGroup,lang)}</p><p>{ro?'Identitatea și intervalul juridic se califică separat.':'Identity and legal interval are qualified separately.'}</p><dl className="metadata"><dt>{ro?'Referința sursei':'Source reference'}</dt><dd>{r.sourceReferenceLiteral}</dd></dl><details><summary>{ro?'Coduri probatorii':'Evidence codes'}</summary><p>{r.identity} · {r.existence} · {r.affiliation}</p></details></EntityCardSection>
 <EntityCardSection title={ro?'Relații documentare':'Documentary relationships'} kind="administrative">{rels.length?<ul className="history-documentary-sources">{rels.map(x=><li key={x.id}>{l6ObjectName(x.object)} · {x.territorialParent?(ro?'Apartenență atestată':'Attested membership'):(ro?'Referință, nu părinte activ':'Reference, not active parent')}</li>)}</ul>:<p>{ro?'Fără părinte administrativ certificat în această referință.':'No certified administrative parent in this reference.'}</p>}</EntityCardSection>
 <EntityCardSection title={ro?'Geometrie și drepturi':'Geometry and rights'} kind="cartographic"><p>{ro?'Fără substituire ACTUAL; fără extrapolare temporală.':'No ACTUAL substitution or temporal extrapolation.'}</p>{r.geometryVerdict==='CONDITIONAL'&&<><p data-l6-conditional>{l6Attribution[lang].warning}</p><p data-l6-attribution>{l6Attribution[lang].credit} · <a href={l6Attribution.data_source_doi}>DOI</a> · <a href={l6Attribution.license_url}>CC BY-NC 4.0</a></p><p>{ro?'Publicare neautorizată: condiția NC și drepturile reziduale HOLD.':'Publication not authorized: NC condition and residual rights HOLD.'}</p>{['Argeș','Oltenia'].includes(r.name)&&<p data-l6-strachinesti>{l6Attribution[lang].exception}</p>}</>}</EntityCardSection>
 <EntityCardSection title={ro?'Surse și locatori':'Sources and locators'} kind="records"><p data-l6-locator={r.documentaryLocatorId}>{l?.literal}</p><details><summary>{ro?'Notă documentară (limba sursei)':'Documentary note (source language)'}</summary><p>{r.documentaryNote}</p></details></EntityCardSection>
 </div></section>;
}
